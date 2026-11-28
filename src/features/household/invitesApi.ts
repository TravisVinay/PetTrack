import { supabase } from '../../lib/supabase.ts'
import type { Household } from './householdApi.ts'
import type { InviteRow, InviteStatus } from './invites.ts'

export type Member = {
  userId: string
  displayName: string
  role: string
  joinedAt: string
}

export type InvitePreview = {
  householdName: string
  invitedBy: string | null
  expiresAt: string
  status: InviteStatus
}

const INVITE_COLUMNS = 'id, code, created_at, expires_at, max_uses, use_count'

/** Everyone in the household, owner first, then by when they joined. */
export async function listMembers(householdId: string): Promise<Member[]> {
  const { data, error } = await supabase
    .from('household_members')
    .select('user_id, display_name, role, joined_at')
    .eq('household_id', householdId)
    .order('joined_at', { ascending: true })
  if (error) throw error
  return data
    .map((m) => ({
      userId: m.user_id,
      displayName: m.display_name,
      role: m.role,
      joinedAt: m.joined_at,
    }))
    .sort((a, b) => Number(b.role === 'owner') - Number(a.role === 'owner'))
}

/**
 * Removes someone from the household (owner only), or leaves it (your own
 * user id). Throws if nothing was removed, e.g. not allowed.
 */
export async function removeMember(
  householdId: string,
  userId: string,
): Promise<void> {
  const { data, error } = await supabase
    .from('household_members')
    .delete()
    .eq('household_id', householdId)
    .eq('user_id', userId)
    .select('user_id')
  if (error) throw error
  if (data.length === 0) throw new Error('You can’t remove this person.')
}

/** The household's invites, newest first. Owners only (others get none). */
export async function listInvites(householdId: string): Promise<InviteRow[]> {
  const { data, error } = await supabase
    .from('household_invites')
    .select(INVITE_COLUMNS)
    .eq('household_id', householdId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}

export async function createInvite(
  householdId: string,
  options: { singleUse: boolean; validDays: number },
): Promise<InviteRow> {
  const { data, error } = await supabase.rpc('create_household_invite', {
    target_household_id: householdId,
    single_use: options.singleUse,
    valid_days: options.validDays,
  })
  if (error) throw error
  return data
}

export async function revokeInvite(inviteId: string): Promise<void> {
  const { error } = await supabase
    .from('household_invites')
    .delete()
    .eq('id', inviteId)
  if (error) throw error
}

/** What an invite code is for, or null if there's no such code. */
export async function getInvitePreview(
  code: string,
): Promise<InvitePreview | null> {
  const { data, error } = await supabase.rpc('get_household_invite', {
    invite_code: code,
  })
  if (error) throw error
  const row = data[0]
  if (!row) return null
  return {
    householdName: row.household_name,
    invitedBy: row.invited_by,
    expiresAt: row.expires_at,
    status: row.status as InviteStatus,
  }
}

export async function joinHousehold(
  code: string,
  displayName: string,
): Promise<Household> {
  const { data, error } = await supabase.rpc('join_household', {
    invite_code: code,
    member_display_name: displayName.trim(),
  })
  if (error) throw error
  return data
}
