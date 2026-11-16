/** The optional one-tap buttons a pet can have besides feeding. */
export const OPTIONAL_LOG_TYPES = ['walked', 'bath', 'groomed'] as const

export type OptionalLogType = (typeof OPTIONAL_LOG_TYPES)[number]

export const FEEDINGS_MAX = 8
export const FEEDING_LABEL_MAX = 30

export type CareRoutine = {
  /** Daily feeding checklist, e.g. ['Breakfast', 'Dinner', 'Has kibble']. */
  feedings: string[]
  /** Which of Walked / Bath / Groomed this pet shows. */
  quickLogs: string[]
}

/** A sensible starting routine for a new pet; the user can change all of it. */
export function defaultRoutine(species: string): CareRoutine {
  switch (species) {
    case 'dog':
      return {
        feedings: ['Breakfast', 'Dinner'],
        quickLogs: ['walked', 'bath', 'groomed'],
      }
    case 'cat':
      return { feedings: ['Breakfast', 'Dinner'], quickLogs: ['bath'] }
    case 'rabbit':
    case 'small_mammal':
      return { feedings: [], quickLogs: ['groomed'] }
    case 'bird':
    case 'reptile':
    case 'fish':
      return { feedings: [], quickLogs: [] }
    default:
      return { feedings: [], quickLogs: ['walked', 'bath', 'groomed'] }
  }
}

function sameLabel(a: string, b: string) {
  return a.trim().toLowerCase() === b.trim().toLowerCase()
}

/**
 * Turns the form's "one per line" text into a clean list: trimmed, no blank
 * lines, no repeats (ignoring capital letters).
 */
export function parseFeedings(text: string): string[] {
  const items: string[] = []
  for (const line of text.split('\n')) {
    const item = line.trim().replace(/\s+/g, ' ')
    if (item && !items.some((existing) => sameLabel(existing, item))) {
      items.push(item)
    }
  }
  return items
}

/** Returns a message if the feeding list can't be saved, otherwise null. */
export function feedingsError(feedings: string[]): string | null {
  if (feedings.length > FEEDINGS_MAX) {
    return `Keep it to ${FEEDINGS_MAX} items or fewer.`
  }
  const tooLong = feedings.find((item) => item.length > FEEDING_LABEL_MAX)
  if (tooLong) {
    return `"${tooLong.slice(0, 20)}…" is too long. Keep each item under ${FEEDING_LABEL_MAX} characters.`
  }
  return null
}

/** Keeps only known buttons, in their standard order. */
export function cleanQuickLogs(quickLogs: string[]): string[] {
  return OPTIONAL_LOG_TYPES.filter((type) => quickLogs.includes(type))
}

/** Midnight at the start of `now`'s day, in the user's own time zone. */
export function startOfDay(now: Date): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate())
}

/** The parts of a care log the day's status is worked out from. */
export type DayLog = {
  id: string
  pet_id: string
  type: string
  label: string | null
  logged_by: string | null
  logged_at: string
}

function isToday(log: DayLog, now: Date) {
  const at = new Date(log.logged_at)
  const tomorrow = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
  )
  return at >= startOfDay(now) && at < tomorrow
}

function latest<T extends DayLog>(logs: T[]): T | null {
  return logs.reduce<T | null>(
    (best, log) => (!best || log.logged_at > best.logged_at ? log : best),
    null,
  )
}

export type FeedingStatus<T extends DayLog> = {
  label: string
  /** The log that ticked this item off today, or null if it's still to do. */
  doneBy: T | null
}

/** For each item on a pet's feeding checklist: has it been done today? */
export function feedingStatus<T extends DayLog>(
  petId: string,
  feedings: string[],
  logs: T[],
  now: Date,
): FeedingStatus<T>[] {
  const fedToday = logs.filter(
    (log) => log.pet_id === petId && log.type === 'fed' && isToday(log, now),
  )
  return feedings.map((label) => ({
    label,
    doneBy: latest(
      fedToday.filter((log) => log.label && sameLabel(log.label, label)),
    ),
  }))
}

/** Today's most recent log of one type for a pet, or null. */
export function lastToday<T extends DayLog>(
  petId: string,
  type: string,
  logs: T[],
  now: Date,
): T | null {
  return latest(
    logs.filter(
      (log) => log.pet_id === petId && log.type === type && isToday(log, now),
    ),
  )
}
