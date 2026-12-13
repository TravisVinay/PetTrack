import { useContext } from 'react'
import { Link } from 'react-router'
import { QuickLogContext } from '../logs/quickLogContext.ts'
import LoadError from '../../components/LoadError.tsx'
import { useLoad } from '../../lib/useLoad.ts'
import { listMedications, type MedicationWithDoses } from './medicationsApi.ts'
import { describeNextDose, describeSchedule, nextDoseDue } from './schedule.ts'

function MedicationRow({
  med,
  petId,
  now,
}: {
  med: MedicationWithDoses
  petId: string
  now: Date
}) {
  const next = nextDoseDue(med, med.doses, now)
  const overdue = next.kind === 'due' && next.overdue
  const inactive = next.kind === 'stopped' || next.kind === 'finished'

  return (
    <li>
      <Link
        to={`/pets/${petId}/medications/${med.id}/edit`}
        className="flex min-h-14 items-center justify-between gap-3 px-3 py-2.5"
      >
        <div className="min-w-0">
          <p
            className={`font-medium break-words ${inactive ? 'text-slate-500' : ''}`}
          >
            {med.name}
            {med.dose && (
              <span className="font-normal text-slate-600"> · {med.dose}</span>
            )}
          </p>
          <p className="text-sm text-slate-500">{describeSchedule(med)}</p>
        </div>
        <p
          className={`shrink-0 text-right text-sm ${
            overdue
              ? 'rounded-md bg-amber-100 px-2 py-1 font-semibold text-amber-900'
              : inactive
                ? 'text-slate-500'
                : 'font-medium text-slate-700'
          }`}
        >
          {describeNextDose(next, now)}
        </p>
      </Link>
    </li>
  )
}

/** A pet's medications with when each is next due. */
export default function MedicationsSection({ petId }: { petId: string }) {
  // Reloads when doses are given here or on another member's phone.
  const version = useContext(QuickLogContext)?.version ?? 0
  const meds = useLoad(`meds:${petId}`, () => listMedications(petId), version)
  const now = new Date()

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-700">Medications</h2>
        <Link
          to={`/pets/${petId}/medications/new`}
          className="flex min-h-11 items-center px-1 text-sm font-semibold text-teal-700 dark:text-teal-300"
        >
          + Add
        </Link>
      </div>

      {meds.status === 'loading' && (
        <p role="status" className="text-sm text-slate-500">
          Loading…
        </p>
      )}
      {meds.status === 'error' && (
        <LoadError message={meds.error} onRetry={meds.reload} />
      )}
      {meds.status === 'ready' && meds.data.length === 0 && (
        <p className="rounded-xl border border-dashed border-slate-300 p-3 text-sm text-slate-600">
          No medications. Add one to see when each dose is due.
        </p>
      )}
      {meds.status === 'ready' && meds.data.length > 0 && (
        <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
          {meds.data.map((med) => (
            <MedicationRow key={med.id} med={med} petId={petId} now={now} />
          ))}
        </ul>
      )}
    </div>
  )
}
