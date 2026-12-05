/**
 * The care-history page: which filters to offer, the period a filter covers,
 * and grouping logs under day headings. Plain functions, tested.
 */

import { startOfDay } from './careRoutine.ts'
import { logLabel, QUICK_LOG_TYPES } from './careLogs.ts'

export const PERIODS = [
  { value: '7d', label: '7 days', days: 7 },
  { value: '30d', label: '30 days', days: 30 },
  { value: '90d', label: '90 days', days: 90 },
  { value: 'all', label: 'All', days: null },
] as const

export type Period = (typeof PERIODS)[number]['value']
export const DEFAULT_PERIOD: Period = '30d'

/** How many logs a page of history shows; "Show more" adds another page. */
export const HISTORY_PAGE = 50

export function parsePeriod(value: string | null): Period {
  return PERIODS.some((p) => p.value === value)
    ? (value as Period)
    : DEFAULT_PERIOD
}

/** Start of the period as an ISO time (from midnight), or null for all time. */
export function periodSince(period: Period, now: Date): string | null {
  const days = PERIODS.find((p) => p.value === period)?.days ?? null
  if (days === null) return null
  const start = startOfDay(now)
  // "7 days" is today and the 6 days before it.
  start.setDate(start.getDate() - (days - 1))
  return start.toISOString()
}

export type TypeFilter = { value: string; label: string }

/**
 * Type filters for a pet: All, Fed, and each extra kind of care in its
 * routine. (Logs of a type since removed from the routine still show
 * under All.)
 */
export function typeFilters(quickLogs: readonly string[]): TypeFilter[] {
  const types = QUICK_LOG_TYPES.filter(
    (t) => t === 'fed' || quickLogs.includes(t),
  )
  return [
    { value: 'all', label: 'All' },
    ...types.map((t) => ({ value: t, label: logLabel(t) })),
  ]
}

export function parseType(value: string | null, filters: TypeFilter[]) {
  return filters.some((f) => f.value === value) ? (value as string) : 'all'
}

export type DayGroup<L> = { key: string; label: string; logs: L[] }

/** Logs (newest first) under "Today", "Yesterday" or "Mon, Dec 1" headings. */
export function groupByDay<L extends { logged_at: string }>(
  logs: readonly L[],
  now: Date,
  locale?: string,
): DayGroup<L>[] {
  const today = startOfDay(now).getTime()
  const groups: DayGroup<L>[] = []
  for (const log of logs) {
    const day = startOfDay(new Date(log.logged_at))
    const key = day.toDateString()
    let group = groups[groups.length - 1]
    if (!group || group.key !== key) {
      const diff = Math.round((today - day.getTime()) / 86_400_000)
      const label =
        diff === 0
          ? 'Today'
          : diff === 1
            ? 'Yesterday'
            : day.toLocaleDateString(locale, {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
                year:
                  day.getFullYear() === now.getFullYear()
                    ? undefined
                    : 'numeric',
              })
      group = { key, label, logs: [] }
      groups.push(group)
    }
    group.logs.push(log)
  }
  return groups
}
