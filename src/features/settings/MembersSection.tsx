import { useState } from 'react'
import { errorMessage } from '../../lib/errorMessage.ts'
import { useLoad } from '../../lib/useLoad.ts'
import { useAuth } from '../auth/authContext.ts'
import { useHousehold } from '../household/householdContext.ts'
import { listMembers, removeMember } from '../household/invitesApi.ts'

/** Who's in the household. The owner can remove people; members can leave. */
export default function MembersSection() {
  const { user } = useAuth()
  const { household, role } = useHousehold()
  const isOwner = role === 'owner'
  const members = useLoad(`members:${household.id}`, () =>
    listMembers(household.id),
  )
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function handleRemove(userId: string, name: string) {
    const leaving = userId === user?.id
    const question = leaving
      ? `Leave ${household.name}? You’ll lose access to its pets and logs until someone invites you again.`
      : `Remove ${name} from ${household.name}? They’ll lose access to its pets and logs.`
    if (!window.confirm(question)) return

    setBusyId(userId)
    setError(null)
    try {
      await removeMember(household.id, userId)
      if (leaving) {
        // Start fresh: the app will offer to create or join a household.
        window.location.assign('/')
        return
      }
      if (members.status === 'ready') members.reload()
    } catch (e) {
      setError(errorMessage(e, 'Could not remove them.'))
    }
    setBusyId(null)
  }

  return (
    <div className="mt-6 rounded-lg border border-slate-200 p-3">
      <h2 className="text-sm font-semibold text-slate-700">Members</h2>

      {members.status === 'loading' && (
        <p role="status" className="mt-2 text-sm text-slate-500">
          Loading…
        </p>
      )}
      {members.status === 'error' && (
        <div className="mt-2">
          <p role="alert" className="text-sm text-red-700 dark:text-red-400">
            {members.error}
          </p>
          <button
            type="button"
            onClick={members.reload}
            className="mt-2 min-h-11 font-semibold text-teal-700 dark:text-teal-300 underline"
          >
            Try again
          </button>
        </div>
      )}
      {members.status === 'ready' && (
        <ul className="mt-2 divide-y divide-slate-100">
          {members.data.map((m) => {
            const isMe = m.userId === user?.id
            const canRemove = isOwner ? !isMe : isMe
            return (
              <li
                key={m.userId}
                className="flex min-h-12 items-center justify-between gap-3 py-2"
              >
                <div className="min-w-0">
                  <p className="font-medium break-words">
                    {m.displayName}
                    {isMe && (
                      <span className="font-normal text-slate-500"> (you)</span>
                    )}
                  </p>
                  {m.role === 'owner' && (
                    <p className="text-sm text-slate-500">Owner</p>
                  )}
                </div>
                {canRemove && (
                  <button
                    type="button"
                    disabled={busyId !== null}
                    onClick={() => handleRemove(m.userId, m.displayName)}
                    aria-label={
                      isMe ? 'Leave household' : `Remove ${m.displayName}`
                    }
                    className="min-h-11 shrink-0 rounded-lg border border-slate-300 px-3 text-sm font-medium text-red-700 dark:text-red-400 disabled:opacity-60"
                  >
                    {isMe ? 'Leave' : 'Remove'}
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-400">
          {error}
        </p>
      )}
      {!isOwner && (
        <p className="mt-2 text-sm text-slate-500">
          Only the owner can invite or remove people.
        </p>
      )}
    </div>
  )
}
