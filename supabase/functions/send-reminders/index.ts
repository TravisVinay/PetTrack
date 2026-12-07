// Sends due reminders as push notifications (task 026).
//
// Called every 10 minutes by the pg_cron job 'send-push-reminders' with the
// shared secret in the x-cron-secret header. Works out what to send with the
// same reminder code as the app (src/features/reminders/pushPlan.ts), records
// each reminder in push_sent before sending so it never goes out twice, and
// removes subscriptions the push service says are gone.
//
// Secrets (supabase secrets set …): VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY,
// VAPID_SUBJECT, PUSH_CRON_SECRET. SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY
// are provided by Supabase.

import { createClient } from 'npm:@supabase/supabase-js@2.119.0'
import webpush from 'npm:web-push@3.6.7'
import { doseWindowStart } from '../../../src/features/medications/schedule.ts'
import {
  planPushes,
  sentKey,
  type HouseholdReminderData,
  type PlannedPush,
} from '../../../src/features/reminders/pushPlan.ts'

const DAY_MS = 86_400_000
/** push_sent rows older than this are deleted; reminders never repeat after 2 days. */
const KEEP_SENT_MS = 3 * DAY_MS

function env(name: string): string {
  const value = Deno.env.get(name)
  if (!value) throw new Error(`Missing secret ${name}`)
  return value
}

/** Constant-time comparison for the cron secret. */
function sameSecret(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a)
  const y = new TextEncoder().encode(b)
  if (x.length !== y.length) return false
  let diff = 0
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i]
  return diff === 0
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

type Subscription = {
  id: string
  household_id: string
  endpoint: string
  p256dh: string
  auth: string
  time_zone: string
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)
  if (!sameSecret(req.headers.get('x-cron-secret') ?? '', env('PUSH_CRON_SECRET')))
    return json({ error: 'Unauthorized' }, 401)

  webpush.setVapidDetails(
    env('VAPID_SUBJECT'),
    env('VAPID_PUBLIC_KEY'),
    env('VAPID_PRIVATE_KEY'),
  )
  const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false },
  })
  const now = new Date()

  await db
    .from('push_sent')
    .delete()
    .lt('sent_at', new Date(now.getTime() - KEEP_SENT_MS).toISOString())

  const subs = await db
    .from('push_subscriptions')
    .select('id, household_id, endpoint, p256dh, auth, time_zone')
  if (subs.error) throw subs.error
  const devices = subs.data as Subscription[]
  if (devices.length === 0) return json({ sent: 0 })

  const householdIds = [...new Set(devices.map((d) => d.household_id))]
  const households = await loadHouseholds(db, householdIds, now)

  const sentRows = await db
    .from('push_sent')
    .select('subscription_id, reminder_key')
    .in(
      'subscription_id',
      devices.map((d) => d.id),
    )
  if (sentRows.error) throw sentRows.error
  const sent = new Set(
    sentRows.data.map((r) => sentKey(r.subscription_id, r.reminder_key)),
  )

  const plan = planPushes({ devices, households, sent, now })
  const byId = new Map(devices.map((d) => [d.id, d]))
  let delivered = 0
  let removed = 0
  for (const push of plan) {
    const result = await deliver(db, byId.get(push.deviceId)!, push)
    if (result === 'sent') delivered++
    if (result === 'gone') removed++
  }
  return json({ planned: plan.length, sent: delivered, removed })
})

/** Pets, scheduled medications with recent doses, and upcoming visits. */
async function loadHouseholds(
  db: ReturnType<typeof createClient>,
  ids: string[],
  now: Date,
): Promise<Map<string, HouseholdReminderData>> {
  const [pets, meds, visits] = await Promise.all([
    db.from('pets').select('id, household_id, name').in('household_id', ids),
    db
      .from('medications')
      .select(
        'id, household_id, pet_id, name, frequency, interval_days, times_of_day, start_date, end_date, active',
      )
      .in('household_id', ids)
      .eq('active', true)
      .neq('frequency', 'as_needed'),
    db
      .from('appointments')
      .select('id, household_id, pet_id, starts_at, reason')
      .in('household_id', ids)
      .gte('starts_at', new Date(now.getTime() - DAY_MS).toISOString())
      .lt('starts_at', new Date(now.getTime() + 3 * DAY_MS).toISOString()),
  ])
  if (pets.error) throw pets.error
  if (meds.error) throw meds.error
  if (visits.error) throw visits.error

  // The counting window, widened by a day for time-zone differences.
  const starts = meds.data
    .map((m) => doseWindowStart(m, now))
    .filter((d): d is Date => d !== null)
    .map((d) => d.getTime() - DAY_MS)
  let doses: { medication_id: string; given_at: string }[] = []
  if (starts.length > 0) {
    const result = await db
      .from('medication_doses')
      .select('medication_id, given_at')
      .in(
        'medication_id',
        meds.data.map((m) => m.id),
      )
      .gte('given_at', new Date(Math.min(...starts)).toISOString())
    if (result.error) throw result.error
    doses = result.data
  }

  const out = new Map<string, HouseholdReminderData>()
  for (const id of ids) {
    out.set(id, {
      // quick_logs only matters for bath reminders, which aren't pushed.
      pets: pets.data
        .filter((p) => p.household_id === id)
        .map((p) => ({ id: p.id, name: p.name, quick_logs: [] })),
      medications: meds.data
        .filter((m) => m.household_id === id)
        .map((m) => ({
          ...m,
          doses: doses.filter((d) => d.medication_id === m.id),
        })),
      appointments: visits.data.filter((v) => v.household_id === id),
    })
  }
  return out
}

/**
 * Claims the reminder in push_sent (so an overlapping run can't send it too),
 * then sends it. A failed send is un-claimed so the next run tries again;
 * a subscription the push service no longer knows is deleted.
 */
async function deliver(
  db: ReturnType<typeof createClient>,
  device: Subscription,
  push: PlannedPush,
): Promise<'sent' | 'skipped' | 'gone' | 'failed'> {
  const claim = await db
    .from('push_sent')
    .upsert(
      { subscription_id: device.id, reminder_key: push.key },
      { onConflict: 'subscription_id,reminder_key', ignoreDuplicates: true },
    )
    .select('subscription_id')
  if (claim.error) throw claim.error
  if (claim.data.length === 0) return 'skipped'

  try {
    await webpush.sendNotification(
      { endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth } },
      JSON.stringify(push.message),
      { TTL: 60 * 60, urgency: 'high' },
    )
    return 'sent'
  } catch (e) {
    const status = (e as { statusCode?: number }).statusCode
    if (status === 404 || status === 410) {
      await db.from('push_subscriptions').delete().eq('id', device.id)
      return 'gone'
    }
    console.error('push failed', device.id, status ?? e)
    await db
      .from('push_sent')
      .delete()
      .eq('subscription_id', device.id)
      .eq('reminder_key', push.key)
    return 'failed'
  }
}
