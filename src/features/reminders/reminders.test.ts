import { describe, expect, it } from 'vitest'
import { BATH_DAYS, reminders, type ReminderInput } from './reminders.ts'

// Local times, so the tests don't depend on the machine's time zone.
const at = (day: number, hour: number, minute = 0) =>
  new Date(2026, 11, day, hour, minute)
const NOW = at(5, 10) // Sat Dec 5, 10:00

const rex = { id: 'p1', name: 'Rex', quick_logs: ['walked', 'bath'] }
const mia = { id: 'p2', name: 'Mia', quick_logs: [] as string[] }

function med(
  name: string,
  times: string[],
  doses: { given_at: string }[] = [],
  petId = 'p1',
) {
  return {
    id: `m-${name}`,
    pet_id: petId,
    name,
    frequency: 'daily',
    interval_days: null,
    times_of_day: times,
    start_date: '2026-12-01',
    end_date: null,
    active: true,
    doses,
  }
}

function visit(id: string, startsAt: Date, reason: string | null = null) {
  return {
    id,
    pet_id: 'p1',
    starts_at: startsAt.toISOString(),
    reason,
  }
}

function input(overrides: Partial<ReminderInput>): ReminderInput {
  return {
    pets: [rex, mia],
    medications: [],
    appointments: [],
    lastLogs: [],
    now: NOW,
    ...overrides,
  }
}

const texts = (i: ReminderInput) => reminders(i).map((r) => r.text)

describe('dose reminders', () => {
  it('flags a dose that is owed now', () => {
    const [r] = reminders(input({ medications: [med('Apoquel', ['08:00'])] }))
    expect(r).toMatchObject({ kind: 'dose', level: 'now', to: '#today-meds' })
    expect(r.text).toMatch(/^Rex: Apoquel was due at 8:00/)
  })

  it('gives a heads-up for a dose due within the hour, not later ones', () => {
    expect(
      texts(input({ medications: [med('Apoquel', ['10:45', '20:00'])] })),
    ).toEqual([expect.stringMatching(/^Rex: Apoquel due at 10:45/)])
    expect(texts(input({ medications: [med('Apoquel', ['12:00'])] }))).toEqual(
      [],
    )
  })

  it('says nothing once the dose is given', () => {
    const given = [{ given_at: at(5, 8, 5).toISOString() }]
    expect(
      texts(input({ medications: [med('Apoquel', ['08:00'], given)] })),
    ).toEqual([])
  })

  it('skips medications for pets it doesn’t know', () => {
    expect(
      texts(input({ medications: [med('Apoquel', ['08:00'], [], 'gone')] })),
    ).toEqual([])
  })
})

describe('appointment reminders', () => {
  it('shows a visit later today as "now" and tomorrow’s as a heads-up', () => {
    const list = reminders(
      input({
        appointments: [
          visit('a2', at(6, 9, 30), 'Vaccines'),
          visit('a1', at(5, 15)),
        ],
      }),
    )
    expect(list.map((r) => [r.level, r.text])).toEqual([
      ['now', expect.stringMatching(/^Today, 3:00.*: Rex’s vet visit$/)],
      [
        'soon',
        expect.stringMatching(
          /^Tomorrow, 9:30.*: Rex’s vet visit \(Vaccines\)$/,
        ),
      ],
    ])
    expect(list[0].to).toBe('/health/appointments/a1/edit')
  })

  it('leaves out visits already started, and ones after tomorrow', () => {
    expect(
      texts(
        input({
          appointments: [visit('past', at(5, 9)), visit('later', at(7, 9))],
        }),
      ),
    ).toEqual([])
  })
})

describe('bath reminders', () => {
  const bathed = (daysAgo: number, petId = 'p1') => [
    {
      pet_id: petId,
      type: 'bath',
      logged_at: new Date(2026, 11, 5 - daysAgo, 18).toISOString(),
    },
  ]

  it(`nudges after ${BATH_DAYS} days without a bath`, () => {
    expect(texts(input({ lastLogs: bathed(BATH_DAYS) }))).toEqual([
      `Rex: no bath in ${BATH_DAYS} days`,
    ])
    expect(texts(input({ lastLogs: bathed(BATH_DAYS - 1) }))).toEqual([])
  })

  it('only for pets with Bath in their routine, and only once a bath was logged', () => {
    expect(texts(input({ lastLogs: bathed(40, 'p2') }))).toEqual([])
    expect(texts(input({ lastLogs: [] }))).toEqual([])
  })

  it('links to the pet', () => {
    expect(reminders(input({ lastLogs: bathed(40) }))[0].to).toBe('/pets/p1')
  })
})

describe('reminders', () => {
  it('puts things to do now first, then doses, visits and baths', () => {
    const list = reminders(
      input({
        medications: [med('Apoquel', ['08:00']), med('Drops', ['10:30'])],
        appointments: [visit('a1', at(6, 9)), visit('a2', at(5, 16))],
        lastLogs: [
          {
            pet_id: 'p1',
            type: 'bath',
            logged_at: new Date(2026, 9, 1, 9).toISOString(),
          },
        ],
      }),
    )
    expect(list.map((r) => `${r.level} ${r.kind}`)).toEqual([
      'now dose',
      'now appointment',
      'soon dose',
      'soon appointment',
      'soon bath',
    ])
  })

  it('leaves out what hasn’t loaded', () => {
    expect(
      reminders(
        input({ medications: null, appointments: null, lastLogs: null }),
      ),
    ).toEqual([])
  })
})
