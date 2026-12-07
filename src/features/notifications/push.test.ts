import { describe, expect, it } from 'vitest'
import {
  base64UrlToBytes,
  deviceStatus,
  isIos,
  subscriptionRow,
  type DeviceFacts,
} from './push.ts'

const ready: DeviceFacts = {
  supported: true,
  ios: false,
  standalone: false,
  permission: 'default',
  registered: true,
  subscribed: false,
}

describe('device status', () => {
  it('is off until subscribed with permission, then on', () => {
    expect(deviceStatus(ready)).toBe('off')
    expect(
      deviceStatus({ ...ready, permission: 'granted', subscribed: true }),
    ).toBe('on')
    // A leftover subscription without permission can't show anything.
    expect(deviceStatus({ ...ready, subscribed: true })).toBe('off')
  })

  it('explains what stands in the way', () => {
    expect(deviceStatus({ ...ready, supported: false })).toBe('unsupported')
    expect(deviceStatus({ ...ready, permission: 'denied' })).toBe('blocked')
    expect(deviceStatus({ ...ready, registered: false })).toBe('no-worker')
  })

  it('asks iPhone users to add the app to the Home Screen first', () => {
    // Safari hides push support outside the Home Screen app.
    expect(deviceStatus({ ...ready, ios: true, supported: false })).toBe(
      'install',
    )
    expect(deviceStatus({ ...ready, ios: true, standalone: true })).toBe('off')
  })
})

describe('isIos', () => {
  it('spots iPhones and iPads, including iPads that say they are Macs', () => {
    expect(
      isIos('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 5),
    ).toBe(true)
    expect(isIos('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBe(
      true,
    )
    expect(isIos('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0)).toBe(
      false,
    )
    expect(isIos('Mozilla/5.0 (Linux; Android 15; Pixel 9)', 5)).toBe(false)
  })
})

describe('base64UrlToBytes', () => {
  it('decodes URL-safe base64 without padding', () => {
    expect([...base64UrlToBytes('-_8')]).toEqual([0xfb, 0xff])
    expect([...base64UrlToBytes('AQID')]).toEqual([1, 2, 3])
  })
})

describe('subscriptionRow', () => {
  const sub = {
    endpoint: 'https://push.example.com/abc',
    keys: { p256dh: 'pub', auth: 'sec' },
  }

  it('keeps what the server needs', () => {
    expect(subscriptionRow(sub, 'h1', 'America/Chicago')).toEqual({
      household_id: 'h1',
      endpoint: 'https://push.example.com/abc',
      p256dh: 'pub',
      auth: 'sec',
      time_zone: 'America/Chicago',
    })
    expect(subscriptionRow(sub, 'h1', '')?.time_zone).toBe('UTC')
  })

  it('rejects a subscription without keys', () => {
    expect(subscriptionRow({ endpoint: sub.endpoint }, 'h1', 'UTC')).toBeNull()
    expect(subscriptionRow({ keys: sub.keys }, 'h1', 'UTC')).toBeNull()
  })
})
