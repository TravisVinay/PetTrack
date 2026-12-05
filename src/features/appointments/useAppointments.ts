import { useContext } from 'react'
import { useLoad } from '../../lib/useLoad.ts'
import { useHousehold } from '../household/householdContext.ts'
import { QuickLogContext } from '../logs/quickLogContext.ts'
import { listAppointments } from './appointmentsApi.ts'

/** The household's vet visits; reloads when household data changes. */
export function useAppointments() {
  const { household } = useHousehold()
  const version = useContext(QuickLogContext)?.version ?? 0
  return useLoad(
    `appointments:${household.id}`,
    () => listAppointments(household.id),
    version,
  )
}
