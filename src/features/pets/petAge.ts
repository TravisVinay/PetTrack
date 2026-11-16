function plural(n: number, unit: string) {
  return `${n} ${unit}${n === 1 ? '' : 's'}`
}

/** Parses 'YYYY-MM-DD' as a local calendar date (no time-zone shifting). */
export function parseDateOnly(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  const [year, month, day] = [
    Number(match[1]),
    Number(match[2]),
    Number(match[3]),
  ]
  const date = new Date(year, month - 1, day)
  const valid =
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  return valid ? date : null
}

/** Today's date as 'YYYY-MM-DD' in the user's own time zone. */
export function toDateOnly(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

/**
 * A pet's age in words, e.g. "3 years", "1 year, 2 months", "5 months",
 * "3 weeks", "4 days". Returns null if the birthday is missing, invalid or in
 * the future.
 */
export function petAge(birthday: string | null, today: Date): string | null {
  if (!birthday) return null
  const born = parseDateOnly(birthday)
  if (!born) return null

  const now = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  if (born > now) return null

  let months =
    (now.getFullYear() - born.getFullYear()) * 12 +
    (now.getMonth() - born.getMonth())
  if (now.getDate() < born.getDate()) months -= 1

  if (months >= 24) return plural(Math.floor(months / 12), 'year')
  if (months >= 12) {
    const extra = months - 12
    return extra === 0 ? '1 year' : `1 year, ${plural(extra, 'month')}`
  }
  if (months >= 1) return plural(months, 'month')

  const days = Math.round((now.getTime() - born.getTime()) / 86_400_000)
  if (days >= 7) return plural(Math.floor(days / 7), 'week')
  return plural(days, 'day')
}
