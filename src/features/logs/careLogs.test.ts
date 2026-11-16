import { describe, expect, it } from 'vitest'
import { formatLogTime, logConfirmation, logLabel } from './careLogs.ts'

/** Local time, so the tests give the same result in any time zone. */
function local(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
) {
  return new Date(year, month - 1, day, hour, minute, second)
}

const now = local(2026, 11, 15, 15, 42, 30)

function format(at: Date) {
  return formatLogTime(at.toISOString(), now, 'en-US')
}

describe('formatLogTime', () => {
  it('says "Just now" for the last minute', () => {
    expect(format(now)).toBe('Just now')
    expect(format(local(2026, 11, 15, 15, 41, 31))).toBe('Just now')
  })

  it('treats a slightly-ahead clock as "Just now"', () => {
    expect(format(local(2026, 11, 15, 15, 43, 0))).toBe('Just now')
  })

  it('counts minutes for the last hour', () => {
    expect(format(local(2026, 11, 15, 15, 41, 30))).toBe('1 min ago')
    expect(format(local(2026, 11, 15, 15, 0, 0))).toBe('42 min ago')
    expect(format(local(2026, 11, 15, 14, 42, 31))).toBe('59 min ago')
  })

  it('shows the time for earlier today', () => {
    expect(format(local(2026, 11, 15, 14, 42, 30))).toMatch(/^Today, 2:42\sPM$/)
    expect(format(local(2026, 11, 15, 8, 5))).toMatch(/^Today, 8:05\sAM$/)
  })

  it('says "Yesterday" for the previous calendar day', () => {
    expect(format(local(2026, 11, 14, 23, 59))).toMatch(
      /^Yesterday, 11:59\sPM$/,
    )
    expect(format(local(2026, 11, 14, 0, 0))).toMatch(/^Yesterday, 12:00\sAM$/)
  })

  it('counts minutes across midnight before falling back to "Yesterday"', () => {
    const justAfterMidnight = local(2026, 11, 15, 0, 10)
    const at = local(2026, 11, 14, 23, 50).toISOString()

    expect(formatLogTime(at, justAfterMidnight, 'en-US')).toBe('20 min ago')
  })

  it('shows the date for older logs', () => {
    expect(format(local(2026, 11, 12, 8, 10))).toMatch(/^Nov 12, 8:10\sAM$/)
  })

  it('adds the year when it differs', () => {
    expect(format(local(2025, 12, 30, 8, 10))).toMatch(
      /^Dec 30, 2025, 8:10\sAM$/,
    )
  })

  it('returns an empty string for an invalid time', () => {
    expect(formatLogTime('not-a-time', now, 'en-US')).toBe('')
  })
})

describe('labels', () => {
  it('names each log type', () => {
    expect(logLabel('fed')).toBe('Fed')
    expect(logLabel('bath')).toBe('Bath')
    expect(logLabel('mystery')).toBe('Other')
  })

  it('confirms in the past tense', () => {
    expect(logConfirmation('fed', 'Rex')).toBe('Fed Rex')
    expect(logConfirmation('bath', 'Rex')).toBe('Bathed Rex')
    expect(logConfirmation('other', 'Rex')).toBe('Logged for Rex')
  })
})
