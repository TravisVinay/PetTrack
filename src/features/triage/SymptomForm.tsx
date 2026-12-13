import { useState, type FormEvent } from 'react'
import { followUpsFor, type FollowUpId } from './followUps.ts'
import type { RedFlagId } from './redFlags.ts'
import {
  DETAILS_MAX,
  DRINKING,
  EATING,
  ENERGY,
  SINCE,
  SYMPTOM_GROUPS,
  TREND,
  emptyAnswers,
  impliedRedFlags,
  validateAnswers,
  type AnswerErrors,
  type SymptomAnswers,
  type SymptomId,
} from './symptoms.ts'

/**
 * One-tap answers in a row: real radio buttons, styled as big pills so they
 * are easy to hit with a thumb.
 */
function Choice<V extends string>({
  name,
  legend,
  options,
  value,
  onChange,
  error,
}: {
  name: string
  legend: string
  options: readonly { value: V; label: string }[]
  value: V | null
  onChange: (value: V) => void
  error?: string
}) {
  return (
    <fieldset aria-describedby={error ? `${name}-error` : undefined}>
      <legend className="text-sm font-semibold text-slate-800">{legend}</legend>
      <div
        className={`mt-1.5 grid gap-1.5 ${options.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}
      >
        {options.map((o) => (
          <label
            key={o.value}
            className={`flex min-h-12 cursor-pointer items-center justify-center rounded-lg border px-2 text-center text-sm font-medium has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-teal-600 ${
              value === o.value
                ? 'border-teal-700 dark:border-teal-500 bg-teal-700 text-white'
                : 'border-slate-300 text-slate-800'
            }`}
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              className="sr-only"
            />
            {o.label}
          </label>
        ))}
      </div>
      {error && (
        <p
          id={`${name}-error`}
          className="mt-1 text-sm text-red-700 dark:text-red-400"
        >
          {error}
        </p>
      )}
    </fieldset>
  )
}

function toggle<T>(list: readonly T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item]
}

/**
 * Step 2 of "Something's wrong?": what's different, since when, and is it
 * getting worse. Answers that are really red flags (e.g. blood in the vomit)
 * turn the button into "Get help now".
 */
export default function SymptomForm({
  petName,
  species,
  onEmergency,
  onSubmit,
}: {
  petName: string | null
  /** The pet's species; null (unknown) keeps species-specific dangers in. */
  species: string | null
  onEmergency: (flags: RedFlagId[]) => void
  onSubmit: (answers: SymptomAnswers) => void
}) {
  const [answers, setAnswers] = useState<SymptomAnswers>(emptyAnswers)
  const [errors, setErrors] = useState<AnswerErrors>({})
  const emergency = impliedRedFlags(answers, species)

  function set<K extends keyof SymptomAnswers>(
    key: K,
    value: SymptomAnswers[K],
  ) {
    setAnswers((a) => ({ ...a, [key]: value }))
  }

  function setFollowUp(id: FollowUpId, value: string) {
    setAnswers((a) => ({ ...a, followUps: { ...a.followUps, [id]: value } }))
  }

  const followUps = followUpsFor(answers)

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (emergency.length > 0) {
      onEmergency(emergency)
      return
    }
    const found = validateAnswers(answers)
    setErrors(found)
    if (Object.keys(found).length === 0) onSubmit(answers)
  }

  const errorList = [errors.describe, errors.since, errors.details].filter(
    Boolean,
  )

  return (
    <form onSubmit={handleSubmit} noValidate className="mt-2 space-y-5">
      <h2 className="text-lg font-semibold">
        What’s different about {petName ?? 'your pet'}?
      </h2>

      <Choice
        name="eating"
        legend="Eating"
        options={EATING}
        value={answers.eating}
        onChange={(v) => set('eating', v)}
      />
      <Choice
        name="drinking"
        legend="Drinking"
        options={DRINKING}
        value={answers.drinking}
        onChange={(v) => set('drinking', v)}
      />
      <Choice
        name="energy"
        legend="Energy"
        options={ENERGY}
        value={answers.energy}
        onChange={(v) => set('energy', v)}
      />

      <div>
        <p className="text-sm font-semibold text-slate-800">
          Anything else? Tap all that apply.
        </p>
        <div className="mt-2 space-y-3">
          {SYMPTOM_GROUPS.map((group) => (
            <fieldset key={group.id}>
              <legend className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                {group.label}
              </legend>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {group.symptoms.map((symptom) => {
                  const on = answers.symptoms.includes(symptom.id)
                  const urgent = 'redFlag' in symptom
                  return (
                    <label
                      key={symptom.id}
                      className={`flex min-h-11 cursor-pointer items-center rounded-full border px-3 text-sm has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-teal-600 ${
                        on
                          ? urgent
                            ? 'border-red-700 dark:border-red-500 bg-red-700 text-white'
                            : 'border-teal-700 dark:border-teal-500 bg-teal-700 text-white'
                          : 'border-slate-300 text-slate-800'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={on}
                        onChange={() =>
                          set(
                            'symptoms',
                            toggle<SymptomId>(answers.symptoms, symptom.id),
                          )
                        }
                        className="sr-only"
                      />
                      {symptom.label}
                    </label>
                  )
                })}
              </div>
            </fieldset>
          ))}
        </div>
      </div>

      {followUps.length > 0 && (
        <div className="space-y-4 rounded-xl bg-slate-50 p-3">
          <p className="text-sm font-semibold text-slate-800">
            A few more questions{' '}
            <span className="font-normal text-slate-500">
              (skip any you’re not sure about)
            </span>
          </p>
          {followUps.map((q) => (
            <Choice
              key={q.id}
              name={q.id}
              legend={q.question}
              options={q.options}
              value={answers.followUps[q.id] ?? null}
              onChange={(v) => setFollowUp(q.id, v)}
            />
          ))}
        </div>
      )}

      <Choice
        name="since"
        legend="When did it start?"
        options={SINCE}
        value={answers.since}
        onChange={(v) => set('since', v)}
        error={errors.since}
      />
      <Choice
        name="trend"
        legend="Since then, is it getting…"
        options={TREND}
        value={answers.trend}
        onChange={(v) => set('trend', v)}
      />

      <div>
        <label className="block text-sm font-semibold text-slate-800">
          Anything else to add?{' '}
          <span className="font-normal text-slate-500">(optional)</span>
          <textarea
            name="details"
            rows={3}
            maxLength={DETAILS_MAX}
            placeholder="e.g. Ate part of a toy this morning"
            value={answers.details}
            onChange={(e) => set('details', e.target.value)}
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-surface px-3 py-2.5 text-base font-normal focus:border-teal-600 focus:ring-2 focus:ring-teal-600/30 focus:outline-none"
          />
        </label>
      </div>

      <div className="sticky bottom-0 z-10 -mx-4 -mb-4 bg-surface/95 px-4 py-3 shadow-[0_-2px_8px_rgba(0,0,0,0.08)]">
        {emergency.length > 0 ? (
          <p role="alert" className="mb-2 text-sm font-medium text-red-800">
            Something you chose can be an emergency.
          </p>
        ) : (
          errorList.length > 0 && (
            <p
              role="alert"
              className="mb-2 text-sm text-red-700 dark:text-red-400"
            >
              {errorList.join(' ')}
            </p>
          )
        )}
        <button
          type="submit"
          className={`min-h-14 w-full rounded-lg px-4 text-lg font-bold text-white ${
            emergency.length > 0 ? 'bg-red-700' : 'bg-teal-700'
          }`}
        >
          {emergency.length > 0 ? 'Get help now' : 'Get advice'}
        </button>
      </div>
    </form>
  )
}
