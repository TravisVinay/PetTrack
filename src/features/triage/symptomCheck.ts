/**
 * A saved symptom check (a symptom_checks row), however it was decided.
 * Rows are built on the phone with their own id, so they can be saved later
 * when the connection is bad (see pendingChecks.ts).
 */

import type { Json } from '../../lib/database.types.ts'
import { readCache, writeCache } from '../../lib/localCache.ts'
import type { RedFlagId } from './redFlags.ts'
import type { SymptomAnswers } from './symptoms.ts'
import type { TriageContext } from './triageContext.ts'
import type { TriageResult } from './triageRules.ts'

export type Urgency = 'emergency' | 'vet_24h' | 'call_vet' | 'monitor'

export type SymptomCheckRow = {
  id: string
  pet_id: string
  household_id: string
  input: NonNullable<Json>
  red_flags: RedFlagId[]
  /** The guided triage's answer (task 019); null when it didn't run. */
  result: Json | null
  urgency: Urgency
  /** When the owner saw the result (the row may be saved later). */
  created_at: string
}

/** What the step-2 form saves as the check's input. */
export type SymptomInput = {
  flags: RedFlagId[]
  toxins: string[]
  answers: SymptomAnswers
  /** What the app knew about the pet; null if it couldn't be loaded. */
  context: TriageContext | null
}

/**
 * A check with no red flags ticked, answered by the guided triage rules
 * (triageRules.ts). Its urgency is exactly the rules' answer.
 */
export function triageCheck(params: {
  id: string
  petId: string
  householdId: string
  answers: SymptomAnswers
  context: TriageContext | null
  result: TriageResult
  now: Date
}): SymptomCheckRow {
  const input: SymptomInput = {
    flags: [],
    toxins: [],
    answers: params.answers,
    context: params.context,
  }
  return {
    id: params.id,
    pet_id: params.petId,
    household_id: params.householdId,
    input: input as unknown as NonNullable<Json>,
    red_flags: [],
    result: params.result as unknown as Json,
    urgency: params.result.urgency,
    created_at: params.now.toISOString(),
  }
}

const cacheKey = (id: string) => `symptom-check:${id}`

/** Keeps a check on this phone so its result page works offline and on reload. */
export function rememberCheck(row: SymptomCheckRow): void {
  writeCache(cacheKey(row.id), row)
}

export function rememberedCheck(id: string): SymptomCheckRow | null {
  return readCache<SymptomCheckRow>(cacheKey(id))
}
