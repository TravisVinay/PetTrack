import { describe, expect, it } from 'vitest'
import {
  isTimeZone,
  safeTimeZone,
  toWallClock,
  wallClockIso,
} from './zonedTime.ts'

const fields = (d: Date) => [
  d.getFullYear(),
  d.getMonth() + 1,
  d.getDate(),
  d.getHours(),
  d.getMinutes(),
]

describe('wall-clock time in a zone', () => {
  const instant = new Date('2026-12-05T15:30:00Z')

  it('shows the time as a clock in that zone would', () => {
    expect(fields(toWallClock(instant, 'America/New_York'))).toEqual([
      2026, 12, 5, 10, 30,
    ])
    expect(fields(toWallClock(instant, 'Asia/Tokyo'))).toEqual([
      2026, 12, 6, 0, 30,
    ])
    expect(fields(toWallClock(instant, 'UTC'))).toEqual([2026, 12, 5, 15, 30])
  })

  it('follows daylight saving time', () => {
    const summer = new Date('2026-07-01T12:00:00Z')
    expect(toWallClock(summer, 'America/New_York').getHours()).toBe(8)
  })

  it('converts ISO timestamps', () => {
    const iso = wallClockIso('2026-12-05T15:30:00Z', 'America/Los_Angeles')
    expect(fields(new Date(iso))).toEqual([2026, 12, 5, 7, 30])
  })

  it('falls back to UTC for a missing or unknown zone', () => {
    expect(isTimeZone('Europe/Paris')).toBe(true)
    expect(isTimeZone('Nowhere/Special')).toBe(false)
    expect(isTimeZone('')).toBe(false)
    expect(safeTimeZone('Nowhere/Special')).toBe('UTC')
    expect(safeTimeZone(null)).toBe('UTC')
    expect(safeTimeZone('Asia/Tokyo')).toBe('Asia/Tokyo')
  })
})
