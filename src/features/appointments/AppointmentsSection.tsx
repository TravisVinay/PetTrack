import { useContext, useState } from 'react'
import { Link } from 'react-router'
import LoadError from '../../components/LoadError.tsx'
import { useLoad } from '../../lib/useLoad.ts'
import { useHousehold } from '../household/householdContext.ts'
import { QuickLogContext } from '../logs/quickLogContext.ts'
import { listPets } from '../pets/petsApi.ts'
import {
  appointmentTitle,
  formatAppointmentTime,
  splitAppointments,
  type Appointment,
} from './appointments.ts'
import { listAppointments } from './appointmentsApi.ts'

/** How many past visits show before "Show all". */
const PAST_SHOWN = 5

function AppointmentRow({
  appointment,
  petName,
  now,
}: {
  appointment: Appointment
  petName: string
  now: Date
}) {
  const details = [petName, appointment.clinic].filter(Boolean).join(' · ')
  return (
    <li>
      <Link
        to={`/health/appointments/${appointment.id}/edit`}
        className="flex min-h-14 items-center justify-between gap-3 px-3 py-2.5"
      >
        <div className="min-w-0">
          <p className="font-medium break-words">
            {appointmentTitle(appointment)}
          </p>
          {details && (
            <p className="text-sm break-words text-slate-500">{details}</p>
          )}
        </div>
        <p className="shrink-0 text-right text-sm font-medium text-slate-700">
          {formatAppointmentTime(appointment.starts_at, now)}
        </p>
      </Link>
    </li>
  )
}

/** Upcoming (soonest first) and past (latest first) vet visits. */
export default function AppointmentsSection() {
  const { household } = useHousehold()
  const version = useContext(QuickLogContext)?.version ?? 0
  const appointments = useLoad(
    `appointments:${household.id}`,
    () => listAppointments(household.id),
    version,
  )
  const pets = useLoad(`pets:${household.id}`, () => listPets(household.id))
  const [showAllPast, setShowAllPast] = useState(false)
  const now = new Date()

  const names = new Map(
    pets.status === 'ready' ? pets.data.map((p) => [p.id, p.name]) : [],
  )
  const hasPets = pets.status !== 'ready' || pets.data.length > 0

  const list = (items: Appointment[]) => (
    <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
      {items.map((a) => (
        <AppointmentRow
          key={a.id}
          appointment={a}
          petName={names.get(a.pet_id) ?? ''}
          now={now}
        />
      ))}
    </ul>
  )

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-700">Appointments</h2>
        {hasPets && (
          <Link
            to="/health/appointments/new"
            className="flex min-h-11 items-center px-1 text-sm font-semibold text-teal-700"
          >
            + Add
          </Link>
        )}
      </div>

      {appointments.status === 'loading' && (
        <p role="status" className="text-sm text-slate-500">
          Loading…
        </p>
      )}
      {appointments.status === 'error' && (
        <LoadError message={appointments.error} onRetry={appointments.reload} />
      )}
      {appointments.status === 'ready' &&
        (() => {
          const { upcoming, past } = splitAppointments(appointments.data, now)
          const shownPast = showAllPast ? past : past.slice(0, PAST_SHOWN)
          return (
            <>
              <h3 className="mb-1 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Upcoming
              </h3>
              {upcoming.length > 0 ? (
                list(upcoming)
              ) : (
                <p className="rounded-xl border border-dashed border-slate-300 p-3 text-sm text-slate-600">
                  {hasPets
                    ? 'No upcoming vet visits.'
                    : 'Add a pet first, then you can add their vet visits.'}
                </p>
              )}

              {past.length > 0 && (
                <>
                  <h3 className="mt-4 mb-1 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                    Past
                  </h3>
                  {list(shownPast)}
                  {past.length > PAST_SHOWN && (
                    <button
                      type="button"
                      onClick={() => setShowAllPast((v) => !v)}
                      className="mt-1 min-h-11 px-1 text-sm font-semibold text-teal-700"
                    >
                      {showAllPast
                        ? 'Show fewer'
                        : `Show all ${past.length} past visits`}
                    </button>
                  )}
                </>
              )}
            </>
          )
        })()}
    </div>
  )
}
