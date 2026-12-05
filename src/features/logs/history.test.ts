import { describe, expect, it } from 'vitest'
import {
  groupByDay,
  parsePeriod,
  parseType,
  periodSince,
  typeFilters,
} from './history.ts'

const NOW = new Date(2026, 11, 5, 10) // Sat Dec 5 2026, 10:00 local

describe('periodSince', () => {
  it('counts today as the first day of the period', () => {
    expect(periodSince('7d', NOW)).toBe(new Date(2026, 10, 29).toISOString())
    expect(periodSince('30d', NOW)).toBe(new Date(2026, 10, 6).toISOString())
  })

  it('has no start for all time', () => {
    expect(periodSince('all', NOW)).toBeNull()
  })

  it('falls back to 30 days for a bad value in the link', () => {
    expect(parsePeriod('90d')).toBe('90d')
    expect(parsePeriod('nonsense')).toBe('30d')
    expect(parsePeriod(null)).toBe('30d')
  })
})

describe('typeFilters', () => {
  it('offers All, Fed and the pet’s own routine', () => {
    expect(typeFilters(['walked', 'bath']).map((f) => f.label)).toEqual([
      'All',
      'Fed',
      'Walked',
      'Bath',
    ])
    expect(typeFilters([]).map((f) => f.value)).toEqual(['all', 'fed'])
  })

  it('ignores a type in the link that isn’t offered', () => {
    const filters = typeFilters(['bath'])
    expect(parseType('bath', filters)).toBe('bath')
    expect(parseType('walked', filters)).toBe('all')
    expect(parseType(null, filters)).toBe('all')
  })
})

describe('groupByDay', () => {
  const log = (id: string, at: Date) => ({ id, logged_at: at.toISOString() })

  it('puts logs under Today, Yesterday and dated headings, in order', () => {
    const groups = groupByDay(
      [
        log('a', new Date(2026, 11, 5, 9)),
        log('b', new Date(2026, 11, 5, 7)),
        log('c', new Date(2026, 11, 4, 20)),
        log('d', new Date(2026, 11, 1, 8)),
        log('e', new Date(2025, 11, 31, 8)),
      ],
      NOW,
      'en-US',
    )
    expect(groups.map((g) => [g.label, g.logs.map((l) => l.id)])).toEqual([
      ['Today', ['a', 'b']],
      ['Yesterday', ['c']],
      ['Tue, Dec 1', ['d']],
      ['Wed, Dec 31, 2025', ['e']],
    ])
  })

  it('returns nothing for no logs', () => {
    expect(groupByDay([], NOW)).toEqual([])
  })
})
