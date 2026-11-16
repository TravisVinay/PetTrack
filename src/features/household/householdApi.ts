import type { Tables } from '../../lib/database.types.ts'
import { supabase } from '../../lib/supabase.ts'

export type Household = Tables<'households'>

export type CurrentHousehold = {
  household: Household
  role: string
  displayName: string
}

/**
 * The household the user belongs to, or null if they have none yet. If they
 * belong to several, the one they joined first is used.
 */
export async function fetchCurrentHousehold(
  userId: string,
): Promise<CurrentHousehold | null> {
  const { data, error } = await supabase
    .from('household_members')
    .select('role, display_name, households (*)')
    .eq('user_id', userId)
    .order('joined_at', { ascending: true })
    .limit(1)
    .maybeSingle()

  if (error) throw error
  if (!data) return null
  return {
    household: data.households,
    role: data.role,
    displayName: data.display_name,
  }
}

/** Creates a household and makes the signed-in user its owner. */
export async function createHousehold(
  householdName: string,
  displayName: string,
): Promise<CurrentHousehold> {
  const { data, error } = await supabase.rpc('create_household', {
    household_name: householdName.trim(),
    member_display_name: displayName.trim(),
  })

  if (error) throw error
  return { household: data, role: 'owner', displayName: displayName.trim() }
}
