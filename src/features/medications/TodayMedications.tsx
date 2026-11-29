import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import LoadError from '../../components/LoadError.tsx'
import { errorMessage } from '../../lib/errorMessage.ts'
import { useLoad } from '../../lib/useLoad.ts'
import { useHousehold } from '../household/householdContext.ts'
import { UNDO_MS, formatClock } from '../logs/careLogs.ts'
import { useQuickLog } from '../logs/quickLogContext.ts'
import { useMemberName } from '../logs/useCareData.ts'
import {
  deleteDose,
  giveDose,
  listHouseholdMedications,
  type GivenDose,
  type MedicationWithDoses,
} from './medicationsApi.ts'
import { formatTime, todaysDoses, type DoseSlot } from './schedule.ts'

type PetName = { id: string; name: string }

type Row = {
  med: MedicationWithDoses
  petName: string
  slots: DoseSlot<GivenDose>[]
  overdue: boolean
}

/** Meds with something to show today, overdue ones first. */
function todayRows(
  meds: MedicationWithDoses[],
  pets: PetName[],
  now: Date,
): Row[] {
  const names = new Map(pets.map((p) => [p.id, p.name]))
  return meds
    .map((med) => {
      const slots = todaysDoses(med, med.doses, now)
      return {
        med,
        petName: names.get(med.pet_id) ?? '',
        slots,
        overdue: slots.some((s) => s.status === 'overdue'),
      }
    })
    .filter((row) => row.slots.length > 0)
    .sort(
      (a, b) =>
        Number(b.overdue) - Number(a.overdue) ||
        a.petName.localeCompare(b.petName) ||
        a.med.name.localeCompare(b.med.name),
    )
}

function slotTime(at: Date, now: Date) {
  const time = formatTime(at)
  return at.toDateString() === now.toDateString() ? time : `Yesterday ${time}`
}

/** Today's medication doses across the household, with a Given button. */
export default function TodayMedications({ pets }: { pets: PetName[] }) {
  const { household } = useHousehold()
  const { version } = useQuickLog()
  const nameOf = useMemberName()
  const meds = useLoad(
    `today-meds:${household.id}`,
    () => listHouseholdMedications(household.id),
    version,
  )
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{
    text: string
    undo: GivenDose | null
    isError: boolean
  } | null>(null)
  const now = new Date()

  // The Undo note goes away by itself.
  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => setMessage(null), UNDO_MS)
    return () => clearTimeout(timer)
  }, [message])

  async function handleGive(row: Row, slot: DoseSlot<GivenDose>) {
    setBusy(true)
    try {
      const dose = await giveDose(row.med)
      setMessage({
        text: `${row.petName}: ${row.med.name} ${formatTime(slot.at)} dose given`,
        undo: dose,
        isError: false,
      })
      if (meds.status !== 'loading') meds.reload()
    } catch (e) {
      setMessage({
        text: `Couldn't save that. ${errorMessage(e, '')}`.trim(),
        undo: null,
        isError: true,
      })
    } finally {
      setBusy(false)
    }
  }

  async function handleUndo(dose: GivenDose) {
    setBusy(true)
    try {
      await deleteDose(dose.id)
      setMessage({ text: 'Undone', undo: null, isError: false })
      if (meds.status !== 'loading') meds.reload()
    } catch (e) {
      setMessage({
        text: `Couldn't undo that. ${errorMessage(e, '')}`.trim(),
        undo: null,
        isError: true,
      })
    } finally {
      setBusy(false)
    }
  }

  const rows = meds.status === 'ready' ? todayRows(meds.data, pets, now) : []

  return (
    <section aria-labelledby="today-meds">
      <h2 id="today-meds" className="mb-2 text-sm font-semibold text-slate-700">
        Medications
      </h2>

      {meds.status === 'loading' && (
        <p role="status" className="text-sm text-slate-500">
          Loading…
        </p>
      )}
      {meds.status === 'error' && (
        <LoadError message={meds.error} onRetry={meds.reload} />
      )}
      {meds.status === 'ready' && rows.length === 0 && (
        <p className="rounded-xl border border-dashed border-slate-300 p-3 text-sm text-slate-600">
          No doses due today.{' '}
          {meds.data.length === 0 &&
            'Add a medication from a pet’s page to see its doses here.'}
        </p>
      )}

      <div aria-live="polite">
        {message && (
          <div
            className={`mb-2 flex items-center gap-2 rounded-lg py-1.5 pr-2 pl-3 text-sm text-white ${
              message.isError ? 'bg-red-700' : 'bg-slate-800'
            }`}
          >
            <p
              role={message.isError ? 'alert' : 'status'}
              className="min-w-0 flex-1"
            >
              {message.text}
            </p>
            {message.undo && (
              <button
                type="button"
                disabled={busy}
                onClick={() => handleUndo(message.undo!)}
                className="min-h-11 rounded-lg px-3 font-semibold text-teal-300 disabled:opacity-60"
              >
                Undo
              </button>
            )}
          </div>
        )}
      </div>

      {rows.length > 0 && (
        <ul className="space-y-2">
          {rows.map((row) => (
            <li
              key={row.med.id}
              className={`rounded-xl border p-3 ${
                row.overdue
                  ? 'border-amber-300 bg-amber-50'
                  : 'border-slate-200'
              }`}
            >
              <Link
                to={`/pets/${row.med.pet_id}`}
                className="block font-semibold break-words"
              >
                {row.petName && `${row.petName} · `}
                {row.med.name}
                {row.med.dose && (
                  <span className="font-normal text-slate-600">
                    {' '}
                    · {row.med.dose}
                  </span>
                )}
              </Link>
              <ul className="mt-1">
                {row.slots.map((slot) => (
                  <DoseLine
                    key={slot.at.getTime()}
                    slot={slot}
                    time={slotTime(slot.at, now)}
                    label={`${row.petName}'s ${row.med.name}`}
                    givenBy={slot.dose ? nameOf(slot.dose.given_by) : ''}
                    busy={busy}
                    onGive={() => handleGive(row, slot)}
                  />
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function DoseLine({
  slot,
  time,
  label,
  givenBy,
  busy,
  onGive,
}: {
  slot: DoseSlot<GivenDose>
  time: string
  label: string
  givenBy: string
  busy: boolean
  onGive: () => void
}) {
  const owed = slot.status === 'overdue' || slot.status === 'next'
  let detail: string
  switch (slot.status) {
    case 'given':
      detail = `Given${givenBy ? ` by ${givenBy}` : ''} at ${formatClock(slot.dose!.given_at)}`
      break
    case 'overdue':
      detail = 'Overdue'
      break
    case 'missed':
      detail = 'Missed'
      break
    case 'next':
      detail = 'Due'
      break
    case 'later':
      detail = 'Later'
  }

  return (
    <li className="flex min-h-11 items-center justify-between gap-3 text-sm">
      <p className="min-w-0">
        <span className="font-medium">{time}</span>{' '}
        <span
          className={
            slot.status === 'overdue'
              ? 'font-semibold text-amber-900'
              : slot.status === 'given'
                ? 'text-teal-800'
                : 'text-slate-500'
          }
        >
          {slot.status === 'given' && '✓ '}
          {detail}
        </span>
      </p>
      {owed && (
        <button
          type="button"
          disabled={busy}
          onClick={onGive}
          aria-label={`Mark ${label} ${time} dose given`}
          className={`min-h-11 shrink-0 rounded-lg px-4 font-semibold disabled:opacity-60 ${
            slot.status === 'overdue'
              ? 'bg-amber-600 text-white'
              : 'bg-teal-700 text-white'
          }`}
        >
          Given
        </button>
      )}
    </li>
  )
}
