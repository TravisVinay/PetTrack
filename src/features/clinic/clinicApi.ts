import { supabase } from '../../lib/supabase.ts'
import type { Clinic } from './clinic.ts'

/** The household's saved vet clinic (fields are null when not set). */
export async function getClinic(householdId: string): Promise<Clinic> {
  const { data, error } = await supabase
    .from('households')
    .select('vet_clinic_name, vet_clinic_phone, vet_clinic_address')
    .eq('id', householdId)
    .single()
  if (error) throw error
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
}
