import { describe, expect, it } from 'vitest'
import {
  cleanQuickLogs,
  defaultRoutine,
  feedingStatus,
  feedingsError,
  lastToday,
  parseFeedings,
  startOfDay,
  type DayLog,
} from './careRoutine.ts'

const now = new Date(2026, 10, 15, 15, 0) // 15 Nov 2026, 3 pm local

let nextId = 1
function log(overrides: Partial<DayLog> & { at: Date }): DayLog {
  const { at, ...rest } = overrides
  return {
    id: `log${nextId++}`,
    pet_id: 'p1',
    type: 'fed',
    label: null,
    logged_by: 'u1',
    logged_at: at.toISOString(),
    ...rest,
  }
}

const at = (hour: number, minute = 0) => new Date(2026, 10, 15, hour, minute)

describe('defaultRoutine', () => {
  it('gives dogs two meals and every button', () => {
    expect(defaultRoutine('dog')).toEqual({
      feedings: ['Breakfast', 'Dinner'],
      quickLogs: ['walked', 'bath', 'groomed'],
    })
  })

  it('leaves Walked and Groomed off for cats', () => {
    const cat = defaultRoutine('cat')

    expect(cat.feedings).toEqual(['Breakfast', 'Dinner'])
    expect(cat.quickLogs).not.toContain('walked')
    expect(cat.quickLogs).not.toContain('groomed')
  })

  it('never suggests walking a fish', () => {
    expect(defaultRoutine('fish').quickLogs).toEqual([])
  })
})

describe('parseFeedings', () => {
  it('reads one item per line', () => {
    expect(parseFeedings('Breakfast\nDinner\nHas kibble')).toEqual([
      'Breakfast',
      'Dinner',
      'Has kibble',
    ])
  })

  it('trims, drops blank lines and collapses extra spaces', () => {
    expect(parseFeedings('  Breakfast  \n\n   \nHas   kibble\n')).toEqual([
      'Breakfast',
      'Has kibble',
    ])
  })

  it('drops repeats, ignoring capital letters', () => {
    expect(parseFeedings('Dinner\ndinner\nDINNER ')).toEqual(['Dinner'])
  })

  it('returns an empty list for empty text', () => {
    expect(parseFeedings('')).toEqual([])
  })
})

describe('feedingsError', () => {
  it('accepts a normal list', () => {
    expect(feedingsError(['Breakfast', 'Dinner'])).toBeNull()
    expect(feedingsError([])).toBeNull()
  })

  it('rejects more than 8 items', () => {
    const nine = Array.from({ length: 9 }, (_, i) => `Meal ${i}`)

    expect(feedingsError(nine)).toMatch(/8 items/)
  })

  it('rejects an item over 30 characters', () => {
    expect(feedingsError(['x'.repeat(31)])).toMatch(/too long/)
    expect(feedingsError(['x'.repeat(30)])).toBeNull()
  })
})

describe('cleanQuickLogs', () => {
  it('keeps known buttons in the standard order', () => {
    expect(cleanQuickLogs(['groomed', 'fed', 'walked', 'nope'])).toEqual([
      'walked',
      'groomed',
    ])
  })
})

describe('feedingStatus', () => {
  const feedings = ['Breakfast', 'Dinner', 'Has kibble']

  it('marks nothing done when there are no logs', () => {
    expect(feedingStatus('p1', feedings, [], now)).toEqual([
      { label: 'Breakfast', doneBy: null },
      { label: 'Dinner', doneBy: null },
      { label: 'Has kibble', doneBy: null },
    ])
  })

  it('ticks off the items logged today', () => {
    const breakfast = log({ label: 'Breakfast', at: at(8, 5) })
    const kibble = log({ label: 'has kibble', at: at(9) })

    const status = feedingStatus('p1', feedings, [breakfast, kibble], now)

    expect(status.map((s) => s.doneBy?.id ?? null)).toEqual([
      breakfast.id,
      null,
      kibble.id,
    ])
  })

  it("ignores yesterday's logs, so the list resets each day", () => {
    const yesterday = log({
      label: 'Breakfast',
      at: new Date(2026, 10, 14, 23, 59),
    })

    expect(feedingStatus('p1', feedings, [yesterday], now)[0].doneBy).toBeNull()
  })

  it('counts a log from just after midnight as today', () => {
    const early = log({ label: 'Breakfast', at: at(0, 0) })

    expect(feedingStatus('p1', feedings, [early], now)[0].doneBy).toBe(early)
  })

  it("ignores other pets' logs and other log types", () => {
    const otherPet = log({ pet_id: 'p2', label: 'Breakfast', at: at(8) })
    const walk = log({ type: 'walked', label: 'Breakfast', at: at(8) })
    const plainFed = log({ label: null, at: at(8) })

    const status = feedingStatus(
      'p1',
      feedings,
      [otherPet, walk, plainFed],
      now,
    )

    expect(status.every((s) => s.doneBy === null)).toBe(true)
  })

  it('uses the latest log when an item was logged twice', () => {
    const first = log({ label: 'Dinner', at: at(12) })
    const second = log({ label: 'Dinner', at: at(14) })

    expect(feedingStatus('p1', feedings, [second, first], now)[1].doneBy).toBe(
      second,
    )
  })
})

describe('lastToday', () => {
  it("finds today's most recent log of a type", () => {
    const morning = log({ type: 'walked', at: at(7) })
    const noon = log({ type: 'walked', at: at(12) })
    const bath = log({ type: 'bath', at: at(13) })

    expect(lastToday('p1', 'walked', [morning, noon, bath], now)).toBe(noon)
  })

  it('returns null when it only happened on another day', () => {
    const old = log({ type: 'bath', at: new Date(2026, 10, 3, 10) })

    expect(lastToday('p1', 'bath', [old], now)).toBeNull()
  })
})

describe('startOfDay', () => {
  it('is local midnight', () => {
    expect(startOfDay(now)).toEqual(new Date(2026, 10, 15, 0, 0, 0, 0))
  })
})
