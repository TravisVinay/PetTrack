import { useLoad } from '../../lib/useLoad.ts'
import { useAuth } from '../auth/authContext.ts'
import { useHousehold } from '../household/householdContext.ts'
import { startOfDay } from './careRoutine.ts'
import { listLastLogs, listLogsSince, listMemberNames } from './logsApi.ts'
import { useQuickLog } from './quickLogContext.ts'

/** Every log in the household since midnight; reloads after each new log. */
export function useTodaysLogs() {
  const { household } = useHousehold()
  const { version } = useQuickLog()
  const since = startOfDay(new Date()).toISOString()

  return useLoad(
    `today:${household.id}:${since}`,
    () => listLogsSince(household.id, since),
    version,
  )
}

/** When each kind of care was last done per pet; reloads after each new log. */
export function useLastLogs() {
  const { household } = useHousehold()
  const { version } = useQuickLog()

  return useLoad(
    `last:${household.id}`,
    () => listLastLogs(household.id),
    version,
  )
}

/**
 * Returns a function that turns a user id into that member's display name.
 * Gives '' while names are loading and 'Someone' for a member who has left.
 */
export function useMemberName(): (userId: string | null) => string {
  const { user } = useAuth()
  const { household, displayName } = useHousehold()
  const members = useLoad(`members:${household.id}`, () =>
    listMemberNames(household.id),
  )

  return (userId) => {
    if (userId && userId === user?.id) return displayName
    if (members.status !== 'ready') return ''
    return (userId && members.data.get(userId)) || 'Someone'
  }
}
