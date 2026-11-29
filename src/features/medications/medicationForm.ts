import type { Tables, TablesInsert } from '../../lib/database.types.ts'
import { parseDateOnly } from '../pets/petAge.ts'
import { parseTime } from './schedule.ts'

export type Medication = Tables<'medications'>

/** The fields the app saves (household_id comes from the pet in the database). */
export type MedicationFields = Pick<
  TablesInsert<'medications'>,
  | 'name'
  | 'dose'
  | 'frequency'
  | 'interval_days'
  | 'times_of_day'
  | 'start_date'
  | 'end_date'
  | 'notes'
>

export const MED_NAME_MAX = 80
export const DOSE_MAX = 80
export const NOTES_MAX = 500
export const INTERVAL_MAX = 90

/** How often, as the form offers it. "Twice a day" is daily with two times. */
export const HOW_OFTEN = [
  { value: 'once_daily', label: 'Once a day' },
  { value: 'twice_daily', label: 'Twice a day' },
  { value: 'every_n_days', label: 'Every few days' },
  { value: 'weekly', label: 'Once a week' },
  { value: 'as_needed', label: 'Only when needed' },
] as const

export type HowOften = (typeof HOW_OFTEN)[number]['value']

const DEFAULT_TIMES: Record<HowOften, string[]> = {
  once_daily: ['08:00'],
  twice_daily: ['08:00', '20:00'],
  every_n_days: ['08:00'],
  weekly: ['08:00'],
  as_needed: [],
}

export type MedicationFormValues = {
  name: string
  dose: string
  howOften: HowOften
  /** For "every few days". */
  intervalDays: string
  /** 'HH:MM', one per dose time (two for twice a day). */
  times: string[]
  startDate: string
  endDate: string
  notes: string
}

export type MedicationFormErrors = Partial<
  Record<keyof MedicationFormValues, string>
>

export function emptyMedicationForm(today: string): MedicationFormValues {
  return {
    name: '',
    dose: '',
    howOften: 'once_daily',
    intervalDays: '2',
    times: [...DEFAULT_TIMES.once_daily],
    startDate: today,
    endDate: '',
    notes: '',
  }
}

/** Switching "how often" keeps times the user set where it can. */
export function changeHowOften(
  values: MedicationFormValues,
  howOften: HowOften,
): MedicationFormValues {
  const wanted = DEFAULT_TIMES[howOften].length
  const times = DEFAULT_TIMES[howOften].map(
    (fallback, i) => values.times[i] || fallback,
  )
  return { ...values, howOften, times: times.slice(0, wanted) }
}

function hhmm(value: string): string {
  const m = parseTime(value)
  if (m === null) return value
  const h = String(Math.floor(m / 60)).padStart(2, '0')
  return `${h}:${String(m % 60).padStart(2, '0')}`
}

export function medicationToFormValues(med: Medication): MedicationFormValues {
  const times = med.times_of_day.map(hhmm)
  let howOften: HowOften
  switch (med.frequency) {
    case 'daily':
      howOften = times.length >= 2 ? 'twice_daily' : 'once_daily'
      break
    case 'every_n_days':
      howOften = 'every_n_days'
      break
    case 'weekly':
      howOften = 'weekly'
      break
    default:
      howOften = 'as_needed'
  }
  return {
    name: med.name,
    dose: med.dose ?? '',
    howOften,
    intervalDays: String(med.interval_days ?? 2),
    times: howOften === 'as_needed' ? [] : times.length ? times : ['08:00'],
    startDate: med.start_date,
    endDate: med.end_date ?? '',
    notes: med.notes ?? '',
  }
}

/** Mirrors the database checks so users get a friendly message first. */
export function validateMedicationForm(
  values: MedicationFormValues,
): MedicationFormErrors {
  const errors: MedicationFormErrors = {}
  const name = values.name.trim()
  if (!name) errors.name = 'Enter the medication’s name.'
  else if (name.length > MED_NAME_MAX)
    errors.name = `Keep it under ${MED_NAME_MAX} characters.`

  if (values.dose.trim().length > DOSE_MAX)
    errors.dose = `Keep it under ${DOSE_MAX} characters.`

  if (values.howOften === 'every_n_days') {
    const n = Number(values.intervalDays)
    if (!Number.isInteger(n) || n < 2 || n > INTERVAL_MAX)
      errors.intervalDays = `Enter a whole number of days from 2 to ${INTERVAL_MAX}.`
  }

  if (values.howOften !== 'as_needed') {
    if (values.times.some((t) => parseTime(t) === null))
      errors.times = 'Enter a time for each dose.'
    else if (new Set(values.times.map(hhmm)).size !== values.times.length)
      errors.times = 'Use a different time for each dose.'
  }

  const start = parseDateOnly(values.startDate)
  if (!start) errors.startDate = 'Choose the date it starts.'
  if (values.endDate) {
    const end = parseDateOnly(values.endDate)
    if (!end) errors.endDate = 'Choose a valid date, or leave it empty.'
    else if (start && end < start)
      errors.endDate = 'The end date can’t be before the start date.'
  }

  if (values.notes.trim().length > NOTES_MAX)
    errors.notes = `Keep it under ${NOTES_MAX} characters.`

  return errors
}

/** Form values (already validated) to what the database stores. */
export function toMedicationFields(
  values: MedicationFormValues,
): MedicationFields {
  const frequency =
    values.howOften === 'once_daily' || values.howOften === 'twice_daily'
      ? 'daily'
      : values.howOften
  const times =
    frequency === 'as_needed'
      ? []
      : [...values.times.map(hhmm)].sort((a, b) => a.localeCompare(b))
  return {
    name: values.name.trim().replace(/\s+/g, ' '),
    dose: values.dose.trim() || null,
    frequency,
    interval_days:
      frequency === 'every_n_days' ? Number(values.intervalDays) : null,
    times_of_day: times,
    start_date: values.startDate,
    end_date: values.endDate || null,
    notes: values.notes.trim() || null,
  }
}
