import type { Tables } from '../../lib/database.types.ts'
import { supabase } from '../../lib/supabase.ts'
import { urgencyOf, type SavedCheck } from './checkHistory.ts'
import type { SendOutcome } from './pendingChecks.ts'
import type { RedFlagId } from './redFlags.ts'
import type { SymptomCheckRow } from './symptomCheck.ts'

const COLUMNS =
  'id, pet_id, household_id, input, red_flags, result, urgency, created_at, created_by'

function toSaved(
  row: Pick<
    Tables<'symptom_checks'>,
    | 'id'
    | 'pet_id'
    | 'household_id'
    | 'input'
    | 'red_flags'
    | 'result'
    | 'urgency'
    | 'created_at'
    | 'created_by'
  >,
): SavedCheck {
  return {
    ...row,
    input: row.input ?? {},
    red_flags: row.red_flags as RedFlagId[],
    urgency: urgencyOf(row.urgency),
  }
}

/** A pet's saved symptom checks, newest first. */
export async function listSymptomChecks(
  petId: string,
  limit = 20,
): Promise<SavedCheck[]> {
  const { data, error } = await supabase
    .from('symptom_checks')
    .select(COLUMNS)
    .eq('pet_id', petId)
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return data.map(toSaved)
}

/** Null if it doesn't exist or isn't in the user's household. */
export async function getSymptomCheck(id: string): Promise<SavedCheck | null> {
  const { data, error } = await supabase
    .from('symptom_checks')
    .select(COLUMNS)
    .eq('id', id)
    .maybeSingle()
  if (error) throw error
  return data ? toSaved(data) : null
}

/**
 * Postgres errors that sending again won't fix: the pet was removed (foreign
 * key), the user isn't allowed (row-level security), or the row is invalid.
 */
const PERMANENT = new Set(['23503', '42501', '23514', '22P02', '23502'])

/**
 * A request on a dead connection can hang for minutes; give up on it and
 * retry later, so it doesn't hold up the checks queued behind it.
 */
export const SEND_TIMEOUT_MS = 15_000

/**
 * Saves a check. Sending one that's already saved counts as saved (same id),
 * so retries are safe.
 */
export async function sendCheck(check: SymptomCheckRow): Promise<SendOutcome> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), SEND_TIMEOUT_MS)
  try {
    const { error } = await supabase
      .from('symptom_checks')
      .insert(check)
      .abortSignal(controller.signal)
    if (!error || error.code === '23505') return 'saved'
    return PERMANENT.has(error.code) ? 'give_up' : 'retry'
  } catch {
    return 'retry'
  } finally {
    clearTimeout(timer)
  }
}
