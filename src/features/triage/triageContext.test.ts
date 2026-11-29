import { describe, expect, it } from 'vitest'
import {
  buildTriageContext,
  type ContextLog,
  type ContextMedication,
  type ContextPet,
  type ContextWeight,
} from './triageContext.ts'

const at = (y: number, mo: number, d: number, h = 12) =>
  new Date(y, mo - 1, d, h)

// Monday 12 January 2026, 6 PM.
const now = at(2026, 1, 12, 18)

const rex: ContextPet = {
  name: 'Rex',
  species: 'dog',
  breed: 'Labrador',
  sex: 'male',
  neutered: true,
  birthday: '2022-03-15',
  weight_kg: 30,
  feedings: ['Breakfast', 'Dinner'],
}

function med(overrides: Partial<ContextMedication>): ContextMedication {
  return {
    name: 'Apoquel',
    dose: '16 mg',
    frequency: 'daily',
    interval_days: null,
    times_of_day: ['08:00', '20:00'],
    start_date: '2026-01-01',
    end_date: null,
    active: true,
    ...overrides,
  }
}

const fed = (date: Date, label: string | null): ContextLog => ({
  type: 'fed',
  label,
  logged_at: date.toISOString(),
})

const weighed = (date: Date, kg: number): ContextWeight => ({
  weight_kg: kg,
  measured_at: date.toISOString(),
})

/** Breakfast and dinner logged on each of the three days before today. */
const allMeals: ContextLog[] = [9, 10, 11].flatMap((d) => [
  fed(at(2026, 1, d, 8), 'Breakfast'),
  fed(at(2026, 1, d, 18), 'Dinner'),
])

function build(overrides: Partial<Parameters<typeof buildTriageContext>[0]>) {
  return buildTriageContext({
    pet: rex,
    medications: [],
    logs: allMeals,
    weights: [],
    now,
    ...overrides,
  })
}

describe('buildTriageContext: the pet', () => {
  it('describes the pet, with age in words and in whole years', () => {
    expect(build({}).pet).toEqual({
      name: 'Rex',
      species: 'dog',
      breed: 'Labrador',
      sex: 'male',
      neutered: true,
      age: '3 years',
      age_years: 3,
      weight_kg: 30,
    })
  })

  it('copes with a pet missing details', () => {
    const pet = build({
      pet: { ...rex, breed: null, birthday: null, weight_kg: null },
    }).pet
    expect(pet).toMatchObject({
      breed: null,
      age: null,
      age_years: null,
      weight_kg: null,
    })
  })
})

describe('buildTriageContext: medications', () => {
  it('lists current medicines and mentions them', () => {
    const context = build({
      medications: [
        med({}),
        med({ name: 'Old antibiotic', end_date: '2026-01-05' }),
        med({ name: 'Stopped one', active: false }),
        med({
          name: 'Calming chew',
          dose: null,
          frequency: 'as_needed',
          times_of_day: [],
        }),
      ],
    })
    expect(context.medications.map((m) => m.name)).toEqual([
      'Apoquel',
      'Calming chew',
    ])
    expect(context.medications[0].schedule).toMatch(/^Twice a day/)
    expect(context.highlights).toContainEqual(
      expect.stringMatching(/^Takes Apoquel \(16 mg\): Twice a day/),
    )
    expect(context.highlights).toContain('Takes Calming chew: As needed')
  })
})

describe('buildTriageContext: meals', () => {
  it('says nothing when every usual meal was logged', () => {
    const context = build({})
    expect(context.meals).toEqual({
      per_day: 2,
      days: [
        { date: '2026-01-09', logged: 2 },
        { date: '2026-01-10', logged: 2 },
        { date: '2026-01-11', logged: 2 },
      ],
    })
    expect(context.highlights).toEqual([])
  })

  it('notes meals that were not logged', () => {
    const logs = allMeals.filter(
      (l) =>
        !(l.label === 'Dinner' && l.logged_at >= at(2026, 1, 10).toISOString()),
    )
    expect(build({ logs }).highlights).toEqual([
      '2 usual meals not logged in the last 3 days (4 of 6 logged)',
    ])
  })

  it('ignores today (it isn’t over) and older days', () => {
    const logs = [
      ...allMeals,
      fed(at(2026, 1, 12, 8), 'Breakfast'),
      fed(at(2026, 1, 1, 8), 'Breakfast'),
    ]
    expect(build({ logs }).meals!.days.map((d) => d.logged)).toEqual([2, 2, 2])
  })

  it('counts a checklist item once, and plain "Fed" taps each time', () => {
    const logs = [
      fed(at(2026, 1, 11, 8), 'Breakfast'),
      fed(at(2026, 1, 11, 9), 'Breakfast'),
      fed(at(2026, 1, 10, 8), null),
      fed(at(2026, 1, 10, 18), null),
      fed(at(2026, 1, 10, 20), null),
    ]
    expect(build({ logs }).meals!.days.map((d) => d.logged)).toEqual([0, 2, 1])
  })

  it('does not blame the pet when nothing was logged at all', () => {
    expect(build({ logs: [] }).highlights).toEqual([
      'No meals logged in the last 3 days (they may just not have been logged)',
    ])
  })

  it('has no meal info for a pet without a feeding list', () => {
    const context = build({ pet: { ...rex, feedings: [] }, logs: [] })
    expect(context.meals).toBeNull()
    expect(context.highlights).toEqual([])
  })
})

describe('buildTriageContext: weight', () => {
  it('notes a big drop over the last 90 days', () => {
    const context = build({
      weights: [
        weighed(at(2025, 9, 1), 40), // older than 90 days before the latest
        weighed(at(2025, 12, 12), 30),
        weighed(at(2026, 1, 11), 27.5),
      ],
    })
    expect(context.weight).toEqual({
      latest_kg: 27.5,
      change: { from_kg: 30, percent: -8.3, days: 30 },
    })
    expect(context.pet.weight_kg).toBe(27.5)
    expect(context.highlights).toEqual([
      'Weight down 8% in 30 days (66.1 lb → 60.6 lb)',
    ])
  })

  it('notes a big gain too', () => {
    const context = build({
      weights: [weighed(at(2025, 12, 1), 30), weighed(at(2026, 1, 10), 32)],
    })
    expect(context.highlights[0]).toMatch(/^Weight up 7% in 40 days/)
  })

  it('stays quiet about small changes', () => {
    const context = build({
      weights: [weighed(at(2025, 12, 1), 30), weighed(at(2026, 1, 10), 30.6)],
    })
    expect(context.weight!.change!.percent).toBe(2)
    expect(context.highlights).toEqual([])
  })

  it('uses the profile weight when nothing was weighed', () => {
    expect(build({}).weight).toEqual({ latest_kg: 30, change: null })
    expect(build({ pet: { ...rex, weight_kg: null } }).weight).toBeNull()
  })

  it('has no trend from a single weigh-in', () => {
    expect(build({ weights: [weighed(at(2026, 1, 1), 29)] }).weight).toEqual({
      latest_kg: 29,
      change: null,
    })
  })
})
