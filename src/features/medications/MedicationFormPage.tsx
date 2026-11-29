import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import LoadError from '../../components/LoadError.tsx'
import { errorMessage } from '../../lib/errorMessage.ts'
import { useLoad } from '../../lib/useLoad.ts'
import { useHousehold } from '../household/householdContext.ts'
import { toDateOnly } from '../pets/petAge.ts'
import {
  DOSE_MAX,
  HOW_OFTEN,
  INTERVAL_MAX,
  MED_NAME_MAX,
  NOTES_MAX,
  changeHowOften,
  emptyMedicationForm,
  medicationToFormValues,
  toMedicationFields,
  validateMedicationForm,
  type HowOften,
  type Medication,
  type MedicationFormErrors,
  type MedicationFormValues,
} from './medicationForm.ts'
import {
  createMedication,
  deleteMedication,
  getMedication,
  updateMedication,
} from './medicationsApi.ts'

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

const TIME_LABELS: Record<HowOften, string[]> = {
  once_daily: ['Time'],
  twice_daily: ['First dose', 'Second dose'],
  every_n_days: ['Time'],
  weekly: ['Time'],
  as_needed: [],
}

function MedicationForm({
  petId,
  med,
}: {
  petId: string
  med: Medication | null
}) {
  const navigate = useNavigate()
  const { household } = useHousehold()
  const [values, setValues] = useState<MedicationFormValues>(() =>
    med
      ? medicationToFormValues(med)
      : emptyMedicationForm(toDateOnly(new Date())),
  )
  const [errors, setErrors] = useState<MedicationFormErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const back = `/pets/${petId}`

  function set<K extends keyof MedicationFormValues>(
    key: K,
    value: MedicationFormValues[K],
  ) {
    setValues((current) => ({ ...current, [key]: value }))
  }

  async function run(action: () => Promise<void>, fallback: string) {
    setBusy(true)
    setSubmitError(null)
    try {
      await action()
      navigate(back, { replace: true })
    } catch (e) {
      setSubmitError(errorMessage(e, fallback))
      setBusy(false)
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const found = validateMedicationForm(values)
    setErrors(found)
    if (Object.keys(found).length > 0) return
    const fields = toMedicationFields(values)
    void run(async () => {
      if (med) await updateMedication(med.id, fields)
      else
        await createMedication({ id: petId, householdId: household.id }, fields)
    }, 'Could not save the medication.')
  }

  const err = (key: keyof MedicationFormValues) =>
    errors[key]
      ? { 'aria-invalid': true as const, 'aria-describedby': `${key}-error` }
      : {}

  return (
    <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
      <div>
        <label className={labelClass}>
          Medication
          <input
            type="text"
            name="name"
            placeholder="e.g. Apoquel"
            maxLength={MED_NAME_MAX}
            value={values.name}
            onChange={(e) => set('name', e.target.value)}
            className={inputClass}
            {...err('name')}
          />
        </label>
        <FieldError id="name-error" message={errors.name} />
      </div>

      <div>
        <label className={labelClass}>
          Dose <span className="font-normal text-slate-500">(optional)</span>
          <input
            type="text"
            name="dose"
            placeholder="e.g. 1 tablet, 5 mg, 0.5 ml"
            maxLength={DOSE_MAX}
            value={values.dose}
            onChange={(e) => set('dose', e.target.value)}
            className={inputClass}
            {...err('dose')}
          />
        </label>
        <FieldError id="dose-error" message={errors.dose} />
      </div>

      <div>
        <label className={labelClass}>
          How often
          <select
            name="howOften"
            value={values.howOften}
            onChange={(e) =>
              setValues((v) => changeHowOften(v, e.target.value as HowOften))
            }
            className={inputClass}
          >
            {HOW_OFTEN.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        {values.howOften === 'weekly' && (
          <p className="mt-1 text-sm text-slate-500">
            Repeats on the same day of the week as the start date.
          </p>
        )}
      </div>

      {values.howOften === 'every_n_days' && (
        <div>
          <label className={labelClass}>
            Every how many days
            <input
              type="number"
              name="intervalDays"
              inputMode="numeric"
              min={2}
              max={INTERVAL_MAX}
              value={values.intervalDays}
              onChange={(e) => set('intervalDays', e.target.value)}
              className={inputClass}
              {...err('intervalDays')}
            />
          </label>
          <FieldError id="intervalDays-error" message={errors.intervalDays} />
        </div>
      )}

      {values.times.length > 0 && (
        <div>
          <div className="grid grid-cols-2 gap-3">
            {values.times.map((time, i) => (
              <label key={i} className={labelClass}>
                {TIME_LABELS[values.howOften][i] ?? 'Time'}
                <input
                  type="time"
                  value={time}
                  onChange={(e) =>
                    set(
                      'times',
                      values.times.map((t, j) =>
                        j === i ? e.target.value : t,
                      ),
                    )
                  }
                  className={inputClass}
                  {...err('times')}
                />
              </label>
            ))}
          </div>
          <FieldError id="times-error" message={errors.times} />
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelClass}>
            Starts
            <input
              type="date"
              name="startDate"
              value={values.startDate}
              onChange={(e) => set('startDate', e.target.value)}
              className={inputClass}
              {...err('startDate')}
            />
          </label>
          <FieldError id="startDate-error" message={errors.startDate} />
        </div>
        <div>
          <label className={labelClass}>
            Ends <span className="font-normal text-slate-500">(optional)</span>
            <input
              type="date"
              name="endDate"
              value={values.endDate}
              min={values.startDate || undefined}
              onChange={(e) => set('endDate', e.target.value)}
              className={inputClass}
              {...err('endDate')}
            />
          </label>
          <FieldError id="endDate-error" message={errors.endDate} />
        </div>
      </div>

      <div>
        <label className={labelClass}>
          Notes <span className="font-normal text-slate-500">(optional)</span>
          <textarea
            name="notes"
            rows={2}
            maxLength={NOTES_MAX}
            placeholder="e.g. Give with food"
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
        {med ? 'Save changes' : 'Add medication'}
      </button>

      {med && (
        <>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void run(
                () => updateMedication(med.id, { active: !med.active }),
                'Could not update the medication.',
              )
            }
            className="min-h-12 w-full rounded-lg border border-slate-300 px-4 font-medium text-slate-700 disabled:opacity-60"
          >
            {med.active ? 'Stop this medication' : 'Restart this medication'}
          </button>

          {confirmingDelete ? (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3">
              <p className="text-sm text-red-900">
                Delete {med.name} and its dose history? To keep the history,
                stop it instead.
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
                      () => deleteMedication(med.id),
                      'Could not delete the medication.',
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
          )}
        </>
      )}
    </form>
  )
}

/** /pets/:petId/medications/new and /pets/:petId/medications/:medicationId/edit */
export default function MedicationFormPage() {
  const { petId = '', medicationId } = useParams()
  const med = useLoad(`med:${medicationId ?? 'new'}`, () =>
    medicationId ? getMedication(medicationId) : Promise.resolve(null),
  )

  return (
    <section>
      <Link to={`/pets/${petId}`} className="text-sm font-medium text-teal-700">
        ← Back
      </Link>
      <h1 className="mt-3 text-2xl font-semibold">
        {medicationId ? 'Edit medication' : 'Add medication'}
      </h1>
      {med.status === 'loading' && (
        <p role="status" className="mt-3 text-slate-500">
          Loading…
        </p>
      )}
      {med.status === 'error' && (
        <div className="mt-3">
          <LoadError message={med.error} onRetry={med.reload} />
        </div>
      )}
      {med.status === 'ready' && medicationId && !med.data && (
        <p className="mt-3 text-slate-600">
          This medication doesn’t exist or has been removed.
        </p>
      )}
      {med.status === 'ready' && (!medicationId || med.data) && (
        <MedicationForm petId={petId} med={med.data} />
      )}
    </section>
  )
}
