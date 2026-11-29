import type { Tables } from '../../lib/database.types.ts'
import { supabase } from '../../lib/supabase.ts'
import type { Medication, MedicationFields } from './medicationForm.ts'
import { doseWindowStart } from './schedule.ts'

/** A dose as the app reads it: who gave it and when. */
export type GivenDose = Pick<
  Tables<'medication_doses'>,
  'id' | 'medication_id' | 'given_at' | 'given_by'
>

export type MedicationWithDoses = Medication & { doses: GivenDose[] }

/**
 * Adds to each medication the recent doses needed to work out what's due.
 * Only doses inside the earliest "counting window" are fetched.
 */
async function withDoses(
  meds: Medication[],
  now: Date,
): Promise<MedicationWithDoses[]> {
  const starts = meds
    .filter((m) => m.active)
    .map((m) => doseWindowStart(m, now))
    .filter((d): d is Date => d !== null)
  if (starts.length === 0) return meds.map((m) => ({ ...m, doses: [] }))
  const since = new Date(Math.min(...starts.map((d) => d.getTime())))

  const doses = await supabase
    .from('medication_doses')
    .select('id, medication_id, given_at, given_by')
    .in(
      'medication_id',
      meds.map((m) => m.id),
    )
    .gte('given_at', since.toISOString())
    .order('given_at')
  if (doses.error) throw doses.error

  return meds.map((m) => ({
    ...m,
    doses: doses.data.filter((d) => d.medication_id === m.id),
  }))
}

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
  return withDoses(data, now)
}

/** Every active, scheduled medication in the household, for Today. */
export async function listHouseholdMedications(
  householdId: string,
  now: Date = new Date(),
): Promise<MedicationWithDoses[]> {
  const { data, error } = await supabase
    .from('medications')
    .select('*')
    .eq('household_id', householdId)
    .eq('active', true)
    .neq('frequency', 'as_needed')
    .order('name')
  if (error) throw error
  return withDoses(data, now)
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

/**
 * Records a dose given now by the signed-in user (the database fills in
 * given_by, given_at and household_id).
 */
export async function giveDose(med: {
  id: string
  household_id: string
}): Promise<GivenDose> {
  const { data, error } = await supabase
    .from('medication_doses')
    .insert({ medication_id: med.id, household_id: med.household_id })
    .select('id, medication_id, given_at, given_by')
    .single()
  if (error) throw error
  return data
}

/** Undo: removes a dose. */
export async function deleteDose(id: string): Promise<void> {
  const { error } = await supabase
    .from('medication_doses')
    .delete()
    .eq('id', id)
  if (error) throw error
}
