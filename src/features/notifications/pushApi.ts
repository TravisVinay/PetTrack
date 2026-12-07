import { supabase } from '../../lib/supabase.ts'
import type { SubscriptionRow } from './push.ts'

/** The VAPID public key from the vapid-public-key Edge Function. */
export async function getVapidPublicKey(): Promise<string> {
  const { data, error } = await supabase.functions.invoke<{
    publicKey?: string
  }>('vapid-public-key', { method: 'GET' })
  if (error || !data?.publicKey)
    throw new Error('Notifications aren’t set up on the server yet.')
  return data.publicKey
}

/** Saves (or refreshes) this device's subscription for the signed-in person. */
export async function saveSubscription(row: SubscriptionRow): Promise<void> {
  const { error } = await supabase
    .from('push_subscriptions')
    .upsert(row, { onConflict: 'user_id,endpoint' })
  if (error) throw error
}

export async function removeSubscription(endpoint: string): Promise<void> {
  const { error } = await supabase
    .from('push_subscriptions')
    .delete()
    .eq('endpoint', endpoint)
  if (error) throw error
}
