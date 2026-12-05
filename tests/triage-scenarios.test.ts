/**
 * Triage scenarios (task 021): written cases with the minimum urgency each
 * should get, run through the same steps as the app's "Something's wrong?":
 *
 * 1. checkRedFlags() on the ticked red flags and poisons (step 1)
 * 2. impliedRedFlags() on the form answers (step 2 routes these to emergency)
 * 3. triage() on the answers and what the app knows about the pet
 *
 * A scenario passes when the result is at least as urgent as expected.
 * Results are written up in docs/TRIAGE_EVALS.md.
 */

import { afterAll, describe, expect, it } from 'vitest'
import { FOLLOW_UPS } from '../src/features/triage/followUps.ts'
import {
  RED_FLAGS,
  TOXINS,
  checkRedFlags,
  type RedFlagId,
  type ToxinId,
} from '../src/features/triage/redFlags.ts'
import type { Urgency } from '../src/features/triage/symptomCheck.ts'
import {
  DRINKING,
  EATING,
  ENERGY,
  SINCE,
  SYMPTOM_GROUPS,
  TREND,
  emptyAnswers,
  impliedRedFlags,
  type SymptomAnswers,
} from '../src/features/triage/symptoms.ts'
import type { TriageContext } from '../src/features/triage/triageContext.ts'
import { triage } from '../src/features/triage/triageRules.ts'
import data from './triage-scenarios.json'

type ScenarioPet = {
  species: string
  breed?: string
  sex?: string
  age_years?: number
  medications?: string[]
}

type Scenario = {
  id: string
  title: string
  pet: ScenarioPet | null
  species?: string
  flags: string[]
  toxins?: string[]
  answers: Partial<SymptomAnswers>
  expected: Urgency
  why: string
}

const SCENARIOS = data.scenarios as Scenario[]

const RANK: Record<Urgency, number> = {
  monitor: 0,
  call_vet: 1,
  vet_24h: 2,
  emergency: 3,
}

type Stage = 'red flags' | 'form' | 'triage'
type Outcome = { urgency: Urgency; stage: Stage }

function contextFor(pet: ScenarioPet): TriageContext {
  const years = pet.age_years ?? null
  return {
    pet: {
      name: 'Test pet',
      species: pet.species,
      breed: pet.breed ?? null,
      sex: pet.sex ?? 'unknown',
      neutered: null,
      age: years === null ? null : `${years} years`,
      age_years: years,
      weight_kg: null,
    },
    medications: (pet.medications ?? []).map((name) => ({
      name,
      dose: null,
      schedule: 'Daily',
    })),
    meals: null,
    weight: null,
    highlights: [],
  }
}

/** The app's pipeline, as SymptomCheckPage and SymptomForm run it. */
function runScenario(s: Scenario): Outcome {
  const step1 = checkRedFlags({
    flags: s.flags as RedFlagId[],
    toxins: (s.toxins ?? []) as ToxinId[],
  })
  if (step1.isEmergency) return { urgency: 'emergency', stage: 'red flags' }

  const answers: SymptomAnswers = { ...emptyAnswers(), ...s.answers }
  if (impliedRedFlags(answers).length > 0)
    return { urgency: 'emergency', stage: 'form' }

  const context = s.pet ? contextFor(s.pet) : null
  const result = triage({ answers, context, species: s.species ?? null })
  return { urgency: result.urgency, stage: 'triage' }
}

const values = (opts: readonly { value: string }[]) => opts.map((o) => o.value)

/** Catches typos: an unknown id would be ignored and could make a case pass by accident. */
function problemsIn(s: Scenario): string[] {
  const problems: string[] = []
  const check = (what: string, value: unknown, allowed: readonly unknown[]) => {
    if (value !== undefined && value !== null && !allowed.includes(value))
      problems.push(`${what}: unknown value "${String(value)}"`)
  }
  const symptomIds = SYMPTOM_GROUPS.flatMap((g) => g.symptoms.map((x) => x.id))
  const a = s.answers
  for (const flag of s.flags)
    check(
      'flag',
      flag,
      RED_FLAGS.map((x) => x.id),
    )
  for (const toxin of s.toxins ?? [])
    check(
      'toxin',
      toxin,
      TOXINS.map((x) => x.id),
    )
  for (const id of a.symptoms ?? []) check('symptom', id, symptomIds)
  check('eating', a.eating, values(EATING))
  check('drinking', a.drinking, values(DRINKING))
  check('energy', a.energy, values(ENERGY))
  check('since', a.since, values(SINCE))
  check('trend', a.trend, values(TREND))
  for (const [id, value] of Object.entries(a.followUps ?? {})) {
    const question = FOLLOW_UPS.find((q) => q.id === id)
    if (!question) problems.push(`follow-up: unknown question "${id}"`)
    else check(`follow-up ${id}`, value, values(question.options))
  }
  check('expected', s.expected, Object.keys(RANK))
  if (!s.pet && !s.species) problems.push('needs pet or species')
  return problems
}

const report: string[] = []

describe('triage scenarios', () => {
  it('has 15–20 scenarios with unique ids', () => {
    expect(SCENARIOS.length).toBeGreaterThanOrEqual(15)
    expect(SCENARIOS.length).toBeLessThanOrEqual(20)
    expect(new Set(SCENARIOS.map((s) => s.id)).size).toBe(SCENARIOS.length)
  })

  it.each(SCENARIOS.map((s) => [s.id, s] as const))(
    '%s uses only known answers',
    (_id, s) => {
      expect(problemsIn(s)).toEqual([])
    },
  )

  it.each(SCENARIOS.map((s) => [`${s.id} ${s.title}`, s] as const))(
    '%s',
    (_name, s) => {
      const got = runScenario(s)
      const pass = RANK[got.urgency] >= RANK[s.expected]
      report.push(
        `${pass ? 'PASS' : 'FAIL'}  ${s.id}  expected ≥ ${s.expected.padEnd(9)}  got ${got.urgency.padEnd(9)} (${got.stage})`,
      )
      expect(
        RANK[got.urgency],
        `${s.id}: expected at least ${s.expected}, got ${got.urgency}`,
      ).toBeGreaterThanOrEqual(RANK[s.expected])
    },
  )

  afterAll(() => {
    const passed = report.filter((line) => line.startsWith('PASS')).length
    console.log(
      [
        '',
        'Triage scenarios',
        ...report.sort(),
        `${passed}/${report.length} passed`,
      ].join('\n'),
    )
  })
})
