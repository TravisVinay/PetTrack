import { useLoad } from '../../lib/useLoad.ts'
import { useHousehold } from '../household/householdContext.ts'
import { useQuickLog } from '../logs/quickLogContext.ts'
import { listHouseholdMedications } from './medicationsApi.ts'

/** Every scheduled medication in the household with recent doses, for Today. */
export function useHouseholdMedications() {
  const { household } = useHousehold()
  const { version } = useQuickLog()
  return useLoad(
    `today-meds:${household.id}`,
    () => listHouseholdMedications(household.id),
    version,
  )
}
