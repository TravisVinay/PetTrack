/**
 * Which reminders to send as push notifications, and to which devices.
 * Used by the send-reminders Edge Function, which runs every 10 minutes;
 * a plain function so it can be tested.
 *
 * - Doses are sent once they are due, for up to DOSE_PUSH_WINDOW_MS after
 *   (so a device that subscribes later isn't flooded with old doses).
 * - Vet visits are sent once, the day before or on the day, but only
 *   between VISIT_HOURS so nobody is woken at midnight.
 * - "No bath in N days" stays in the app only.
 * - Nothing is sent twice to the same device (`sent`).
 *
 * Reminders are worked out in each device's own time zone, with the same
 * code as the Today page (see zonedTime.ts).
 */

import { safeTimeZone, toWallClock, wallClockIso } from '../../lib/zonedTime.ts'
import { reminders, type Reminder, type ReminderInput } from './reminders.ts'

/** How long after a dose is due it may still be sent. */
export const DOSE_PUSH_WINDOW_MS = 60 * 60_000
/** Local hours [from, to) in which vet visit reminders may be sent. */
export const VISIT_HOURS = [8, 21] as const

export type PushDevice = {
  id: string
  household_id: string
  /** IANA zone the device was in when it subscribed, e.g. 'America/Denver'. */
  time_zone: string
}

export type HouseholdReminderData = Pick<
  ReminderInput,
  'pets' | 'medications' | 'appointments'
>

export type PushMessage = {
  title: string
  body: string
  /** Path in the app to open when the notification is tapped. */
  url: string
  /** Lets the device replace an older notification for the same thing. */
  tag: string
}

export type PlannedPush = {
  deviceId: string
  /** Reminder id, unique per device; recorded so it's never sent again. */
  key: string
  message: PushMessage
}

/** Key for the `sent` set. */
export function sentKey(deviceId: string, key: string): string {
  return `${deviceId}|${key}`
}

/** The app path a reminder opens. '#today-meds' lives on Today ('/'). */
export function reminderUrl(to: string): string {
  return to.startsWith('#') ? `/${to}` : to
}

/** The household's data with every timestamp moved to wall-clock time. */
function inZone(
  data: HouseholdReminderData,
  timeZone: string,
): HouseholdReminderData {
  return {
    pets: data.pets,
    medications:
      data.medications?.map((m) => ({
        ...m,
        doses: m.doses.map((d) => ({
          ...d,
          given_at: wallClockIso(d.given_at, timeZone),
        })),
      })) ?? null,
    appointments:
      data.appointments?.map((a) => ({
        ...a,
        starts_at: wallClockIso(a.starts_at, timeZone),
      })) ?? null,
  }
}

function worthSending(r: Reminder, now: Date): boolean {
  if (r.kind === 'dose')
    return (
      r.level === 'now' &&
      r.at !== null &&
      now.getTime() - r.at.getTime() <= DOSE_PUSH_WINDOW_MS
    )
  if (r.kind === 'appointment') {
    const hour = now.getHours()
    return hour >= VISIT_HOURS[0] && hour < VISIT_HOURS[1]
  }
  return false
}

/** The reminders to push to one zone, worked out in that zone. */
function zoneReminders(
  data: HouseholdReminderData,
  timeZone: string,
  now: Date,
): Reminder[] {
  const wallNow = toWallClock(now, timeZone)
  return reminders({
    ...inZone(data, timeZone),
    lastLogs: null,
    now: wallNow,
  }).filter((r) => worthSending(r, wallNow))
}

export function planPushes({
  devices,
  households,
  sent,
  now,
}: {
  devices: readonly PushDevice[]
  /** Each household's data, by household id. */
  households: ReadonlyMap<string, HouseholdReminderData>
  /** sentKey(device, key) of everything already sent. */
  sent: ReadonlySet<string>
  now: Date
}): PlannedPush[] {
  // Devices in the same household and zone get the same reminders.
  const cache = new Map<string, Reminder[]>()
  const out: PlannedPush[] = []
  for (const device of devices) {
    const data = households.get(device.household_id)
    if (!data) continue
    const timeZone = safeTimeZone(device.time_zone)
    const cacheKey = `${device.household_id}|${timeZone}`
    let list = cache.get(cacheKey)
    if (!list) {
      list = zoneReminders(data, timeZone, now)
      cache.set(cacheKey, list)
    }
    for (const r of list) {
      if (sent.has(sentKey(device.id, r.id))) continue
      out.push({
        deviceId: device.id,
        key: r.id,
        message: {
          title: r.kind === 'dose' ? 'Medication due' : 'Vet visit',
          body: r.text,
          url: reminderUrl(r.to),
          tag: r.id,
        },
      })
    }
  }
  return out
}
