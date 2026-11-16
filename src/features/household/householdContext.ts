import { createContext, useContext } from 'react'
import type { CurrentHousehold } from './householdApi.ts'

export const HouseholdContext = createContext<CurrentHousehold | null>(null)

/** The current household. Only usable on pages inside <HouseholdGate>. */
export function useHousehold(): CurrentHousehold {
  const value = useContext(HouseholdContext)
  if (!value)
    throw new Error('useHousehold must be used inside <HouseholdGate>')
  return value
}
