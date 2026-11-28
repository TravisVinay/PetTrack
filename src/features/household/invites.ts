/** Pure helpers for household invite links. */

export type InviteRow = {
  id: string
  code: string
  created_at: string
  expires_at: string
  max_uses: number | null
  use_count: number
}

/** What get_household_invite reports about a code. */
export type InviteStatus = 'valid' | 'expired' | 'used_up' | 'already_member'

/** The link to share, e.g. https://pet-track.vercel.app/join/AbC123... */
export function inviteUrl(origin: string, code: string): string {
  return `${origin.replace(/\/+$/, '')}/join/${encodeURIComponent(code)}`
}

/** An invite can still be used: not expired and not used up. */
export function isInviteActive(invite: InviteRow, now: Date): boolean {
  if (new Date(invite.expires_at).getTime() <= now.getTime()) return false
  return invite.max_uses === null || invite.use_count < invite.max_uses
}

/** "Expires in 3 days", "Expires in 5 hours", "Expired". */
export function describeExpiry(expiresAt: string, now: Date): string {
  const ms = new Date(expiresAt).getTime() - now.getTime()
  if (ms <= 0) return 'Expired'
  const hours = ms / 3_600_000
  if (hours < 1) return 'Expires in under an hour'
  if (hours < 24) {
    const h = Math.floor(hours)
    return `Expires in ${h} hour${h === 1 ? '' : 's'}`
  }
  const days = Math.floor(hours / 24)
  return `Expires in ${days} day${days === 1 ? '' : 's'}`
}

/** "One person", "Anyone with the link · used 2 times". */
export function describeUses(invite: InviteRow): string {
  const kind = invite.max_uses === 1 ? 'One person' : 'Anyone with the link'
  if (invite.use_count === 0) return kind
  const times = invite.use_count === 1 ? 'once' : `${invite.use_count} times`
  return `${kind} · used ${times}`
}

/** Why a code can't be used, in words for the join page; null if it can. */
export function inviteProblem(status: InviteStatus | null): string | null {
  switch (status) {
    case 'valid':
    case 'already_member':
      return null
    case 'expired':
      return 'This invite link has expired. Ask whoever sent it for a new one.'
    case 'used_up':
      return 'This invite link has already been used. Ask whoever sent it for a new one.'
    default:
      return 'This invite link isn’t valid. Check you copied all of it, or ask for a new one.'
  }
}

/**
 * Where to send the user after signing in. Only same-site paths are allowed,
 * so a crafted link can't bounce someone to another website.
 */
export function safeNextPath(path: unknown): string {
  if (typeof path !== 'string') return '/'
  if (!path.startsWith('/') || path.startsWith('//') || path.includes('\\'))
    return '/'
  return path
}
