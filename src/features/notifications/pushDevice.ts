/**
 * Turning push on and off for this browser. Thin glue over the browser's
 * Notification, service worker and PushManager APIs; the decisions live in
 * push.ts.
 */

import {
  base64UrlToBytes,
  deviceStatus,
  isIos,
  subscriptionRow,
  type DeviceStatus,
} from './push.ts'
import {
  getVapidPublicKey,
  removeSubscription,
  saveSubscription,
} from './pushApi.ts'

function supported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    'serviceWorker' in navigator &&
    typeof window !== 'undefined' &&
    'PushManager' in window &&
    'Notification' in window
  )
}

function standalone(): boolean {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    (navigator as { standalone?: boolean }).standalone === true
  )
}

export function timeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
}

async function registration(): Promise<ServiceWorkerRegistration | undefined> {
  return supported() ? navigator.serviceWorker.getRegistration() : undefined
}

async function currentSubscription(): Promise<PushSubscription | null> {
  const reg = await registration()
  return reg ? reg.pushManager.getSubscription() : null
}

async function save(sub: PushSubscription, householdId: string) {
  const row = subscriptionRow(sub.toJSON(), householdId, timeZone())
  if (!row) throw new Error('The browser gave an incomplete subscription.')
  await saveSubscription(row)
}

/**
 * This device's status. When it is on, the saved row is refreshed so the
 * server has the current time zone and household (and gets it back if it
 * was removed).
 */
export async function readDevice(householdId: string): Promise<DeviceStatus> {
  const reg = await registration()
  const sub = reg ? await reg.pushManager.getSubscription() : null
  const status = deviceStatus({
    supported: supported(),
    ios: isIos(navigator.userAgent, navigator.maxTouchPoints ?? 0),
    standalone: standalone(),
    permission: supported() ? Notification.permission : 'default',
    registered: Boolean(reg),
    subscribed: Boolean(sub),
  })
  if (status === 'on' && sub) await save(sub, householdId)
  return status
}

/** Asks permission, subscribes and saves. Call straight from a tap. */
export async function turnOn(householdId: string): Promise<DeviceStatus> {
  // First, while still inside the tap: Safari needs that to show the prompt.
  const permission = await Notification.requestPermission()
  if (permission === 'denied') return 'blocked'
  if (permission !== 'granted') return 'off'

  const reg = await registration()
  if (!reg) return 'no-worker'
  const key = await getVapidPublicKey()
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: base64UrlToBytes(key),
    }))
  try {
    await save(sub, householdId)
  } catch (e) {
    await sub.unsubscribe().catch(() => {})
    throw e
  }
  return 'on'
}

export async function turnOff(): Promise<DeviceStatus> {
  const sub = await currentSubscription()
  if (sub) {
    await removeSubscription(sub.endpoint)
    await sub.unsubscribe()
  }
  return 'off'
}

/** On sign-out: stop this device getting the household's reminders. */
export async function turnOffQuietly(): Promise<void> {
  try {
    await turnOff()
  } catch {
    // Signing out must not fail because of this.
  }
}
