/**
 * Weigh-ins: validating a new entry, picking the chart's time range, nice
 * axis ticks, and the change over time in words. Plain functions, tested.
 * The app shows pounds; the database stores kilograms (weights.weight_kg).
 */

import { parseDateOnly } from '../pets/petAge.ts'
import { WEIGHT_MAX_LB, kgToLb, lbToKg } from '../pets/petForm.ts'

export type WeighIn = { id: string; weight_kg: number; measured_at: string }

export type WeighInValues = {
  /** Pounds, as typed. */
  lb: string
  /** 'YYYY-MM-DD' from a date input. */
  date: string
}

export type WeighInErrors = Partial<Record<keyof WeighInValues, string>>

function toDateInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function emptyWeighIn(today: Date): WeighInValues {
  return { lb: '', date: toDateInput(today) }
}

function parseLb(text: string): number {
  return Number(text.trim().replace(',', '.'))
}

export function validateWeighIn(
  values: WeighInValues,
  today: Date,
): WeighInErrors {
  const errors: WeighInErrors = {}
  const lb = parseLb(values.lb)
  if (!values.lb.trim()) errors.lb = 'Enter the weight.'
  else if (!Number.isFinite(lb) || lb <= 0)
    errors.lb = 'Enter a weight above 0.'
  else if (lb > WEIGHT_MAX_LB)
    errors.lb = `Enter a weight under ${WEIGHT_MAX_LB} lb.`

  const date = parseDateOnly(values.date)
  if (!date) errors.date = 'Choose the date it was weighed.'
  else if (values.date > toDateInput(today))
    errors.date = 'The date can’t be in the future.'
  return errors
}

/**
 * What to save. Today's weigh-in is stamped with the current time; an
 * earlier day with midday, so it lands on the right day in any time zone
 * nearby.
 */
export function toWeighIn(
  values: WeighInValues,
  now: Date,
): { weight_kg: number; measured_at: string } {
  const day = parseDateOnly(values.date)!
  const at =
    values.date === toDateInput(now)
      ? now
      : new Date(day.getFullYear(), day.getMonth(), day.getDate(), 12)
  return {
    weight_kg: lbToKg(parseLb(values.lb)),
    measured_at: at.toISOString(),
  }
}

export const RANGES = [
  { value: '3m', label: '3 months', days: 92 },
  { value: '1y', label: '1 year', days: 366 },
  { value: 'all', label: 'All', days: null },
] as const

export type RangeValue = (typeof RANGES)[number]['value']

const DAY_MS = 86_400_000

/** Weigh-ins in the range, oldest first. */
export function inRange<W extends WeighIn>(
  entries: readonly W[],
  range: RangeValue,
  now: Date,
): W[] {
  const days = RANGES.find((r) => r.value === range)?.days ?? null
  const since = days === null ? -Infinity : now.getTime() - days * DAY_MS
  return entries
    .filter((e) => new Date(e.measured_at).getTime() >= since)
    .sort((a, b) => a.measured_at.localeCompare(b.measured_at))
}

/** A "nice" step (1, 2 or 5 × 10^n) so that about `count` steps span `span`. */
function niceStep(span: number, count: number): number {
  const raw = span / count
  const power = 10 ** Math.floor(Math.log10(raw))
  const unit = raw / power
  return (unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 5 ? 5 : 10) * power
}

/**
 * Y-axis ticks in pounds around the values, with some room above and below.
 * A flat line still gets a visible range.
 */
export function axisTicks(
  values: readonly number[],
  count = 4,
): { min: number; max: number; ticks: number[] } {
  let lo = Math.min(...values)
  let hi = Math.max(...values)
  if (hi - lo < 1) {
    lo -= 1
    hi += 1
  }
  const step = niceStep(hi - lo, count)
  const min = Math.max(0, Math.floor(lo / step) * step)
  const max = Math.ceil(hi / step) * step
  const ticks: number[] = []
  // Rounded to avoid 0.30000000000000004-style labels.
  for (let t = min; t <= max + step / 2; t += step)
    ticks.push(Math.round(t * 100) / 100)
  return { min, max, ticks }
}

export function formatDay(iso: string, now: Date, locale?: string): string {
  const date = new Date(iso)
  return date.toLocaleDateString(locale, {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  })
}

/**
 * The change across the entries shown, e.g. "Up 1.5 lb (4%) since Sep 5".
 * Null with fewer than two weigh-ins.
 */
export function describeChange(
  entries: readonly WeighIn[],
  now: Date,
): string | null {
  if (entries.length < 2) return null
  const sorted = [...entries].sort((a, b) =>
    a.measured_at.localeCompare(b.measured_at),
  )
  const first = sorted[0]
  const last = sorted[sorted.length - 1]
  const diffLb =
    Math.round((kgToLb(last.weight_kg) - kgToLb(first.weight_kg)) * 10) / 10
  const since = `since ${formatDay(first.measured_at, now)}`
  if (diffLb === 0) return `No change ${since}`
  const percent = Math.round(
    ((last.weight_kg - first.weight_kg) / first.weight_kg) * 100,
  )
  const pct = percent === 0 ? '' : ` (${Math.abs(percent)}%)`
  return `${diffLb > 0 ? 'Up' : 'Down'} ${Math.abs(diffLb)} lb${pct} ${since}`
}
