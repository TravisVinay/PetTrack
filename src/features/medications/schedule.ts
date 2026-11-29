/**
 * Medication schedules: when is the next dose due?
 *
 * A schedule is a repeating list of "slots": the medication's times of day on
 * every scheduled day (every day, every N days, or weekly counting from the
 * start date), up to the end date. Times are the user's local wall-clock times.
 *
 * Doses are matched to slots in time order, starting a couple of days back
 * (older missed slots are history, not something to catch up on):
 *
 * - With no dose, a slot is overdue until three-quarters of the way to the
 *   next slot. After that it counts as missed and the next slot is due.
 * - A dose given before that cutoff covers that slot, even if it was late, so
 *   the app never prompts a second dose right after a late one.
 * - A dose given after the cutoff counts as an early dose for the next slot,
 *   so a dose taken just before the next time doesn't trigger another.
 * - Each further dose covers one more slot (e.g. the evening dose given early).
 */

export type Frequency = 'daily' | 'every_n_days' | 'weekly' | 'as_needed'

export type MedicationSchedule = {
  frequency: string
  interval_days: number | null
  /** 'HH:MM' or 'HH:MM:SS' (Postgres time). */
  times_of_day: readonly string[]
  /** 'YYYY-MM-DD' */
  start_date: string
  end_date: string | null
  active: boolean
}

export type Dose = { given_at: string }

export type NextDose =
  | { kind: 'due'; at: Date; overdue: boolean }
  | { kind: 'as_needed' }
  | { kind: 'stopped' }
  | { kind: 'finished' }

/** Used when a scheduled medication has no times (the form always sets one). */
export const DEFAULT_TIME = '09:00'

const DAY_MS = 86_400_000

/** Doses up to this far "in the future" still count (clocks disagree). */
export const CLOCK_SKEW_MS = 2 * 60_000

/** Minutes after midnight for 'HH:MM[:SS]', or null if it isn't a time. */
export function parseTime(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/.exec(value.trim())
  if (!match) return null
  const [h, m] = [Number(match[1]), Number(match[2])]
  if (h > 23 || m > 59) return null
  return h * 60 + m
}

function parseDay(value: string): [number, number, number] | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  return [Number(match[1]), Number(match[2]) - 1, Number(match[3])]
}

/** Whole calendar days from a to b, ignoring daylight-saving shifts. */
function daysBetween(a: [number, number, number], b: Date): number {
  const from = Date.UTC(a[0], a[1], a[2])
  const to = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())
  return Math.round((to - from) / DAY_MS)
}

/** Days between scheduled days, or null for "as needed". */
export function periodDays(med: MedicationSchedule): number | null {
  switch (med.frequency) {
    case 'daily':
      return 1
    case 'weekly':
      return 7
    case 'every_n_days':
      return med.interval_days && med.interval_days > 0
        ? Math.floor(med.interval_days)
        : null
    default:
      return null
  }
}

/** Sorted, de-duplicated minutes after midnight. */
export function slotMinutes(med: MedicationSchedule): number[] {
  const minutes = med.times_of_day
    .map(parseTime)
    .filter((m): m is number => m !== null)
  const unique = [...new Set(minutes)].sort((a, b) => a - b)
  return unique.length > 0 ? unique : [parseTime(DEFAULT_TIME)!]
}

type Slots = {
  /** Local date-time of slot i (i = 0 is the first slot on the start date). */
  at: (i: number) => Date
  /** Index of the last slot, or Infinity with no end date. */
  last: number
  start: [number, number, number]
  period: number
  perDay: number
}

function buildSlots(med: MedicationSchedule): Slots | null {
  const period = periodDays(med)
  const start = parseDay(med.start_date)
  if (period === null || !start) return null
  const minutes = slotMinutes(med)
  const perDay = minutes.length

  const at = (i: number) => {
    const day = Math.floor(i / perDay) * period
    const m = minutes[i % perDay]
    return new Date(
      start[0],
      start[1],
      start[2] + day,
      Math.floor(m / 60),
      m % 60,
    )
  }

  let last = Infinity
  const end = med.end_date ? parseDay(med.end_date) : null
  if (end) {
    const endDays = daysBetween(start, new Date(end[0], end[1], end[2]))
    last = endDays < 0 ? -1 : Math.floor(endDays / period) * perDay + perDay - 1
  }
  return { at, last, start, period, perDay }
}

/** Index of the latest slot at or before `now`, or -1 if none yet. */
function previousSlot(slots: Slots, now: Date): number {
  const days = daysBetween(slots.start, now)
  if (days < 0) return -1
  let i = Math.min(
    (Math.floor(days / slots.period) + 1) * slots.perDay - 1,
    slots.last,
  )
  while (i >= 0 && slots.at(i) > now) i--
  while (i + 1 <= slots.last && slots.at(i + 1) <= now) i++
  return i
}

function startOfDay(day: [number, number, number]): Date {
  return new Date(day[0], day[1], day[2])
}

/**
 * Three-quarters of the way from slot i to the next one. Until then a missed
 * dose is still overdue and giving it counts as the late dose; after it, the
 * missed dose is skipped and a dose counts as an early one for the next slot.
 * Either way the next dose is never due within a quarter-interval of one
 * just given.
 */
function lateCutoff(slots: Slots, i: number): number {
  if (i + 1 > slots.last) return Infinity
  const from = slots.at(i).getTime()
  return from + (slots.at(i + 1).getTime() - from) * 0.75
}

/**
 * The slot to start matching doses from: two days' worth of slots before the
 * latest one, so a late dose for an earlier slot is matched to that slot and
 * not mistaken for a later one.
 */
function anchorSlot(slots: Slots, now: Date): number {
  return Math.max(0, previousSlot(slots, now) - 2 * slots.perDay)
}

/** Doses at or after this moment can only be for `anchor` or a later slot. */
function windowStartFor(slots: Slots, anchor: number): Date {
  return anchor === 0
    ? startOfDay(slots.start)
    : new Date(lateCutoff(slots, anchor - 1))
}

/**
 * Doses given at or after this moment count toward the next dose. Lets the
 * app fetch only the doses it needs. Null for medications with no schedule.
 */
export function doseWindowStart(
  med: MedicationSchedule,
  now: Date,
): Date | null {
  const slots = buildSlots(med)
  if (!slots) return null
  return windowStartFor(slots, anchorSlot(slots, now))
}

/**
 * Matches doses to slots: walks the slots in order from the anchor; each dose
 * skips slots whose late cutoff has passed (missed), then covers the next one
 * owed. Returns the slot owed next and which dose covered which slot.
 */
function matchDoses<D extends Dose>(
  slots: Slots,
  doses: readonly D[],
  now: Date,
): { due: number; covered: Map<number, D> } {
  const anchor = anchorSlot(slots, now)
  const windowStart = windowStartFor(slots, anchor).getTime()
  // The server stamps given_at, and a phone's clock can be a little behind,
  // so a dose given "just now" may look slightly in the future.
  const latest = now.getTime() + CLOCK_SKEW_MS
  const given = doses
    .map((dose) => ({ dose, t: new Date(dose.given_at).getTime() }))
    .filter(({ t }) => t >= windowStart && t <= latest)
    .sort((a, b) => a.t - b.t)

  let due = anchor
  const covered = new Map<number, D>()
  for (const { dose, t } of given) {
    while (lateCutoff(slots, due) <= t) due++
    covered.set(due, dose)
    due++
  }
  while (lateCutoff(slots, due) <= now.getTime()) due++
  return { due, covered }
}

/** The course is over once its last day has passed (or it has no days). */
function courseOver(med: MedicationSchedule, slots: Slots, now: Date) {
  const end = med.end_date ? parseDay(med.end_date) : null
  return slots.last < 0 || (end !== null && daysBetween(end, now) > 0)
}

/** When the next dose of a medication is due, given the doses already given. */
export function nextDoseDue(
  med: MedicationSchedule,
  doses: readonly Dose[],
  now: Date,
): NextDose {
  if (!med.active) return { kind: 'stopped' }
  const slots = buildSlots(med)
  if (!slots) return { kind: 'as_needed' }
  if (courseOver(med, slots, now)) return { kind: 'finished' }

  const { due } = matchDoses(slots, doses, now)
  if (due > slots.last) return { kind: 'finished' }
  const at = slots.at(due)
  return { kind: 'due', at, overdue: at.getTime() <= now.getTime() }
}

export type DoseSlotStatus =
  /** A dose was given for this time. */
  | 'given'
  /** Its time passed long enough ago that it was skipped. */
  | 'missed'
  /** The dose owed now: its time has passed and it hasn't been given. */
  | 'overdue'
  /** The dose owed next, later today. */
  | 'next'
  /** A later dose today, after the next one. */
  | 'later'

export type DoseSlot<D extends Dose = Dose> = {
  at: Date
  status: DoseSlotStatus
  /** The dose that covered this time, when status is 'given'. */
  dose: D | null
}

/**
 * Today's dose times for a medication and what happened to each, plus an
 * overdue dose from yesterday (e.g. last night's) if one is still owed.
 * Empty for stopped, as-needed and finished medications, and on days with no
 * dose (every-N-days and weekly schedules).
 */
export function todaysDoses<D extends Dose>(
  med: MedicationSchedule,
  doses: readonly D[],
  now: Date,
): DoseSlot<D>[] {
  if (!med.active) return []
  const slots = buildSlots(med)
  if (!slots || courseOver(med, slots, now)) return []

  const indices: number[] = []
  const days = daysBetween(slots.start, now)
  if (days >= 0 && days % slots.period === 0) {
    const first = (days / slots.period) * slots.perDay
    for (let i = first; i < first + slots.perDay && i <= slots.last; i++) {
      indices.push(i)
    }
  }

  const { due, covered } = matchDoses(slots, doses, now)
  // A dose from before today that is still owed comes first.
  if (
    due <= slots.last &&
    (indices.length === 0 || due < indices[0]) &&
    slots.at(due).getTime() <= now.getTime()
  ) {
    indices.unshift(due)
  }

  return indices.map((i) => {
    const at = slots.at(i)
    const dose = covered.get(i) ?? null
    let status: DoseSlotStatus
    if (dose) status = 'given'
    else if (i < due) status = 'missed'
    else if (i === due)
      status = at.getTime() <= now.getTime() ? 'overdue' : 'next'
    else status = 'later'
    return { at, status, dose }
  })
}

// ---------------------------------------------------------------------------
// Words for the screen
// ---------------------------------------------------------------------------

export function formatTime(date: Date, locale?: string): string {
  return date.toLocaleTimeString(locale, {
    hour: 'numeric',
    minute: '2-digit',
  })
}

function formatMinutes(m: number, locale?: string): string {
  return formatTime(new Date(2000, 0, 1, Math.floor(m / 60), m % 60), locale)
}

function dayWord(date: Date, now: Date, locale?: string): string {
  const diff = daysBetween(
    [now.getFullYear(), now.getMonth(), now.getDate()],
    date,
  )
  if (diff === 0) return 'today'
  if (diff === 1) return 'tomorrow'
  if (diff === -1) return 'yesterday'
  return date.toLocaleDateString(locale, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
}

/** "Due today at 8:00 PM", "Overdue since 8:00 AM", "As needed", … */
export function describeNextDose(
  next: NextDose,
  now: Date,
  locale?: string,
): string {
  switch (next.kind) {
    case 'as_needed':
      return 'As needed'
    case 'stopped':
      return 'Stopped'
    case 'finished':
      return 'Course finished'
    case 'due': {
      const day = dayWord(next.at, now, locale)
      const time = formatTime(next.at, locale)
      if (next.overdue) {
        return day === 'today'
          ? `Overdue since ${time}`
          : `Overdue since ${day} at ${time}`
      }
      return `Due ${day} at ${time}`
    }
  }
}

const WEEKDAYS = [
  'Sundays',
  'Mondays',
  'Tuesdays',
  'Wednesdays',
  'Thursdays',
  'Fridays',
  'Saturdays',
]

/** "Twice a day · 8:00 AM, 8:00 PM", "Every 3 days · 9:00 AM", "As needed". */
export function describeSchedule(
  med: MedicationSchedule,
  locale?: string,
): string {
  const period = periodDays(med)
  if (period === null) return 'As needed'
  const minutes = slotMinutes(med)
  const times = minutes.map((m) => formatMinutes(m, locale)).join(', ')
  let how: string
  if (med.frequency === 'weekly') {
    const start = parseDay(med.start_date)
    const weekday = start
      ? WEEKDAYS[new Date(start[0], start[1], start[2]).getDay()]
      : null
    how = weekday ? `Weekly on ${weekday}` : 'Weekly'
  } else if (period === 1) {
    how =
      minutes.length === 1
        ? 'Once a day'
        : minutes.length === 2
          ? 'Twice a day'
          : `${minutes.length} times a day`
  } else {
    how = `Every ${period} days`
  }
  return `${how} · ${times}`
}
