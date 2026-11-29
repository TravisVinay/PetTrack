import { supabase } from '../../lib/supabase.ts'
import type { Medication, MedicationFields } from './medicationForm.ts'
import { doseWindowStart, type Dose } from './schedule.ts'

export type MedicationWithDoses = Medication & { doses: Dose[] }

/**
 * A pet's medications (active first, then by name), each with the recent
 * doses needed to work out when the next one is due.
 */
export async function listMedications(
  petId: string,
  now: Date = new Date(),
): Promise<MedicationWithDoses[]> {
  const { data, error } = await supabase
    .from('medications')
    .select('*')
    .eq('pet_id', petId)
    .order('active', { ascending: false })
    .order('name')
  if (error) throw error

  // Only doses inside the earliest "counting window" matter.
  const starts = data
    .filter((m) => m.active)
    .map((m) => doseWindowStart(m, now))
    .filter((d): d is Date => d !== null)
  if (starts.length === 0) return data.map((m) => ({ ...m, doses: [] }))
  const since = new Date(Math.min(...starts.map((d) => d.getTime())))

  const doses = await supabase
    .from('medication_doses')
    .select('medication_id, given_at')
    .in(
      'medication_id',
      data.map((m) => m.id),
    )
    .gte('given_at', since.toISOString())
  if (doses.error) throw doses.error

  return data.map((m) => ({
    ...m,
    doses: doses.data.filter((d) => d.medication_id === m.id),
  }))
}

/** Null if it doesn't exist or isn't in the user's household. */
export async function getMedication(id: string): Promise<Medication | null> {
  const { data, error } = await supabase
    .from('medications')
    .select('*')
    .eq('id', id)
    .maybeSingle()
  if (error) throw error
  return data
}

/** The database copies household_id from the pet; it's passed for the types. */
export async function createMedication(
  pet: { id: string; householdId: string },
  fields: MedicationFields,
): Promise<Medication> {
  const { data, error } = await supabase
    .from('medications')
    .insert({ ...fields, pet_id: pet.id, household_id: pet.householdId })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function updateMedication(
  id: string,
  fields: Partial<MedicationFields> & { active?: boolean },
): Promise<void> {
  const { error } = await supabase
    .from('medications')
    .update(fields)
    .eq('id', id)
  if (error) throw error
}

export async function deleteMedication(id: string): Promise<void> {
  const { error } = await supabase.from('medications').delete().eq('id', id)
  if (error) throw error
}
