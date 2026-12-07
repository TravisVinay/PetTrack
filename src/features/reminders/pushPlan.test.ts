import { describe, expect, it } from 'vitest'
import {
  planPushes,
  reminderUrl,
  sentKey,
  type HouseholdReminderData,
  type PushDevice,
} from './pushPlan.ts'

// Sat Dec 5 2026, 15:30 UTC: 10:30 AM in New York, 12:30 AM Sunday in Tokyo.
const NOW = new Date('2026-12-05T15:30:00Z')

const rex = { id: 'p1', name: 'Rex', quick_logs: ['bath'] }

function med(times: string[], doses: { given_at: string }[] = []) {
  return {
    id: 'm1',
    pet_id: 'p1',
    name: 'Apoquel',
    frequency: 'daily',
    interval_days: null,
    times_of_day: times,
    start_date: '2026-12-01',
    end_date: null,
    active: true,
    doses,
  }
}

function household(
  overrides: Partial<HouseholdReminderData> = {},
): Map<string, HouseholdReminderData> {
  return new Map([
    ['h1', { pets: [rex], medications: [], appointments: [], ...overrides }],
  ])
}

const ny: PushDevice = {
  id: 'd-ny',
  household_id: 'h1',
  time_zone: 'America/New_York',
}
const tokyo: PushDevice = {
  id: 'd-tokyo',
  household_id: 'h1',
  time_zone: 'Asia/Tokyo',
}

function plan(
  households: Map<string, HouseholdReminderData>,
  devices: PushDevice[] = [ny],
  sent: Set<string> = new Set(),
  now = NOW,
) {
  return planPushes({ devices, households, sent, now })
}

describe('push plan: doses', () => {
  it('sends a dose that just became due, in the device’s time zone', () => {
    const pushes = plan(household({ medications: [med(['10:00'])] }))
    expect(pushes).toHaveLength(1)
    expect(pushes[0].deviceId).toBe('d-ny')
    expect(pushes[0].message).toMatchObject({
      title: 'Medication due',
      body: expect.stringMatching(/^Rex: Apoquel was due at 10:00/),
      url: '/#today-meds',
    })
    expect(pushes[0].message.tag).toBe(pushes[0].key)
  })

  it('does not send a dose that is not due yet or long overdue', () => {
    // 11:00 in New York is still to come.
    expect(plan(household({ medications: [med(['11:00'])] }))).toEqual([])
    // 8:00 was two and a half hours ago: too late to be useful as a push.
    expect(plan(household({ medications: [med(['08:00'])] }))).toEqual([])
    // In Tokyo the 10:00 dose was 14 hours ago.
    expect(plan(household({ medications: [med(['10:00'])] }), [tokyo])).toEqual(
      [],
    )
  })

  it('does not send a dose that was already given', () => {
    const given = med(['10:00'], [{ given_at: '2026-12-05T15:05:00Z' }])
    expect(plan(household({ medications: [given] }))).toEqual([])
  })

  it('never sends the same reminder to a device twice', () => {
    const data = household({ medications: [med(['10:00'])] })
    const [first] = plan(data)
    const other = { ...ny, id: 'd-ny-2' }
    const again = plan(data, [ny, other], new Set([sentKey('d-ny', first.key)]))
    expect(again.map((p) => p.deviceId)).toEqual(['d-ny-2'])
  })
})

describe('push plan: vet visits', () => {
  const visit = {
    id: 'a1',
    pet_id: 'p1',
    // 3 PM Sunday in New York.
    starts_at: '2026-12-06T20:00:00Z',
    reason: 'Checkup',
  }

  it('sends tomorrow’s visit during the day', () => {
    const [push] = plan(household({ appointments: [visit] }))
    expect(push.message).toMatchObject({
      title: 'Vet visit',
      body: expect.stringMatching(/^Tomorrow, 3:00\sPM: Rex’s vet visit/),
      url: '/health/appointments/a1/edit',
    })
  })

  it('waits until morning rather than sending at night', () => {
    // 12:30 AM in Tokyo; the visit is at 5 AM Monday there.
    expect(plan(household({ appointments: [visit] }), [tokyo])).toEqual([])
    // At 8:00 AM in Tokyo it goes out.
    const morning = new Date('2026-12-05T23:00:00Z')
    expect(
      plan(household({ appointments: [visit] }), [tokyo], new Set(), morning),
    ).toHaveLength(1)
  })
})

describe('push plan: other cases', () => {
  it('keeps "no bath" reminders in the app only', () => {
    expect(plan(household())).toEqual([])
  })

  it('skips devices whose household has no data', () => {
    const data = household({ medications: [med(['10:00'])] })
    expect(plan(data, [{ ...ny, household_id: 'h2' }])).toEqual([])
  })

  it('treats an unknown time zone as UTC', () => {
    const data = household({ medications: [med(['15:00'])] })
    expect(plan(data, [{ ...ny, time_zone: 'Mars/Base' }])).toHaveLength(1)
  })

  it('opens Today for dose reminders', () => {
    expect(reminderUrl('#today-meds')).toBe('/#today-meds')
    expect(reminderUrl('/pets/p1')).toBe('/pets/p1')
  })
})
