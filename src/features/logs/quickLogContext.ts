import { createContext, useContext } from 'react'
import type { CareLog, LoggablePet } from './logsApi.ts'

export type QuickLogState = {
  /**
   * Saves a log right away and shows the Undo bar. `label` is the feeding
   * checklist item being ticked off, if any.
   */
  logCare: (
    pet: LoggablePet,
    type: string,
    label?: string | null,
  ) => Promise<void>
  /** Deletes a log (un-ticking a checklist item) and shows `message`. */
  removeLog: (log: CareLog, message: string) => Promise<void>
  /**
   * Goes up whenever logs change (here or, via live sync, on another member's
   * device), so lists know to reload.
   */
  version: number
}

export const QuickLogContext = createContext<QuickLogState | null>(null)

export function useQuickLog(): QuickLogState {
  const value = useContext(QuickLogContext)
  if (!value)
    throw new Error('useQuickLog must be used inside <QuickLogProvider>')
  return value
}
