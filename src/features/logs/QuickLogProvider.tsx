import { errorMessage } from '../../lib/errorMessage.ts'
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react'
import { useHousehold } from '../household/householdContext.ts'
import { useHouseholdChanges } from '../household/useHouseholdChanges.ts'
import { NOTE_MAX, UNDO_MS, logConfirmation } from './careLogs.ts'
import {
  createLog,
  deleteLog,
  updateLogNote,
  type CareLog,
  type LoggablePet,
} from './logsApi.ts'
import { QuickLogContext, type QuickLogState } from './quickLogContext.ts'

type Toast =
  | { kind: 'logged'; log: CareLog; petName: string; noteOpen: boolean }
  | { kind: 'message'; text: string; isError: boolean }

function errorText(e: unknown, fallback: string) {
  const detail = errorMessage(e, '')
  return detail ? `${fallback} ${detail}` : fallback
}

type Props = {
  /** The pages that can log care. */
  children: ReactNode
  /** Where the Undo bar goes; rendered after the children. */
  after?: ReactNode
}

/**
 * Provides `logCare()` to the pages inside it and shows the Undo bar after
 * each log. The bar sits between `children` and `after` (the bottom nav).
 */
export default function QuickLogProvider({ children, after }: Props) {
  const [toast, setToast] = useState<Toast | null>(null)
  const [version, setVersion] = useState(0)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const { household } = useHousehold()

  // Changes made by other members (or on another device) reload lists too.
  useHouseholdChanges(household.id, () => setVersion((n) => n + 1))

  // The bar goes away by itself, unless the user is writing a note.
  const timed = toast !== null && !(toast.kind === 'logged' && toast.noteOpen)
  useEffect(() => {
    if (!timed) return
    const timer = setTimeout(() => setToast(null), UNDO_MS)
    return () => clearTimeout(timer)
  }, [timed, toast])

  const logCare = useCallback(
    async (pet: LoggablePet, type: string, label: string | null = null) => {
      try {
        const log = await createLog(pet, type, label)
        setNote('')
        setToast({ kind: 'logged', log, petName: pet.name, noteOpen: false })
        setVersion((n) => n + 1)
      } catch (e) {
        setToast({
          kind: 'message',
          text: errorText(e, "Couldn't save that."),
          isError: true,
        })
      }
    },
    [],
  )

  const removeLog = useCallback(async (log: CareLog, message: string) => {
    try {
      await deleteLog(log.id)
      setToast({ kind: 'message', text: message, isError: false })
      setVersion((n) => n + 1)
    } catch (e) {
      setToast({
        kind: 'message',
        text: errorText(e, "Couldn't change that."),
        isError: true,
      })
    }
  }, [])

  const value = useMemo<QuickLogState>(
    () => ({ logCare, removeLog, version }),
    [logCare, removeLog, version],
  )

  async function handleUndo(log: CareLog) {
    setBusy(true)
    try {
      await deleteLog(log.id)
      setToast({ kind: 'message', text: 'Undone', isError: false })
      setVersion((n) => n + 1)
    } catch (e) {
      setToast({
        kind: 'message',
        text: errorText(e, "Couldn't undo that."),
        isError: true,
      })
    } finally {
      setBusy(false)
    }
  }

  async function handleSaveNote(event: FormEvent, log: CareLog) {
    event.preventDefault()
    if (!note.trim()) {
      setToast(null)
      return
    }
    setBusy(true)
    try {
      await updateLogNote(log.id, note)
      setToast({ kind: 'message', text: 'Note saved', isError: false })
      setVersion((n) => n + 1)
    } catch (e) {
      setToast({
        kind: 'message',
        text: errorText(e, "Couldn't save the note."),
        isError: true,
      })
    } finally {
      setBusy(false)
    }
  }

  const actionClass =
    'min-h-11 rounded-lg px-3 font-semibold disabled:opacity-60'

  return (
    <QuickLogContext.Provider value={value}>
      {children}

      <div aria-live="polite">
        {toast?.kind === 'message' && (
          <p
            role={toast.isError ? 'alert' : 'status'}
            className={`px-4 py-3 text-sm text-white ${
              toast.isError ? 'bg-red-700' : 'bg-slate-800'
            }`}
          >
            {toast.text}
          </p>
        )}

        {toast?.kind === 'logged' && !toast.noteOpen && (
          <div className="flex items-center gap-2 bg-slate-800 py-1.5 pr-2 pl-4 text-white">
            <p role="status" className="min-w-0 flex-1 truncate text-sm">
              {logConfirmation(toast.log.type, toast.petName, toast.log.label)}
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => setToast({ ...toast, noteOpen: true })}
              className={`${actionClass} text-slate-200`}
            >
              Add note
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleUndo(toast.log)}
              className={`${actionClass} text-teal-300`}
            >
              Undo
            </button>
          </div>
        )}

        {toast?.kind === 'logged' && toast.noteOpen && (
          <form
            onSubmit={(event) => handleSaveNote(event, toast.log)}
            className="bg-slate-800 p-3 text-white"
          >
            <label className="block text-sm">
              Note for "
              {logConfirmation(toast.log.type, toast.petName, toast.log.label)}"
              <input
                type="text"
                autoFocus
                maxLength={NOTE_MAX}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. half a cup, left some"
                className="mt-1 block w-full rounded-lg border border-slate-500 bg-white px-3 py-2.5 text-base text-slate-900"
              />
            </label>
            <div className="mt-2 flex justify-end gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setToast(null)}
                className={`${actionClass} text-slate-200`}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className={`${actionClass} bg-teal-600 text-white`}
              >
                Save note
              </button>
            </div>
          </form>
        )}
      </div>

      {after}
    </QuickLogContext.Provider>
  )
}
