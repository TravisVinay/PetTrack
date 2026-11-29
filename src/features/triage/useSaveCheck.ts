import { useEffect, useState } from 'react'
import { flushChecks, isPending, queueCheck } from './pendingChecks.ts'
import type { SymptomCheckRow } from './symptomCheck.ts'
import { sendCheck } from './symptomChecksApi.ts'

export type SaveState = 'saving' | 'saved' | 'offline' | 'not_saved'

/**
 * Writes the check to this phone straight away, then tries to send it.
 * Never holds up the screen. `check` must keep its identity between renders
 * (memoize it), or it is queued again on every render.
 */
export function useSaveCheck(check: SymptomCheckRow | null): SaveState {
  const [state, setState] = useState<SaveState>('saving')

  useEffect(() => {
    if (!check) return
    queueCheck(check)
    let active = true
    flushChecks(sendCheck).then(() => {
      if (active) setState(isPending(check.id) ? 'offline' : 'saved')
    })
    return () => {
      active = false
    }
  }, [check])

  return check ? state : 'not_saved'
}

/** The line under a result saying whether it reached the household's history. */
export function saveMessage(state: SaveState, petName: string): string {
  switch (state) {
    case 'saving':
      return 'Saving to the health history…'
    case 'saved':
      return `Saved to ${petName}’s health history.`
    case 'offline':
      return 'Not saved yet: no connection. It will be saved when you’re back online.'
    case 'not_saved':
      return 'No pet was chosen, so this isn’t saved.'
  }
}
