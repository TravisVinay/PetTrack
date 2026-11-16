import { describe, expect, it } from 'vitest'
import { parseDateOnly, petAge, toDateOnly } from './petAge.ts'

const today = new Date(2026, 10, 15) // 15 Nov 2026

describe('petAge', () => {
  it.each([
    ['2026-11-15', '0 days'],
    ['2026-11-14', '1 day'],
    ['2026-11-09', '6 days'],
    ['2026-11-08', '1 week'],
    ['2026-10-20', '3 weeks'],
    ['2026-10-15', '1 month'],
    ['2026-10-16', '4 weeks'],
    ['2026-06-01', '5 months'],
    ['2025-11-16', '11 months'],
    ['2025-11-15', '1 year'],
    ['2025-09-01', '1 year, 2 months'],
    ['2025-10-15', '1 year, 1 month'],
    ['2024-11-15', '2 years'],
    ['2024-11-16', '1 year, 11 months'],
    ['2016-03-02', '10 years'],
  ])('born %s -> %s', (birthday, expected) => {
    expect(petAge(birthday, today)).toBe(expected)
  })

  it('handles a leap-day birthday', () => {
    expect(petAge('2024-02-29', new Date(2025, 1, 28))).toBe('11 months')
    expect(petAge('2024-02-29', new Date(2025, 2, 1))).toBe('1 year')
  })

  it('ignores the time of day', () => {
    expect(petAge('2026-11-14', new Date(2026, 10, 15, 23, 59))).toBe('1 day')
    expect(petAge('2026-11-14', new Date(2026, 10, 15, 0, 1))).toBe('1 day')
  })

  it('returns null for a missing, invalid or future birthday', () => {
    expect(petAge(null, today)).toBeNull()
    expect(petAge('', today)).toBeNull()
    expect(petAge('not-a-date', today)).toBeNull()
    expect(petAge('2026-02-30', today)).toBeNull()
    expect(petAge('2026-11-16', today)).toBeNull()
  })
})

describe('date helpers', () => {
  it('round-trips a calendar date', () => {
    expect(toDateOnly(parseDateOnly('2026-01-05')!)).toBe('2026-01-05')
  })

  it('formats with leading zeros', () => {
    expect(toDateOnly(new Date(2026, 0, 5))).toBe('2026-01-05')
  })
})
