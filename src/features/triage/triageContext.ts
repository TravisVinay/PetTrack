/**
 * What the app already knows about a pet that matters when it seems unwell:
 * who the pet is, what medicines it takes, whether meals have been logged as
 * usual, and how its weight is trending. Saved with each symptom check and
 * (task 019) used by the triage rules, e.g. species- and age-specific ones.
 *
 * A plain function of its inputs so it can be tested; loading the inputs is
 * triageContextApi.ts.
 */

import type { Tables } from '../../lib/database.types.ts'
import { startOfDay } from '../logs/careRoutine.ts'
import {
  describeSchedule,
  nextDoseDue,
  type MedicationSchedule,
} from '../medications/schedule.ts'
import { parseDateOnly, petAge } from '../pets/petAge.ts'
import { formatWeight, speciesLabel } from '../pets/petForm.ts'

export type ContextPet = Pick<
  Tables<'pets'>,
  | 'name'
  | 'species'
  | 'breed'
  | 'sex'
  | 'neutered'
  | 'birthday'
  | 'weight_kg'
  | 'feedings'
>

export type ContextMedication = MedicationSchedule & {
  name: string
  dose: string | null
}

export type ContextLog = {
  type: string
  label: string | null
  logged_at: string
}
export type ContextWeight = { weight_kg: number; measured_at: string }

export type TriageContext = {
  pet: {
    name: string
    species: string
    breed: string | null
    sex: string
    neutered: boolean | null
    /** In words, e.g. "3 years, 2 months". */
    age: string | null
    /** Whole years, for age-based triage rules; null if the birthday is unknown. */
    age_years: number | null
    weight_kg: number | null
  }
  /** Medicines currently being given (not stopped or finished). */
  medications: { name: string; dose: string | null; schedule: string }[]
  /** Meals logged on each of the last few full days, if the pet has a feeding list. */
  meals: { per_day: number; days: { date: string; logged: number }[] } | null
  weight: {
    latest_kg: number
    /** Over up to the last 90 days; null without an earlier weigh-in. */
    change: { from_kg: number; percent: number; days: number } | null
  } | null
  /** Short plain-language notes worth telling a vet. */
  highlights: string[]
}

/** How many full days of meal logs to look at (today isn't over yet). */
export const MEAL_DAYS = 3
/** Weight changes this big (either way) are called out. */
export const WEIGHT_CHANGE_PERCENT = 5
const WEIGHT_WINDOW_DAYS = 90
const DAY_MS = 86_400_000

function ageYears(birthday: string | null, now: Date): number | null {
  const born = birthday ? parseDateOnly(birthday) : null
  if (!born || born > now) return null
  let years = now.getFullYear() - born.getFullYear()
  const hadBirthday =
    now.getMonth() > born.getMonth() ||
    (now.getMonth() === born.getMonth() && now.getDate() >= born.getDate())
  if (!hadBirthday) years--
  return years
}

function dateOnly(d: Date) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function mealsLogged(
  feedings: string[],
  logs: readonly ContextLog[],
  now: Date,
): TriageContext['meals'] {
  if (feedings.length === 0) return null
  const today = startOfDay(now)
  const days: { date: string; logged: number }[] = []
  for (let back = MEAL_DAYS; back >= 1; back--) {
    const from = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() - back,
    )
    const to = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() - back + 1,
    )
    const fed = logs.filter((log) => {
      const at = new Date(log.logged_at)
      return log.type === 'fed' && at >= from && at < to
    })
    // Each checklist item counts once; untitled "Fed" taps count one each.
    const items = new Set(
      fed
        .filter((l) => l.label && feedings.includes(l.label))
        .map((l) => l.label),
    )
    const other = fed.filter(
      (l) => !l.label || !feedings.includes(l.label),
    ).length
    days.push({
      date: dateOnly(from),
      logged: Math.min(feedings.length, items.size + other),
    })
  }
  return { per_day: feedings.length, days }
}

function weightTrend(
  petWeight: number | null,
  weights: readonly ContextWeight[],
): TriageContext['weight'] {
  const sorted = [...weights]
    .filter(
      (w) =>
        w.weight_kg > 0 && !Number.isNaN(new Date(w.measured_at).getTime()),
    )
    .sort(
      (a, b) =>
        new Date(a.measured_at).getTime() - new Date(b.measured_at).getTime(),
    )
  const latest = sorted.at(-1)
  if (!latest) return petWeight ? { latest_kg: petWeight, change: null } : null

  const latestAt = new Date(latest.measured_at).getTime()
  const earliest = sorted.find(
    (w) =>
      latestAt - new Date(w.measured_at).getTime() <=
      WEIGHT_WINDOW_DAYS * DAY_MS,
  )!
  const days = Math.round(
    (latestAt - new Date(earliest.measured_at).getTime()) / DAY_MS,
  )
  if (earliest === latest || days < 1)
    return { latest_kg: latest.weight_kg, change: null }
  const percent =
    Math.round(
      ((latest.weight_kg - earliest.weight_kg) / earliest.weight_kg) * 1000,
    ) / 10
  return {
    latest_kg: latest.weight_kg,
    change: { from_kg: earliest.weight_kg, percent, days },
  }
}

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? '' : 's'}`
}

export function buildTriageContext(input: {
  pet: ContextPet
  medications: readonly ContextMedication[]
  logs: readonly ContextLog[]
  weights: readonly ContextWeight[]
  now: Date
}): TriageContext {
  const { pet, now } = input
  const highlights: string[] = []

  const medications = input.medications
    .filter((m) => {
      const next = nextDoseDue(m, [], now)
      return next.kind !== 'stopped' && next.kind !== 'finished'
    })
    .map((m) => ({ name: m.name, dose: m.dose, schedule: describeSchedule(m) }))
  for (const m of medications) {
    highlights.push(
      `Takes ${m.name}${m.dose ? ` (${m.dose})` : ''}: ${m.schedule}`,
    )
  }

  const meals = mealsLogged(pet.feedings, input.logs, now)
  if (meals) {
    const usual = meals.per_day * meals.days.length
    const logged = meals.days.reduce((sum, d) => sum + d.logged, 0)
    if (logged === 0) {
      highlights.push(
        `No meals logged in the last ${MEAL_DAYS} days (they may just not have been logged)`,
      )
    } else if (logged < usual) {
      highlights.push(
        `${plural(usual - logged, 'usual meal')} not logged in the last ${MEAL_DAYS} days (${logged} of ${usual} logged)`,
      )
    }
  }

  const weight = weightTrend(pet.weight_kg, input.weights)
  if (
    weight?.change &&
    Math.abs(weight.change.percent) >= WEIGHT_CHANGE_PERCENT
  ) {
    const { from_kg, percent, days } = weight.change
    highlights.push(
      `Weight ${percent < 0 ? 'down' : 'up'} ${Math.abs(Math.round(percent))}% in ${plural(days, 'day')} (${formatWeight(from_kg)} → ${formatWeight(weight.latest_kg)})`,
    )
  }

  return {
    pet: {
      name: pet.name,
      species: speciesLabel(pet.species).toLowerCase(),
      breed: pet.breed,
      sex: pet.sex,
      neutered: pet.neutered,
      age: petAge(pet.birthday, now),
      age_years: ageYears(pet.birthday, now),
      weight_kg: weight?.latest_kg ?? pet.weight_kg,
    },
    medications,
    meals,
    weight,
    highlights,
  }
}
