import { useState, type FormEvent } from 'react'
import LoadError from '../../components/LoadError.tsx'
import { errorMessage } from '../../lib/errorMessage.ts'
import { useLoad } from '../../lib/useLoad.ts'
import { useHousehold } from '../household/householdContext.ts'
import {
  CLINIC_ADDRESS_MAX,
  CLINIC_NAME_MAX,
  CLINIC_PHONE_MAX,
  clinicToFormValues,
  hasClinic,
  mapsHref,
  telHref,
  toClinicFields,
  validateClinicForm,
  type Clinic,
  type ClinicFormErrors,
  type ClinicFormValues,
} from './clinic.ts'
import { getClinic, updateClinic } from './clinicApi.ts'
import { inputClass, labelClass } from '../../components/formStyles.ts'
import { useFocusInvalid } from '../../lib/useFocusInvalid.ts'

/** A big tap-to-call button for the clinic, or nothing without a usable number. */
export function CallClinicLink({
  clinic,
  className = '',
  urgent = false,
}: {
  clinic: Clinic
  className?: string
  /** Red and larger, for the emergency screen. */
  urgent?: boolean
}) {
  const href = telHref(clinic.vet_clinic_phone)
  if (!href) return null
  const tone = urgent ? 'min-h-14 bg-red-700 text-lg' : 'min-h-12 bg-teal-700'
  return (
    <a
      href={href}
      className={`flex items-center justify-center rounded-lg px-4 py-2 text-center font-semibold break-words text-white ${tone} ${className}`}
    >
      Call {clinic.vet_clinic_name || 'the clinic'} · {clinic.vet_clinic_phone}
    </a>
  )
}

function ClinicDetails({ clinic }: { clinic: Clinic }) {
  const maps = mapsHref(clinic.vet_clinic_address)
  return (
    <>
      {clinic.vet_clinic_name && (
        <p className="text-lg font-semibold break-words">
          {clinic.vet_clinic_name}
        </p>
      )}
      {clinic.vet_clinic_phone && !telHref(clinic.vet_clinic_phone) && (
        <p className="text-slate-700">{clinic.vet_clinic_phone}</p>
      )}
      {maps && (
        <a
          href={maps}
          target="_blank"
          rel="noreferrer"
          className="mt-1 block text-sm break-words whitespace-pre-line text-teal-700 dark:text-teal-300 underline"
        >
          {clinic.vet_clinic_address}
        </a>
      )}
      <CallClinicLink clinic={clinic} className="mt-3" />
    </>
  )
}

function ClinicForm({
  clinic,
  onSaved,
  onCancel,
}: {
  clinic: Clinic
  onSaved: () => void
  onCancel: () => void
}) {
  const { household } = useHousehold()
  const [values, setValues] = useState<ClinicFormValues>(() =>
    clinicToFormValues(clinic),
  )
  const [errors, setErrors] = useState<ClinicFormErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const set = (key: keyof ClinicFormValues, value: string) =>
    setValues((v) => ({ ...v, [key]: value }))
  const err = (key: keyof ClinicFormValues) =>
    errors[key]
      ? {
          'aria-invalid': true as const,
          'aria-describedby': `clinic-${key}-error`,
        }
      : {}

  const [formRef, focusInvalid] = useFocusInvalid()

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const found = validateClinicForm(values)
    setErrors(found)
    if (Object.keys(found).length > 0) {
      focusInvalid()
      return
    }
    setBusy(true)
    setSubmitError(null)
    try {
      await updateClinic(household.id, toClinicFields(values))
      onSaved()
    } catch (e) {
      setSubmitError(errorMessage(e, 'Could not save the clinic.'))
      setBusy(false)
    }
  }

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      noValidate
      className="space-y-3"
    >
      {(
        [
          [
            'name',
            'Clinic name',
            'text',
            CLINIC_NAME_MAX,
            'e.g. Northside Vet',
          ],
          ['phone', 'Phone', 'tel', CLINIC_PHONE_MAX, 'e.g. (206) 555-0142'],
        ] as const
      ).map(([key, label, type, max, placeholder]) => (
        <div key={key}>
          <label className={labelClass}>
            {label}
            <input
              type={type}
              name={key}
              autoComplete={type === 'tel' ? 'tel' : 'organization'}
              maxLength={max}
              placeholder={placeholder}
              value={values[key]}
              onChange={(e) => set(key, e.target.value)}
              className={inputClass}
              {...err(key)}
            />
          </label>
          {errors[key] && (
            <p
              id={`clinic-${key}-error`}
              className="mt-1 text-sm text-red-700 dark:text-red-400"
            >
              {errors[key]}
            </p>
          )}
        </div>
      ))}
      <div>
        <label className={labelClass}>
          Address
          <textarea
            name="address"
            rows={2}
            autoComplete="street-address"
            maxLength={CLINIC_ADDRESS_MAX}
            value={values.address}
            onChange={(e) => set('address', e.target.value)}
            className={inputClass}
            {...err('address')}
          />
        </label>
        {errors.address && (
          <p
            id="clinic-address-error"
            className="mt-1 text-sm text-red-700 dark:text-red-400"
          >
            {errors.address}
          </p>
        )}
      </div>

      {submitError && (
        <p
          role="alert"
          className="rounded-lg bg-red-50 p-3 text-sm text-red-800"
        >
          {submitError}
        </p>
      )}

      <div className="flex gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={onCancel}
          className="min-h-11 flex-1 rounded-lg border border-slate-300 px-4 font-medium"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={busy}
          className="min-h-11 flex-1 rounded-lg bg-teal-700 px-4 font-semibold text-white disabled:opacity-60"
        >
          Save clinic
        </button>
      </div>
    </form>
  )
}

/** The household's vet clinic, with a call button; members can edit it. */
export default function ClinicSection() {
  const { household } = useHousehold()
  const clinic = useLoad(`clinic:${household.id}`, () =>
    getClinic(household.id),
  )
  const [editing, setEditing] = useState(false)

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-700">Vet clinic</h2>
        {clinic.status === 'ready' && hasClinic(clinic.data) && !editing && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="flex min-h-11 items-center px-1 text-sm font-semibold text-teal-700 dark:text-teal-300"
          >
            Edit
          </button>
        )}
      </div>

      {clinic.status === 'loading' && (
        <p role="status" className="text-sm text-slate-500">
          Loading…
        </p>
      )}
      {clinic.status === 'error' && (
        <LoadError message={clinic.error} onRetry={clinic.reload} />
      )}
      {clinic.status === 'ready' && (
        <div className="rounded-xl border border-slate-200 p-3">
          {editing ? (
            <ClinicForm
              clinic={clinic.data}
              onCancel={() => setEditing(false)}
              onSaved={() => {
                setEditing(false)
                clinic.reload()
              }}
            />
          ) : hasClinic(clinic.data) ? (
            <ClinicDetails clinic={clinic.data} />
          ) : (
            <>
              <p className="text-sm text-slate-600">
                Save your vet’s number so anyone in the household can call them
                in one tap, including from the emergency screen.
              </p>
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="mt-3 min-h-11 w-full rounded-lg bg-teal-700 px-4 font-semibold text-white"
              >
                Add your vet clinic
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}
