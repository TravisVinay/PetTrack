export const QUICK_LOG_TYPES = ['fed', 'walked', 'bath', 'groomed'] as const

export type QuickLogType = (typeof QUICK_LOG_TYPES)[number]

/** How long the Undo bar stays on screen after a tap. */
export const UNDO_MS = 6000

export const NOTE_MAX = 200

const LABELS: Record<string, { button: string; past: string }> = {
  fed: { button: 'Fed', past: 'Fed' },
  walked: { button: 'Walked', past: 'Walked' },
  bath: { button: 'Bath', past: 'Bathed' },
  groomed: { button: 'Groomed', past: 'Groomed' },
}

/** The word on the button and in activity lists, e.g. "Bath". */
export function logLabel(type: string): string {
  return LABELS[type]?.button ?? 'Other'
}

/** What a log is called in lists: its checklist item, or else its type. */
export function logTitle(log: { type: string; label: string | null }): string {
  return log.label?.trim() || logLabel(log.type)
}

/** A short confirmation, e.g. "Bathed Rex" or "Rex: Breakfast checked off". */
export function logConfirmation(
  type: string,
  petName: string,
  label: string | null = null,
): string {
  if (label?.trim()) return `${petName}: ${label.trim()} checked off`
  const past = LABELS[type]?.past
  return past ? `${past} ${petName}` : `Logged for ${petName}`
}

function sameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

/** Just the clock time, e.g. "8:05 AM". */
export function formatClock(loggedAt: string, locale?: string): string {
  const at = new Date(loggedAt)
  if (Number.isNaN(at.getTime())) return ''
  return at.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' })
}

/**
 * When a log happened, in words: "Just now", "5 min ago", "Today, 3:42 PM",
 * "Yesterday, 8:10 AM", "Nov 12, 8:10 AM" or "Dec 30, 2025, 8:10 AM".
 */
export function formatLogTime(
  loggedAt: string,
  now: Date,
  locale?: string,
): string {
  const at = new Date(loggedAt)
  if (Number.isNaN(at.getTime())) return ''

  const time = at.toLocaleTimeString(locale, {
    hour: 'numeric',
    minute: '2-digit',
  })
  const seconds = (now.getTime() - at.getTime()) / 1000

  // Clocks on two phones can disagree slightly, so "a bit in the future"
  // still counts as just now.
  if (seconds < 60 && seconds > -120) return 'Just now'
  if (seconds >= 60 && seconds < 3600) {
    return `${Math.floor(seconds / 60)} min ago`
  }
  if (sameDay(at, now)) return `Today, ${time}`

  const yesterday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - 1,
  )
  if (sameDay(at, yesterday)) return `Yesterday, ${time}`

  const date = at.toLocaleDateString(locale, {
    month: 'short',
    day: 'numeric',
    year: at.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  })
  return `${date}, ${time}`
}
