/**
 * Step 2 of "Something's wrong?": what the owner tells us when none of the
 * emergency red flags applied. Plain data and functions, unit-tested.
 *
 * A few answers here describe a red flag in other words (e.g. blood in the
 * vomit). Those still route to the emergency screen: see impliedRedFlags().
 */

import {
  activeFollowUps,
  describeFollowUps,
  followUpRedFlags,
  type FollowUpAnswers,
} from './followUps.ts'
import { mightBe, type RedFlagId } from './redFlags.ts'

export const EATING = [
  { value: 'normal', label: 'Normal' },
  { value: 'less', label: 'Less' },
  { value: 'none', label: 'Not eating' },
] as const

export const DRINKING = [
  { value: 'normal', label: 'Normal' },
  { value: 'more', label: 'More' },
  { value: 'less', label: 'Less or none' },
] as const

export const ENERGY = [
  { value: 'normal', label: 'Normal' },
  { value: 'lower', label: 'Lower' },
  { value: 'very_low', label: 'Very low' },
] as const

export const SINCE = [
  { value: 'under_1h', label: 'Under 1 hour' },
  { value: 'today', label: 'Today' },
  { value: '1_3_days', label: '1–3 days' },
  { value: 'longer', label: 'Longer' },
] as const

export const TREND = [
  { value: 'better', label: 'Better' },
  { value: 'same', label: 'Same' },
  { value: 'worse', label: 'Worse' },
] as const

type Symptom = {
  id: string
  label: string
  /** Set when choosing this is really a red flag. */
  redFlag?: RedFlagId
}

/** Symptom chips by group, following docs/SYMPTOM_CHECKER.md (symptom form). */
export const SYMPTOM_GROUPS = [
  {
    id: 'vomiting',
    label: 'Vomiting',
    symptoms: [
      { id: 'vomited_once', label: 'Vomited once' },
      { id: 'vomited_repeatedly', label: 'Vomited more than once' },
      {
        id: 'vomit_blood',
        label: 'Blood in the vomit',
        redFlag: 'bloody_vomit_diarrhea',
      },
    ],
  },
  {
    id: 'stool',
    label: 'Poop',
    symptoms: [
      { id: 'diarrhea', label: 'Diarrhea' },
      { id: 'constipated', label: 'Straining to poop' },
      {
        id: 'stool_blood',
        label: 'Blood in the poop',
        redFlag: 'bloody_vomit_diarrhea',
      },
    ],
  },
  {
    id: 'urination',
    label: 'Peeing',
    symptoms: [
      { id: 'peeing_more', label: 'Peeing more or having accidents' },
      {
        id: 'pee_straining',
        label: 'Straining to pee, little comes out',
        redFlag: 'urinary_blockage',
      },
      { id: 'pee_blood', label: 'Blood in the pee' },
    ],
  },
  {
    id: 'breathing',
    label: 'Breathing',
    symptoms: [
      { id: 'coughing', label: 'Coughing' },
      { id: 'sneezing', label: 'Sneezing or runny nose' },
      {
        id: 'breathing_hard',
        label: 'Breathing fast or with effort',
        redFlag: 'breathing',
      },
    ],
  },
  {
    id: 'movement',
    label: 'Moving',
    symptoms: [
      { id: 'limping', label: 'Limping' },
      { id: 'stiff', label: 'Stiff or slow to get up' },
      { id: 'wobbly', label: 'Wobbly or unsteady' },
    ],
  },
  {
    id: 'skin',
    label: 'Skin and coat',
    symptoms: [
      { id: 'itching', label: 'Itching or licking a lot' },
      { id: 'lump', label: 'New lump or bump' },
      { id: 'wound', label: 'Wound or swelling' },
      { id: 'hair_loss', label: 'Losing hair' },
    ],
  },
  {
    id: 'eyes_ears',
    label: 'Eyes and ears',
    symptoms: [
      { id: 'eye_red', label: 'Red, cloudy or squinting eye' },
      { id: 'eye_discharge', label: 'Eye discharge' },
      { id: 'ear_scratching', label: 'Scratching ears or shaking head' },
    ],
  },
  {
    id: 'behavior',
    label: 'Behavior',
    symptoms: [
      { id: 'hiding', label: 'Hiding' },
      { id: 'restless', label: 'Restless, can’t settle' },
      { id: 'grumpy', label: 'Unusually grumpy or snappy' },
      { id: 'whining', label: 'Crying or whining' },
    ],
  },
] as const satisfies readonly {
  id: string
  label: string
  symptoms: readonly Symptom[]
}[]

export type SymptomId =
  (typeof SYMPTOM_GROUPS)[number]['symptoms'][number]['id']

const ALL_SYMPTOMS: readonly Symptom[] = SYMPTOM_GROUPS.flatMap(
  (g) => g.symptoms as readonly Symptom[],
)

type Value<T extends readonly { value: string }[]> = T[number]['value']

export const DETAILS_MAX = 1000

export type SymptomAnswers = {
  eating: Value<typeof EATING>
  drinking: Value<typeof DRINKING>
  energy: Value<typeof ENERGY>
  symptoms: SymptomId[]
  since: Value<typeof SINCE> | null
  trend: Value<typeof TREND> | null
  details: string
  /** Answers to the follow-up questions (followUps.ts), all optional. */
  followUps: FollowUpAnswers
}

export function emptyAnswers(): SymptomAnswers {
  return {
    eating: 'normal',
    drinking: 'normal',
    energy: 'normal',
    symptoms: [],
    since: null,
    trend: null,
    details: '',
    followUps: {},
  }
}

export type AnswerErrors = {
  describe?: string
  since?: string
  details?: string
}

/** True when the owner has said what's wrong in some way. */
export function describesSomething(answers: SymptomAnswers): boolean {
  return (
    answers.symptoms.length > 0 ||
    answers.eating !== 'normal' ||
    answers.drinking !== 'normal' ||
    answers.energy !== 'normal' ||
    answers.details.trim() !== ''
  )
}

export function validateAnswers(answers: SymptomAnswers): AnswerErrors {
  const errors: AnswerErrors = {}
  if (!describesSomething(answers))
    errors.describe =
      'Choose at least one thing that’s different, or describe it.'
  if (!answers.since) errors.since = 'Choose when it started.'
  if (answers.details.trim().length > DETAILS_MAX)
    errors.details = `Keep it under ${DETAILS_MAX} characters.`
  return errors
}

/**
 * Red flags that the step-2 answers amount to, e.g. "blood in the vomit" or
 * a follow-up answer like "can't stand". Any match goes to the emergency
 * screen, as if the flag had been ticked.
 *
 * `species` matters for one rule: a cat straining in the litter box may be
 * blocked rather than constipated, so unless the owner says pee is coming
 * out normally it counts as the urinary-blockage flag. A missing species
 * can't rule out a cat.
 */
export function impliedRedFlags(
  answers: SymptomAnswers,
  species?: string | null,
): RedFlagId[] {
  const flags = new Set<RedFlagId>()
  for (const id of answers.symptoms) {
    const flag = ALL_SYMPTOMS.find((s) => s.id === id)?.redFlag
    if (flag) flags.add(flag)
  }
  for (const flag of followUpRedFlags(answers)) flags.add(flag)
  if (
    answers.symptoms.includes('constipated') &&
    mightBe(species, 'cat') &&
    activeFollowUps(answers).pee_amount !== 'yes'
  )
    flags.add('urinary_blockage')
  return [...flags]
}

function labelOf<T extends readonly { value: string; label: string }[]>(
  options: T,
  value: string | null,
): string {
  return options.find((o) => o.value === value)?.label ?? ''
}

const STARTED: Record<Value<typeof SINCE>, string> = {
  under_1h: 'Started under an hour ago',
  today: 'Started today',
  '1_3_days': 'Started 1–3 days ago',
  longer: 'Started more than 3 days ago',
}

/**
 * The answers as short lines an owner can read out to the vet, e.g.
 * "Eating: less", "Vomited more than once", "Started 1–3 days ago".
 */
export function describeAnswers(answers: SymptomAnswers): string[] {
  const lines: string[] = []
  if (answers.eating !== 'normal')
    lines.push(`Eating: ${labelOf(EATING, answers.eating).toLowerCase()}`)
  if (answers.drinking !== 'normal')
    lines.push(`Drinking: ${labelOf(DRINKING, answers.drinking).toLowerCase()}`)
  if (answers.energy !== 'normal')
    lines.push(`Energy: ${labelOf(ENERGY, answers.energy).toLowerCase()}`)
  for (const id of answers.symptoms) {
    const symptom = ALL_SYMPTOMS.find((s) => s.id === id)
    if (symptom) lines.push(symptom.label)
  }
  lines.push(...describeFollowUps(answers))
  if (answers.since) lines.push(STARTED[answers.since])
  if (answers.trend)
    lines.push(`Since then: ${labelOf(TREND, answers.trend).toLowerCase()}`)
  const details = answers.details.trim()
  if (details) lines.push(`Owner’s words: “${details}”`)
  return lines
}
