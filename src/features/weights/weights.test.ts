import { describe, expect, it } from 'vitest'
import {
  axisTicks,
  describeChange,
  emptyWeighIn,
  inRange,
  toWeighIn,
  validateWeighIn,
  type WeighIn,
} from './weights.ts'

const NOW = new Date(2026, 11, 5, 10, 30) // Sat Dec 5 2026, 10:30 local

const w = (id: string, lb: number, date: Date): WeighIn => ({
  id,
  weight_kg: Math.round(lb * 0.45359237 * 100) / 100,
  measured_at: date.toISOString(),
})

describe('validateWeighIn', () => {
  it('starts on today', () => {
    expect(emptyWeighIn(NOW)).toEqual({ lb: '', date: '2026-12-05' })
  })

  it('needs a sensible weight', () => {
    const errors = (lb: string) =>
      validateWeighIn({ lb, date: '2026-12-05' }, NOW).lb
    expect(errors('')).toBe('Enter the weight.')
    expect(errors('abc')).toBe('Enter a weight above 0.')
    expect(errors('0')).toBe('Enter a weight above 0.')
    expect(errors('5000')).toMatch(/under/)
    expect(errors('12,5')).toBeUndefined()
  })

  it('needs a date that isn’t in the future', () => {
    const errors = (date: string) =>
      validateWeighIn({ lb: '12', date }, NOW).date
    expect(errors('')).toBe('Choose the date it was weighed.')
    expect(errors('2026-12-06')).toBe('The date can’t be in the future.')
    expect(errors('2026-12-05')).toBeUndefined()
    expect(errors('2025-01-31')).toBeUndefined()
  })
})

describe('toWeighIn', () => {
  it('converts pounds to kilograms', () => {
    expect(toWeighIn({ lb: '22', date: '2026-12-05' }, NOW).weight_kg).toBe(
      9.98,
    )
  })

  it('stamps today with the current time and earlier days with midday', () => {
    expect(toWeighIn({ lb: '22', date: '2026-12-05' }, NOW).measured_at).toBe(
      NOW.toISOString(),
    )
    expect(toWeighIn({ lb: '22', date: '2026-11-20' }, NOW).measured_at).toBe(
      new Date(2026, 10, 20, 12).toISOString(),
    )
  })
})

describe('inRange', () => {
  const entries = [
    w('c', 30, new Date(2026, 11, 1)),
    w('a', 28, new Date(2025, 6, 1)),
    w('b', 29, new Date(2026, 8, 15)),
  ]

  it('keeps the period’s weigh-ins, oldest first', () => {
    expect(inRange(entries, '3m', NOW).map((e) => e.id)).toEqual(['b', 'c'])
    expect(inRange(entries, '1y', NOW).map((e) => e.id)).toEqual(['b', 'c'])
    expect(inRange(entries, 'all', NOW).map((e) => e.id)).toEqual([
      'a',
      'b',
      'c',
    ])
  })
})

describe('axisTicks', () => {
  it('picks round ticks around the values', () => {
    expect(axisTicks([21.4, 23.8])).toEqual({
      min: 21,
      max: 24,
      ticks: [21, 22, 23, 24],
    })
    expect(axisTicks([62, 81])).toEqual({
      min: 60,
      max: 85,
      ticks: [60, 65, 70, 75, 80, 85],
    })
  })

  it('gives a flat line some room', () => {
    const { min, max, ticks } = axisTicks([10, 10])
    expect(min).toBeLessThan(10)
    expect(max).toBeGreaterThan(10)
    expect(ticks.length).toBeGreaterThan(1)
  })

  it('never goes below zero', () => {
    expect(axisTicks([0.5, 0.6]).min).toBe(0)
  })
})

describe('describeChange', () => {
  it('says how much it went up or down since the first weigh-in', () => {
    expect(
      describeChange(
        [w('a', 40, new Date(2026, 8, 5)), w('b', 41.6, new Date(2026, 11, 1))],
        NOW,
      ),
    ).toBe('Up 1.6 lb (4%) since Sep 5')
    expect(
      describeChange(
        [w('b', 38, new Date(2026, 11, 1)), w('a', 40, new Date(2025, 8, 5))],
        NOW,
      ),
    ).toBe('Down 2 lb (5%) since Sep 5, 2025')
  })

  it('handles no change, small changes and a single weigh-in', () => {
    const sep = new Date(2026, 8, 5)
    const dec = new Date(2026, 11, 1)
    expect(describeChange([w('a', 40, sep), w('b', 40, dec)], NOW)).toBe(
      'No change since Sep 5',
    )
    expect(describeChange([w('a', 40, sep), w('b', 40.1, dec)], NOW)).toBe(
      'Up 0.1 lb since Sep 5',
    )
    expect(describeChange([w('a', 40, sep)], NOW)).toBeNull()
  })
})
