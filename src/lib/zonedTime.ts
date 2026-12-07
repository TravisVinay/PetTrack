/**
 * Wall-clock time in another time zone.
 *
 * The schedule and reminder code works in "local time" (new Date(y, m, d, h)),
 * which is right in the browser. A server sending push reminders runs in its
 * own zone (UTC), so it moves every instant to the wall-clock time it shows
 * in the person's zone, as a Date in the server's zone, and runs the same
 * code on those. Results (times, "today", "tomorrow") then read as the person
 * would see them.
 */

const formatters = new Map<string, Intl.DateTimeFormat>()

function formatter(timeZone: string): Intl.DateTimeFormat {
  let f = formatters.get(timeZone)
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    })
    formatters.set(timeZone, f)
  }
  return f
}

/** True if the runtime knows this IANA zone name, e.g. 'America/Chicago'. */
export function isTimeZone(value: string): boolean {
  if (!value) return false
  try {
    formatter(value)
    return true
  } catch {
    return false
  }
}

/** The zone name, or 'UTC' if it is missing or unknown. */
export function safeTimeZone(value: string | null | undefined): string {
  return value && isTimeZone(value) ? value : 'UTC'
}

/**
 * A Date whose local fields (getHours(), getDate(), …) are the wall-clock
 * time of `instant` in `timeZone`.
 */
export function toWallClock(instant: Date, timeZone: string): Date {
  const parts = formatter(timeZone).formatToParts(instant)
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value ?? 0)
  return new Date(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour'),
    get('minute'),
    get('second'),
    instant.getMilliseconds(),
  )
}

/** toWallClock for an ISO timestamp, back as an ISO string. */
export function wallClockIso(iso: string, timeZone: string): string {
  return toWallClock(new Date(iso), timeZone).toISOString()
}
