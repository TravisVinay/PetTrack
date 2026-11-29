import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import LoadError from '../../components/LoadError.tsx'
import { errorMessage } from '../../lib/errorMessage.ts'
import { useLoad } from '../../lib/useLoad.ts'
import { getClinic } from '../clinic/clinicApi.ts'
import { useHousehold } from '../household/householdContext.ts'
import { listPets, type Pet } from '../pets/petsApi.ts'
import {
  APPOINTMENT_NOTES_MAX,
  CLINIC_MAX,
  REASON_MAX,
  appointmentTitle,
  appointmentToFormValues,
  emptyAppointmentForm,
  toAppointmentFields,
  validateAppointmentForm,
  type Appointment,
  type AppointmentFormErrors,
  type AppointmentFormValues,
} from './appointments.ts'
import {
  createAppointment,
  deleteAppointment,
  getAppointment,
  updateAppointment,
} from './appointmentsApi.ts'

const inputClass =
  'mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base ' +
  'focus:border-teal-600 focus:ring-2 focus:ring-teal-600/30 focus:outline-none'
const labelClass = 'block text-sm font-medium text-slate-700'

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null
  return (
    <p id={id} className="mt-1 text-sm text-red-700">
      {message}
    </p>
  )
}

function AppointmentForm({
  pets,
  appointment,
  initial,
}: {
  pets: Pet[]
  appointment: Appointment | null
  initial: AppointmentFormValues
}) {
  const navigate = useNavigate()
  const { household } = useHousehold()
  const [values, setValues] = useState(initial)
  const [errors, setErrors] = useState<AppointmentFormErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  const set = (key: keyof AppointmentFormValues, value: string) =>
    setValues((v) => ({ ...v, [key]: value }))
  const err = (key: keyof AppointmentFormValues) =>
    errors[key]
      ? { 'aria-invalid': true as const, 'aria-describedby': `${key}-error` }
      : {}

  async function run(action: () => Promise<void>, fallback: string) {
    setBusy(true)
    setSubmitError(null)
    try {
      await action()
      navigate('/health', { replace: true })
    } catch (e) {
      setSubmitError(errorMessage(e, fallback))
      setBusy(false)
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const found = validateAppointmentForm(values)
    setErrors(found)
    if (Object.keys(found).length > 0) return
    const fields = toAppointmentFields(values)
    void run(async () => {
      if (appointment) await updateAppointment(appointment.id, fields)
      else
        await createAppointment(
          { id: values.petId, householdId: household.id },
          fields,
        )
    }, 'Could not save the appointment.')
  }

  const petName = pets.find((p) => p.id === values.petId)?.name

  return (
    <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
      {appointment ? (
        <p className="text-slate-700">
          For{' '}
          <span className="font-semibold">{petName ?? 'a removed pet'}</span>
        </p>
      ) : (
        <div>
          <label className={labelClass}>
            Pet
            <select
              name="petId"
              value={values.petId}
              onChange={(e) => set('petId', e.target.value)}
              className={inputClass}
              {...err('petId')}
            >
              <option value="">Choose a pet</option>
              {pets.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <FieldError id="petId-error" message={errors.petId} />
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelClass}>
            Date
            <input
              type="date"
              name="date"
              value={values.date}
              onChange={(e) => set('date', e.target.value)}
              className={inputClass}
              {...err('date')}
            />
          </label>
          <FieldError id="date-error" message={errors.date} />
        </div>
        <div>
          <label className={labelClass}>
            Time
            <input
              type="time"
              name="time"
              value={values.time}
              onChange={(e) => set('time', e.target.value)}
              className={inputClass}
              {...err('time')}
            />
          </label>
          <FieldError id="time-error" message={errors.time} />
        </div>
      </div>

      <div>
        <label className={labelClass}>
          Reason <span className="font-normal text-slate-500">(optional)</span>
          <input
            type="text"
            name="reason"
            maxLength={REASON_MAX}
            placeholder="e.g. Annual checkup, vaccines"
            value={values.reason}
            onChange={(e) => set('reason', e.target.value)}
            className={inputClass}
            {...err('reason')}
          />
        </label>
        <FieldError id="reason-error" message={errors.reason} />
      </div>

      <div>
        <label className={labelClass}>
          Clinic <span className="font-normal text-slate-500">(optional)</span>
          <input
            type="text"
            name="clinic"
            maxLength={CLINIC_MAX}
            placeholder="e.g. Northside Vet"
            value={values.clinic}
            onChange={(e) => set('clinic', e.target.value)}
            className={inputClass}
            {...err('clinic')}
          />
        </label>
        <FieldError id="clinic-error" message={errors.clinic} />
      </div>

      <div>
        <label className={labelClass}>
          Notes <span className="font-normal text-slate-500">(optional)</span>
          <textarea
            name="notes"
            rows={3}
            maxLength={APPOINTMENT_NOTES_MAX}
            placeholder="e.g. Bring vaccine records; what the vet said"
            value={values.notes}
            onChange={(e) => set('notes', e.target.value)}
            className={inputClass}
            {...err('notes')}
          />
        </label>
        <FieldError id="notes-error" message={errors.notes} />
      </div>

      {submitError && (
        <p
          role="alert"
          className="rounded-lg bg-red-50 p-3 text-sm text-red-800"
        >
          {submitError}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="min-h-12 w-full rounded-lg bg-teal-700 px-4 font-semibold text-white disabled:opacity-60"
      >
        {appointment ? 'Save changes' : 'Add appointment'}
      </button>

      {appointment &&
        (confirmingDelete ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3">
            <p className="text-sm text-red-900">
              Delete “{appointmentTitle(appointment)}”? It will be removed for
              everyone in the household.
            </p>
            <div className="mt-3 flex gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmingDelete(false)}
                className="min-h-11 flex-1 rounded-lg border border-slate-300 bg-white px-4 font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void run(
                    () => deleteAppointment(appointment.id),
                    'Could not delete the appointment.',
                  )
                }
                className="min-h-11 flex-1 rounded-lg bg-red-700 px-4 font-semibold text-white disabled:opacity-60"
              >
                Yes, delete
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmingDelete(true)}
            className="min-h-12 w-full rounded-lg border border-red-300 px-4 font-medium text-red-700"
          >
            Delete
          </button>
        ))}
    </form>
  )
}

type Loaded = {
  pets: Pet[]
  appointment: Appointment | null
  clinicName: string | null
}

/** /health/appointments/new[?pet=<id>] and /health/appointments/:appointmentId/edit */
export default function AppointmentFormPage() {
  const { appointmentId } = useParams()
  const [search] = useSearchParams()
  const { household } = useHousehold()
  const loaded = useLoad<Loaded>(
    `appointment:${appointmentId ?? 'new'}`,
    async () => {
      const [pets, appointment, clinic] = await Promise.all([
        listPets(household.id),
        appointmentId ? getAppointment(appointmentId) : null,
        appointmentId ? null : getClinic(household.id),
      ])
      return {
        pets,
        appointment,
        clinicName: clinic?.vet_clinic_name ?? null,
      }
    },
  )

  function initialValues({ pets, appointment, clinicName }: Loaded) {
    if (appointment) return appointmentToFormValues(appointment)
    const wanted = search.get('pet')
    const petId = pets.some((p) => p.id === wanted)
      ? wanted!
      : pets.length === 1
        ? pets[0].id
        : ''
    return emptyAppointmentForm(petId, clinicName, new Date())
  }

  return (
    <section>
      <Link to="/health" className="text-sm font-medium text-teal-700">
        ← Back
      </Link>
      <h1 className="mt-3 text-2xl font-semibold">
        {appointmentId ? 'Edit appointment' : 'Add appointment'}
      </h1>
      {loaded.status === 'loading' && (
        <p role="status" className="mt-3 text-slate-500">
          Loading…
        </p>
      )}
      {loaded.status === 'error' && (
        <div className="mt-3">
          <LoadError message={loaded.error} onRetry={loaded.reload} />
        </div>
      )}
      {loaded.status === 'ready' &&
        appointmentId &&
        !loaded.data.appointment && (
          <p className="mt-3 text-slate-600">
            This appointment doesn’t exist or has been removed.
          </p>
        )}
      {loaded.status === 'ready' &&
        (!appointmentId || loaded.data.appointment) && (
          <AppointmentForm
            pets={loaded.data.pets}
            appointment={loaded.data.appointment}
            initial={initialValues(loaded.data)}
          />
        )}
    </section>
  )
}
