/**
 * Follow-up questions for step 2 of "Something's wrong?", asked only for what
 * the owner chose (like a symptom-checker website). Plain data: the triage
 * rules in triageRules.ts read the answers.
 *
 * Every question is optional. A question left unanswered never makes the
 * result less urgent: the rules only relax for answers that reassure.
 */

import type { RedFlagId } from './redFlags.ts'
import type { SymptomAnswers, SymptomId } from './symptoms.ts'

type Option = { value: string; label: string; redFlag?: RedFlagId }

type FollowUpDef = {
  id: string
  question: string
  options: readonly Option[]
  /** Asked when any of these symptoms is chosen... */
  symptoms?: readonly SymptomId[]
  /** ...or when this other answer matches. */
  when?: (answers: SymptomAnswers) => boolean
}

export const FOLLOW_UPS = [
  {
    id: 'vomit_count',
    question: 'How many times has it vomited in the last 24 hours?',
    symptoms: ['vomited_once', 'vomited_repeatedly'],
    options: [
      { value: '1', label: 'Once' },
      { value: '2_3', label: '2–3 times' },
      { value: '4_plus', label: '4 or more' },
    ],
  },
  {
    id: 'keeps_water',
    question: 'Is it keeping water down?',
    symptoms: ['vomited_once', 'vomited_repeatedly'],
    options: [
      { value: 'yes', label: 'Yes' },
      { value: 'no', label: 'No' },
      { value: 'not_sure', label: 'Not sure' },
    ],
  },
  {
    id: 'diarrhea_watery',
    question: 'Is the diarrhea watery?',
    symptoms: ['diarrhea'],
    options: [
      { value: 'no', label: 'No, just soft' },
      { value: 'yes', label: 'Yes, watery' },
    ],
  },
  {
    id: 'last_meal',
    question: 'When did it last eat a normal meal?',
    when: (a) => a.eating !== 'normal',
    options: [
      { value: 'today', label: 'Today' },
      { value: 'yesterday', label: 'Yesterday' },
      { value: '2_plus_days', label: '2+ days ago' },
    ],
  },
  {
    id: 'can_stand',
    question: 'Can it get up and walk?',
    when: (a) => a.energy === 'very_low',
    options: [
      { value: 'yes', label: 'Yes' },
      { value: 'slowly', label: 'Only slowly' },
      { value: 'no', label: 'No, can’t stand', redFlag: 'collapse' },
    ],
  },
  {
    id: 'limp_weight',
    question: 'Is it putting weight on the leg?',
    symptoms: ['limping'],
    options: [
      { value: 'yes', label: 'Yes, mostly' },
      { value: 'some', label: 'A little' },
      { value: 'none', label: 'Not at all' },
    ],
  },
  {
    id: 'wound_deep',
    question: 'Is the wound deep, gaping, or bigger than a coin?',
    symptoms: ['wound'],
    options: [
      { value: 'no', label: 'No' },
      { value: 'yes', label: 'Yes' },
      { value: 'not_sure', label: 'Not sure' },
    ],
  },
  {
    id: 'eye_open',
    question: 'Can it keep the eye open?',
    symptoms: ['eye_red', 'eye_discharge'],
    options: [
      { value: 'yes', label: 'Yes' },
      { value: 'no', label: 'No, squinting or shut' },
    ],
  },
  {
    id: 'pee_amount',
    question: 'Is pee coming out each time it tries?',
    // Asked for straining to poop too: owners often can't tell which it is,
    // and in cats it may be a blocked bladder (see impliedRedFlags).
    symptoms: ['peeing_more', 'pee_blood', 'constipated'],
    options: [
      { value: 'yes', label: 'Yes, a normal amount' },
      { value: 'little', label: 'Only drops', redFlag: 'urinary_blockage' },
      { value: 'none', label: 'None', redFlag: 'urinary_blockage' },
    ],
  },
  {
    id: 'cough_bad',
    question:
      'Is the cough frequent (several times an hour) or keeping it awake?',
    symptoms: ['coughing'],
    options: [
      { value: 'no', label: 'No' },
      { value: 'yes', label: 'Yes' },
    ],
  },
  {
    id: 'lump_fast',
    question: 'Did the lump appear in the last few days, or is it painful?',
    symptoms: ['lump'],
    options: [
      { value: 'no', label: 'No' },
      { value: 'yes', label: 'Yes' },
      { value: 'not_sure', label: 'Not sure' },
    ],
  },
  {
    id: 'wobbly_sudden',
    question: 'Did the wobbliness start suddenly?',
    symptoms: ['wobbly'],
    options: [
      { value: 'no', label: 'No, it came on slowly' },
      { value: 'yes', label: 'Yes, suddenly' },
    ],
  },
] as const satisfies readonly FollowUpDef[]

export type FollowUp = (typeof FOLLOW_UPS)[number]
export type FollowUpId = FollowUp['id']
export type FollowUpAnswers = Partial<Record<FollowUpId, string>>

/** The follow-up questions that apply to these answers, in order. */
export function followUpsFor(answers: SymptomAnswers): FollowUp[] {
  return FOLLOW_UPS.filter((f) => {
    const def = f as FollowUpDef
    return (
      def.symptoms?.some((s) => answers.symptoms.includes(s)) ||
      (def.when?.(answers) ?? false)
    )
  })
}

/**
 * Answers to questions that no longer apply (e.g. the symptom was unticked)
 * are ignored, so they can't affect the result.
 */
export function activeFollowUps(answers: SymptomAnswers): FollowUpAnswers {
  const active: FollowUpAnswers = {}
  for (const f of followUpsFor(answers)) {
    const value = answers.followUps[f.id]
    if (value !== undefined) active[f.id] = value
  }
  return active
}

/** Red flags that follow-up answers amount to, e.g. "can't stand". */
export function followUpRedFlags(answers: SymptomAnswers): RedFlagId[] {
  const active = activeFollowUps(answers)
  const flags: RedFlagId[] = []
  for (const f of FOLLOW_UPS) {
    const option = (f.options as readonly Option[]).find(
      (o) => o.value === active[f.id],
    )
    if (option?.redFlag && !flags.includes(option.redFlag))
      flags.push(option.redFlag)
  }
  return flags
}

/** "How many times has it vomited…? 4 or more" as one line for the vet. */
export function describeFollowUps(answers: SymptomAnswers): string[] {
  const active = activeFollowUps(answers)
  return FOLLOW_UPS.flatMap((f) => {
    const option = (f.options as readonly Option[]).find(
      (o) => o.value === active[f.id],
    )
    return option ? [`${f.question} ${option.label}`] : []
  })
}
