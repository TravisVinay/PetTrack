import { readCache, writeCache } from '../../lib/localCache.ts'
import { supabase } from '../../lib/supabase.ts'
import type { Clinic } from './clinic.ts'

const cacheKey = (householdId: string) => `clinic:${householdId}`

/**
 * The clinic as last loaded on this device, for the emergency screen when
 * the connection is bad. Null if it has never loaded here.
 */
export function cachedClinic(householdId: string): Clinic | null {
  return readCache<Clinic>(cacheKey(householdId))
}

/** The household's saved vet clinic (fields are null when not set). */
export async function getClinic(householdId: string): Promise<Clinic> {
  const { data, error } = await supabase
    .from('households')
    .select('vet_clinic_name, vet_clinic_phone, vet_clinic_address')
    .eq('id', householdId)
    .single()
  if (error) throw error
  writeCache(cacheKey(householdId), data)
  return data
}

export async function updateClinic(
  householdId: string,
  clinic: Clinic,
): Promise<void> {
  const { error } = await supabase
    .from('households')
    .update(clinic)
    .eq('id', householdId)
  if (error) throw error
  writeCache(cacheKey(householdId), clinic)
}
