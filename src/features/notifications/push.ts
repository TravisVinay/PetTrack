/**
 * Push notifications on this device: what the browser supports and what
 * state the Settings switch is in. Plain functions, tested.
 */

export type DeviceStatus =
  /** The browser can't do web push at all. */
  | 'unsupported'
  /** iPhone/iPad in Safari: push only works once added to the Home Screen. */
  | 'install'
  /** No service worker yet (first visit, or the dev server). */
  | 'no-worker'
  /** The person said no; only browser/phone settings can undo it. */
  | 'blocked'
  | 'off'
  | 'on'

export type DeviceFacts = {
  /** serviceWorker, PushManager and Notification all exist. */
  supported: boolean
  /** iPhone or iPad. */
  ios: boolean
  /** Opened from the Home Screen (display-mode: standalone). */
  standalone: boolean
  permission: NotificationPermission
  registered: boolean
  subscribed: boolean
}

export function deviceStatus(f: DeviceFacts): DeviceStatus {
  // Safari on iOS hides PushManager until the app is on the Home Screen.
  if (f.ios && !f.standalone) return 'install'
  if (!f.supported) return 'unsupported'
  if (f.permission === 'denied') return 'blocked'
  if (!f.registered) return 'no-worker'
  return f.subscribed && f.permission === 'granted' ? 'on' : 'off'
}

/** iPhone or iPad, including iPadOS that reports itself as a Mac. */
export function isIos(userAgent: string, maxTouchPoints: number): boolean {
  return (
    /iPhone|iPad|iPod/.test(userAgent) ||
    (/Macintosh/.test(userAgent) && maxTouchPoints > 1)
  )
}

/** A VAPID key (base64url) as the bytes pushManager.subscribe wants. */
export function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/')
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4)
  const raw = atob(padded)
  const bytes = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
  return bytes
}

export type SubscriptionRow = {
  household_id: string
  endpoint: string
  p256dh: string
  auth: string
  time_zone: string
}

/** What to save for a browser subscription, or null if it's missing keys. */
export function subscriptionRow(
  sub: PushSubscriptionJSON,
  householdId: string,
  timeZone: string,
): SubscriptionRow | null {
  const p256dh = sub.keys?.p256dh
  const auth = sub.keys?.auth
  if (!sub.endpoint || !p256dh || !auth) return null
  return {
    household_id: householdId,
    endpoint: sub.endpoint,
    p256dh,
    auth,
    time_zone: timeZone || 'UTC',
  }
}
