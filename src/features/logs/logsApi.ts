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
