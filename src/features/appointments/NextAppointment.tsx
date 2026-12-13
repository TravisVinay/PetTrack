import { Link } from 'react-router'
import LoadError from '../../components/LoadError.tsx'
import { useLoad, type LoadState } from '../../lib/useLoad.ts'
import { CallClinicLink } from '../clinic/ClinicSection.tsx'
import { getClinic } from '../clinic/clinicApi.ts'
import { useHousehold } from '../household/householdContext.ts'
import {
  appointmentTitle,
  formatAppointmentTime,
  nextAppointment,
  type Appointment,
} from './appointments.ts'

/** Today's "next vet visit" card, with a call button for the clinic. */
export default function NextAppointment({
  pets,
  appointments,
}: {
  pets: { id: string; name: string }[]
  /** Loaded by the Today page (useAppointments), shared with Reminders. */
  appointments: LoadState<Appointment[]>
}) {
  const { household } = useHousehold()
  const clinic = useLoad(`clinic:${household.id}`, () =>
    getClinic(household.id),
  )
  const now = new Date()
  const next =
    appointments.status === 'ready'
      ? nextAppointment(appointments.data, now)
      : null
  const petName = next ? pets.find((p) => p.id === next.pet_id)?.name : null

  return (
    <section aria-labelledby="next-appointment">
      <h2
        id="next-appointment"
        className="mb-2 text-sm font-semibold text-slate-700"
      >
        Next vet visit
      </h2>
      {appointments.status === 'loading' && (
        <p role="status" className="text-sm text-slate-500">
          Loading…
        </p>
      )}
      {appointments.status === 'error' && (
        <LoadError message={appointments.error} onRetry={appointments.reload} />
      )}
      {appointments.status === 'ready' && !next && (
        <p className="rounded-xl border border-dashed border-slate-300 p-3 text-sm text-slate-600">
          No upcoming vet visits.{' '}
          <Link
            to="/health/appointments/new"
            className="font-semibold text-teal-700 dark:text-teal-300"
          >
            Add one
          </Link>
        </p>
      )}
      {next && (
        <div className="rounded-xl border border-slate-200 p-3">
          <Link to={`/health/appointments/${next.id}/edit`} className="block">
            <p className="font-semibold break-words">
              {petName && `${petName} · `}
              {appointmentTitle(next)}
            </p>
            <p className="text-slate-700">
              {formatAppointmentTime(next.starts_at, now)}
              {next.clinic && (
                <span className="text-slate-500"> · {next.clinic}</span>
              )}
            </p>
          </Link>
          {clinic.status === 'ready' && (
            <CallClinicLink clinic={clinic.data} className="mt-3" />
          )}
        </div>
      )}
    </section>
  )
}
