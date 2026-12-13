import { useState } from 'react'
import LoadError from '../../components/LoadError.tsx'
import { errorMessage } from '../../lib/errorMessage.ts'
import { useLoad } from '../../lib/useLoad.ts'
import { useHousehold } from '../household/householdContext.ts'
import {
  describeExpiry,
  describeUses,
  inviteUrl,
  isInviteActive,
  type InviteRow,
} from '../household/invites.ts'
import {
  createInvite,
  listInvites,
  revokeInvite,
} from '../household/invitesApi.ts'

const VALID_DAYS = 7

/** Owner only: make, share and revoke invite links. */
export default function InvitesSection() {
  const { role } = useHousehold()
  return role === 'owner' ? <OwnerInvites /> : null
}

function OwnerInvites() {
  const { household } = useHousehold()
  const [refresh, setRefresh] = useState(0)
  const invites = useLoad(
    `invites:${household.id}`,
    () => listInvites(household.id),
    refresh,
  )
  const [singleUse, setSingleUse] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fresh, setFresh] = useState<InviteRow | null>(null)

  async function handleCreate() {
    setBusy(true)
    setError(null)
    try {
      setFresh(
        await createInvite(household.id, { singleUse, validDays: VALID_DAYS }),
      )
      setRefresh((n) => n + 1)
    } catch (e) {
      setError(errorMessage(e, 'Could not create an invite link.'))
    }
    setBusy(false)
  }

  async function handleRevoke(invite: InviteRow) {
    if (!window.confirm('Revoke this link? Nobody will be able to use it.'))
      return
    setError(null)
    try {
      await revokeInvite(invite.id)
      if (fresh?.id === invite.id) setFresh(null)
      setRefresh((n) => n + 1)
    } catch (e) {
      setError(errorMessage(e, 'Could not revoke the link.'))
    }
  }

  const now = new Date()
  const active =
    invites.status === 'ready'
      ? invites.data.filter((i) => isInviteActive(i, now))
      : []

  return (
    <div className="mt-6 rounded-lg border border-slate-200 p-3">
      <h2 className="text-sm font-semibold text-slate-700">Invite people</h2>
      <p className="mt-1 text-sm text-slate-600">
        Send a link to a roommate, family member or sitter. They’ll see the same
        pets and logs. Links expire after {VALID_DAYS} days.
      </p>

      <fieldset className="mt-3">
        <legend className="sr-only">Who can use the link</legend>
        <div className="grid grid-cols-2 gap-2">
          {[
            { value: true, label: 'One person' },
            { value: false, label: 'Several people' },
          ].map((option) => (
            <label
              key={option.label}
              className="flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-slate-300 px-2 text-sm font-medium has-checked:border-teal-700 dark:has-checked:border-teal-500 has-checked:bg-teal-50 has-checked:text-teal-900 has-focus-visible:ring-2 has-focus-visible:ring-teal-600/40"
            >
              <input
                type="radio"
                name="inviteKind"
                className="sr-only"
                checked={singleUse === option.value}
                onChange={() => setSingleUse(option.value)}
              />
              {option.label}
            </label>
          ))}
        </div>
      </fieldset>

      <button
        type="button"
        disabled={busy}
        onClick={handleCreate}
        className="mt-3 min-h-12 w-full rounded-lg bg-teal-700 px-4 font-semibold text-white disabled:opacity-60"
      >
        Create invite link
      </button>

      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-400">
          {error}
        </p>
      )}

      {fresh && <NewLink invite={fresh} householdName={household.name} />}

      {invites.status === 'error' && (
        <div className="mt-3">
          <LoadError message={invites.error} onRetry={invites.reload} />
        </div>
      )}
      {active.length > 0 && (
        <div className="mt-4">
          <h3 className="text-sm font-semibold text-slate-700">Active links</h3>
          <ul className="mt-1 divide-y divide-slate-100">
            {active.map((invite) => (
              <li
                key={invite.id}
                className="flex min-h-12 items-center justify-between gap-3 py-2"
              >
                <div className="min-w-0 text-sm">
                  <p className="font-medium">{describeUses(invite)}</p>
                  <p className="text-slate-500">
                    {describeExpiry(invite.expires_at, now)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleRevoke(invite)}
                  className="min-h-11 shrink-0 rounded-lg border border-slate-300 px-3 text-sm font-medium text-red-700 dark:text-red-400"
                >
                  Revoke
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

function NewLink({
  invite,
  householdName,
}: {
  invite: InviteRow
  householdName: string
}) {
  const url = inviteUrl(window.location.origin, invite.code)
  const [copied, setCopied] = useState(false)
  const canShare = typeof navigator.share === 'function'

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
    } catch {
      // Clipboard blocked: the link is selectable on screen.
    }
  }

  async function handleShare() {
    try {
      await navigator.share({
        title: 'Join me on PetTrack',
        text: `Join ${householdName} on PetTrack to share pet care.`,
        url,
      })
    } catch {
      // Cancelled or not allowed: nothing to do.
    }
  }

  return (
    <div className="mt-3 rounded-lg bg-teal-50 p-3">
      <p className="text-sm font-medium text-teal-900">
        New link ({invite.max_uses === 1 ? 'one person' : 'several people'})
      </p>
      <p
        data-testid="invite-url"
        className="mt-1 rounded bg-surface p-2 font-mono text-sm break-all select-all"
      >
        {url}
      </p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={handleCopy}
          className="min-h-11 rounded-lg border border-teal-700 dark:border-teal-500 bg-surface px-3 text-sm font-semibold text-teal-800"
        >
          {copied ? 'Copied' : 'Copy link'}
        </button>
        <span role="status" className="sr-only">
          {copied ? 'Link copied' : ''}
        </span>
        {canShare && (
          <button
            type="button"
            onClick={handleShare}
            className="min-h-11 rounded-lg bg-teal-700 px-3 text-sm font-semibold text-white"
          >
            Share…
          </button>
        )}
      </div>
    </div>
  )
}
