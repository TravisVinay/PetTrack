import { useState } from 'react'
import { formatClock, logLabel } from './careLogs.ts'
import {
  cleanQuickLogs,
  feedingStatus,
  lastDoneText,
  lastToday,
} from './careRoutine.ts'
import type { CareLog, LastLog, LoggablePet } from './logsApi.ts'
import { useQuickLog } from './quickLogContext.ts'

export type CarePet = LoggablePet & {
  feedings: string[]
  quick_logs: string[]
}

type Props = {
  pet: CarePet
  /** Today's logs for the household, or null while they are loading. */
  todaysLogs: CareLog[] | null
  /** Turns a user id into a display name. */
  nameOf: (userId: string | null) => string
  /**
   * When each kind of care was last done, on any day. Buttons not yet used
   * today show it ("12 days ago"). Leave out or pass null while loading.
   */
  lastLogs?: LastLog[] | null
}

function CheckIcon({ done }: { done: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
        done
          ? 'border-teal-700 dark:border-teal-500 bg-teal-700 text-white'
          : 'border-slate-400 bg-surface'
      }`}
    >
      {done && (
        <svg
          viewBox="0 0 24 24"
          className="h-4 w-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M5 12.5l4.5 4.5L19 7.500" />
        </svg>
      )}
    </span>
  )
}

/**
 * A pet's care for today: its feeding checklist (each item ticked off once a
 * day) and whichever of the Walked / Bath / Groomed buttons it has switched on.
 */
export default function PetCareControls({
  pet,
  todaysLogs,
  nameOf,
  lastLogs,
}: Props) {
  const { logCare, removeLog } = useQuickLog()
  const [saving, setSaving] = useState<string | null>(null)
  const now = new Date()
  const logs = todaysLogs ?? []
  const loading = todaysLogs === null

  const checklist = feedingStatus(pet.id, pet.feedings, logs, now)
  // A pet with no feeding schedule gets a plain "Fed" button instead.
  const buttons = [
    ...(pet.feedings.length === 0 ? ['fed'] : []),
    ...cleanQuickLogs(pet.quick_logs),
  ]

  // One action at a time, so a double tap can't log twice.
  async function run(key: string, action: () => Promise<void>) {
    setSaving(key)
    try {
      await action()
    } finally {
      setSaving(null)
    }
  }

  return (
    <div className="space-y-2">
      {checklist.length > 0 && (
        <ul
          aria-label={`Feeding checklist for ${pet.name}`}
          className="space-y-2"
        >
          {checklist.map(({ label, doneBy }) => {
            const who = doneBy ? nameOf(doneBy.logged_by) : ''
            return (
              <li key={label}>
                <button
                  type="button"
                  aria-pressed={doneBy !== null}
                  disabled={loading || saving !== null}
                  onClick={() =>
                    run(`fed:${label}`, () =>
                      doneBy
                        ? removeLog(doneBy, `${pet.name}: ${label} unchecked`)
                        : logCare(pet, 'fed', label),
                    )
                  }
                  className={`flex min-h-12 w-full items-center gap-3 rounded-lg border px-3 text-left ${
                    doneBy
                      ? 'border-teal-200 bg-teal-50'
                      : 'border-slate-300 bg-surface'
                  }`}
                >
                  <CheckIcon done={doneBy !== null} />
                  <span className="min-w-0 flex-1 truncate font-medium">
                    {label}
                  </span>
                  {doneBy && (
                    <span className="shrink-0 text-sm text-slate-600">
                      {[who, formatClock(doneBy.logged_at)]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {buttons.length > 0 && (
        <div
          role="group"
          aria-label={`Log care for ${pet.name}`}
          className="flex gap-2"
        >
          {buttons.map((type) => {
            const last = lastToday(pet.id, type, logs, now)
            return (
              <button
                key={type}
                type="button"
                disabled={saving !== null}
                onClick={() => run(type, () => logCare(pet, type))}
                className={`min-h-12 flex-1 rounded-lg border px-1 text-sm font-semibold active:bg-teal-100 ${
                  last
                    ? 'border-teal-200 bg-teal-50 text-teal-900'
                    : 'border-teal-700 dark:border-teal-500 bg-surface text-teal-800'
                }`}
              >
                {logLabel(type)}
                {last ? (
                  <span className="block text-xs font-normal text-slate-600">
                    ✓ {formatClock(last.logged_at)}
                  </span>
                ) : (
                  lastLogs && (
                    <span className="block text-xs font-normal text-slate-500">
                      {lastDoneText(
                        lastLogs.find(
                          (l) => l.pet_id === pet.id && l.type === type,
                        )?.logged_at ?? null,
                        now,
                      )}
                    </span>
                  )
                )}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
