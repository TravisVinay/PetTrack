import { supabase } from '../../lib/supabase.ts'
import type { SymptomCheckRow } from './symptomCheck.ts'
import type { SendOutcome } from './pendingChecks.ts'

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
