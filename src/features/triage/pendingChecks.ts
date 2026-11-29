/**
 * Saving symptom checks with a bad connection. A check is written to this
 * device first, then sent; anything not yet sent is retried later (when the
 * app opens, or the network comes back). Each check has an id made on the
 * phone, so sending it twice can't create two records.
 */

import { readCache, writeCache } from '../../lib/localCache.ts'
import type { SymptomCheckRow } from './symptomCheck.ts'

const KEY = 'pending-symptom-checks'

/** Checks older than this are dropped rather than retried forever. */
export const PENDING_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000

export function pendingChecks(): SymptomCheckRow[] {
  return readCache<SymptomCheckRow[]>(KEY) ?? []
}

function store(checks: SymptomCheckRow[]) {
  writeCache(KEY, checks)
}

/** Adds a check to send (or replaces one with the same id). */
export function queueCheck(check: SymptomCheckRow): void {
  store([...pendingChecks().filter((c) => c.id !== check.id), check])
}

/** Why a send failed, as far as retrying goes. */
export type SendOutcome = 'saved' | 'retry' | 'give_up'

let flushing: Promise<void> | null = null

/**
 * Sends every queued check with `send`, removing the ones that are done
 * ('saved', or 'give_up' for errors that will never succeed). Calls that
 * overlap share one run, so a check isn't sent twice at once.
 */
export function flushChecks(
  send: (check: SymptomCheckRow) => Promise<SendOutcome>,
  now: Date = new Date(),
): Promise<void> {
  if (flushing) return flushing
  const run = async () => {
    for (const check of pendingChecks()) {
      const tooOld =
        now.getTime() - new Date(check.created_at).getTime() >
        PENDING_MAX_AGE_MS
      const outcome = tooOld ? 'give_up' : await send(check)
      if (outcome !== 'retry') {
        // Re-read: another check may have been queued meanwhile.
        store(pendingChecks().filter((c) => c.id !== check.id))
      }
    }
  }
  // Cleared in .finally (always after this assignment), not inside run():
  // with nothing to send, run() finishes before `flushing` is even set.
  const current: Promise<void> = run().finally(() => {
    if (flushing === current) flushing = null
  })
  flushing = current
  return current
}

/** True while this check is still waiting to be sent. */
export function isPending(id: string): boolean {
  return pendingChecks().some((c) => c.id === id)
}
