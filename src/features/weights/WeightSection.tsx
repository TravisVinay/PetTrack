import { useState, type FormEvent } from 'react'
import FieldError from '../../components/FieldError.tsx'
import LoadError from '../../components/LoadError.tsx'
import { inputClass, labelClass } from '../../components/formStyles.ts'
import { errorMessage } from '../../lib/errorMessage.ts'
import { useFocusInvalid } from '../../lib/useFocusInvalid.ts'
import { useLoad } from '../../lib/useLoad.ts'
import { formatWeight } from '../pets/petForm.ts'
import WeightChart from './WeightChart.tsx'
import {
  RANGES,
  describeChange,
  emptyWeighIn,
  formatDay,
  inRange,
  toWeighIn,
  validateWeighIn,
  type RangeValue,
  type WeighInErrors,
  type WeighInValues,
} from './weights.ts'
import { addWeight, deleteWeight, listWeights } from './weightsApi.ts'

const LIST_SHORT = 5

/** A pet's weight: chart with a time range, add a weigh-in, and the list. */
export default function WeightSection({
  pet,
  onChanged,
}: {
  pet: { id: string; household_id: string; name: string }
  /** Called after a weigh-in is added or removed (the profile weight may change). */
  onChanged?: () => void
}) {
  const weights = useLoad(`weights:${pet.id}`, () => listWeights(pet.id))
  const [range, setRange] = useState<RangeValue>('3m')
  const [adding, setAdding] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const now = new Date()

  const all = weights.status === 'ready' ? weights.data : []
  const shown = inRange(all, range, now)
  const change = describeChange(shown, now)
  const newestFirst = [...all].reverse()
  const listed = showAll ? newestFirst : newestFirst.slice(0, LIST_SHORT)

  function changed() {
    if (weights.status !== 'loading') weights.reload()
    onChanged?.()
  }

  async function handleDelete(id: string, label: string) {
    if (!window.confirm(`Remove the weigh-in from ${label}?`)) return
    setError(null)
    try {
      await deleteWeight(id, pet.id)
      changed()
    } catch (e) {
      setError(errorMessage(e, 'Could not remove the weigh-in.'))
    }
  }

  return (
    <section aria-labelledby="weight-heading">
      <div className="flex items-center justify-between gap-3">
        <h2
          id="weight-heading"
          className="text-sm font-semibold text-slate-700"
        >
          Weight
        </h2>
        {!adding && (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="min-h-11 rounded-lg px-2 text-sm font-semibold text-teal-700 dark:text-teal-300"
          >
            Add weigh-in
          </button>
        )}
      </div>

      {adding && (
        <WeighInForm
          pet={pet}
          onDone={(saved) => {
            setAdding(false)
            if (saved) changed()
          }}
        />
      )}

      {weights.status === 'loading' && (
        <p role="status" className="mt-2 text-sm text-slate-500">
          Loading…
        </p>
      )}
      {weights.status === 'error' && (
        <div className="mt-2">
          <LoadError message={weights.error} onRetry={weights.reload} />
        </div>
      )}

      {weights.status === 'ready' && all.length === 0 && !adding && (
        <p className="mt-2 rounded-xl border border-dashed border-slate-300 p-3 text-sm text-slate-600">
          No weigh-ins yet. Add one after each vet visit or weigh-in at home to
          see {pet.name}’s weight over time.
        </p>
      )}

      {all.length > 0 && (
        <div className="mt-2 rounded-xl border border-slate-200 p-3">
          <div
            role="group"
            aria-label="Time range"
            className="flex flex-wrap gap-2"
          >
            {RANGES.map((r) => (
              <button
                key={r.value}
                type="button"
                aria-pressed={range === r.value}
                onClick={() => setRange(r.value)}
                className={`min-h-11 rounded-full border px-3 text-sm font-medium ${
                  range === r.value
                    ? 'border-teal-700 dark:border-teal-500 bg-teal-700 text-white'
                    : 'border-slate-300 text-slate-700'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          {change && (
            <p className="mt-3 text-sm font-medium text-slate-800">{change}</p>
          )}

          <div className="mt-2">
            {shown.length >= 2 ? (
              <WeightChart entries={shown} now={now} />
            ) : (
              <p className="py-4 text-center text-sm text-slate-600">
                {shown.length === 1
                  ? 'Only one weigh-in in this period. Add another to see a trend.'
                  : 'No weigh-ins in this period.'}
              </p>
            )}
          </div>

          <h3 className="mt-3 text-xs font-semibold tracking-wide text-slate-600 uppercase">
            Weigh-ins
          </h3>
          <ul className="mt-1 divide-y divide-slate-100">
            {listed.map((w) => {
              const day = formatDay(w.measured_at, now)
              return (
                <li
                  key={w.id}
                  className="flex min-h-11 items-center justify-between gap-3"
                >
                  <span className="text-sm">
                    <time dateTime={w.measured_at} className="text-slate-600">
                      {day}
                    </time>
                    <span className="ml-3 font-semibold tabular-nums">
                      {formatWeight(w.weight_kg)}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDelete(w.id, day)}
                    aria-label={`Remove weigh-in from ${day}`}
                    className="min-h-11 px-2 text-sm font-medium text-red-700 dark:text-red-400"
                  >
                    Remove
                  </button>
                </li>
              )
            })}
          </ul>
          {newestFirst.length > LIST_SHORT && (
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              className="mt-1 min-h-11 text-sm font-semibold text-teal-700 dark:text-teal-300"
            >
              {showAll ? 'Show fewer' : `Show all ${newestFirst.length}`}
            </button>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-400">
          {error}
        </p>
      )}
    </section>
  )
}

function WeighInForm({
  pet,
  onDone,
}: {
  pet: { id: string; household_id: string }
  onDone: (saved: boolean) => void
}) {
  const [values, setValues] = useState<WeighInValues>(() =>
    emptyWeighIn(new Date()),
  )
  const [errors, setErrors] = useState<WeighInErrors>({})
  const [busy, setBusy] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [formRef, focusInvalid] = useFocusInvalid()

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const now = new Date()
    const found = validateWeighIn(values, now)
    setErrors(found)
    setSubmitError(null)
    if (Object.keys(found).length > 0) {
      focusInvalid()
      return
    }
    setBusy(true)
    try {
      await addWeight(pet, toWeighIn(values, now))
      onDone(true)
    } catch (e) {
      setSubmitError(errorMessage(e, 'Could not save the weigh-in.'))
      setBusy(false)
    }
  }

  const invalid = (key: keyof WeighInValues) =>
    errors[key]
      ? {
          'aria-invalid': true as const,
          'aria-describedby': `weigh-${key}-error`,
        }
      : {}

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      noValidate
      className="mt-2 space-y-3 rounded-xl border border-slate-200 p-3"
    >
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="weigh-lb" className={labelClass}>
            Weight (lb)
          </label>
          <input
            id="weigh-lb"
            inputMode="decimal"
            autoComplete="off"
            value={values.lb}
            onChange={(e) => setValues({ ...values, lb: e.target.value })}
            className={inputClass}
            {...invalid('lb')}
          />
          <FieldError id="weigh-lb-error" message={errors.lb} />
        </div>
        <div>
          <label htmlFor="weigh-date" className={labelClass}>
            Date
          </label>
          <input
            id="weigh-date"
            type="date"
            value={values.date}
            onChange={(e) => setValues({ ...values, date: e.target.value })}
            className={inputClass}
            {...invalid('date')}
          />
          <FieldError id="weigh-date-error" message={errors.date} />
        </div>
      </div>
      {submitError && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-400">
          {submitError}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={busy}
          className="min-h-11 flex-1 rounded-lg bg-teal-700 px-4 font-semibold text-white disabled:opacity-60"
        >
          {busy ? 'Saving…' : 'Save weigh-in'}
        </button>
        <button
          type="button"
          onClick={() => onDone(false)}
          className="min-h-11 rounded-lg border border-slate-300 px-4 font-medium text-slate-700"
        >
          Cancel
        </button>
      </div>
    </form>
  )
}
