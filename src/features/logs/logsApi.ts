import type { Tables } from '../../lib/database.types.ts'
import { supabase } from '../../lib/supabase.ts'

export type CareLog = Tables<'care_logs'>

/** The parts of a pet needed to log care for it. */
export type LoggablePet = { id: string; household_id: string; name: string }

/**
 * Logs care for a pet as the signed-in user, at the current time. `label` says
 * which feeding-checklist item a 'fed' log ticks off, e.g. 'Breakfast'.
 */
export async function createLog(
  pet: LoggablePet,
  type: string,
  label: string | null = null,
): Promise<CareLog> {
  const { data, error } = await supabase
    .from('care_logs')
    .insert({ pet_id: pet.id, household_id: pet.household_id, type, label })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function deleteLog(logId: string): Promise<void> {
  const { error } = await supabase.from('care_logs').delete().eq('id', logId)
  if (error) throw error
}

export async function updateLogNote(
  logId: string,
  note: string,
): Promise<void> {
  const { error } = await supabase
    .from('care_logs')
    .update({ note: note.trim() || null })
    .eq('id', logId)
  if (error) throw error
}

/** A pet's most recent logs, newest first. */
export async function listRecentLogs(
  petId: string,
  limit = 20,
): Promise<CareLog[]> {
  const { data, error } = await supabase
    .from('care_logs')
    .select('*')
    .eq('pet_id', petId)
    .order('logged_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return data
}

/**
 * A pet's care history, newest first: optionally one type and only since a
 * moment in time. Asks for one extra row so the caller knows if there's more.
 */
export async function listPetHistory(
  petId: string,
  filter: { type: string | null; since: string | null; limit: number },
): Promise<{ logs: CareLog[]; more: boolean }> {
  let query = supabase.from('care_logs').select('*').eq('pet_id', petId)
  if (filter.type) query = query.eq('type', filter.type)
  if (filter.since) query = query.gte('logged_at', filter.since)
  const { data, error } = await query
    .order('logged_at', { ascending: false })
    .limit(filter.limit + 1)
  if (error) throw error
  return {
    logs: data.slice(0, filter.limit),
    more: data.length > filter.limit,
  }
}

/** Every log in the household since a moment in time (e.g. midnight). */
export async function listLogsSince(
  householdId: string,
  since: string,
): Promise<CareLog[]> {
  const { data, error } = await supabase
    .from('care_logs')
    .select('*')
    .eq('household_id', householdId)
    .gte('logged_at', since)
    .order('logged_at', { ascending: false })
  if (error) throw error
  return data
}

/** When each kind of care was last done for a pet (any day, not just today). */
export type LastLog = { pet_id: string; type: string; logged_at: string }

export async function listLastLogs(householdId: string): Promise<LastLog[]> {
  const { data, error } = await supabase
    .from('last_care_logs')
    .select('pet_id, type, logged_at')
    .eq('household_id', householdId)
  if (error) throw error
  // Columns of a database view are typed as possibly empty; these never are.
  return data.flatMap((row) =>
    row.pet_id && row.type && row.logged_at
      ? [{ pet_id: row.pet_id, type: row.type, logged_at: row.logged_at }]
      : [],
  )
}

/** Display names of everyone in the household, keyed by user id. */
export async function listMemberNames(
  householdId: string,
): Promise<Map<string, string>> {
  const { data, error } = await supabase
    .from('household_members')
    .select('user_id, display_name')
    .eq('household_id', householdId)
  if (error) throw error
  return new Map(data.map((m) => [m.user_id, m.display_name]))
}
