import { supabase } from '../../lib/supabase.ts'
import type { Appointment, AppointmentFields } from './appointments.ts'

/** Every appointment in the household, oldest first. */
export async function listAppointments(
  householdId: string,
): Promise<Appointment[]> {
  const { data, error } = await supabase
    .from('appointments')
    .select('*')
    .eq('household_id', householdId)
    .order('starts_at')
  if (error) throw error
  return data
}

/** Null if it doesn't exist or isn't in the user's household. */
export async function getAppointment(id: string): Promise<Appointment | null> {
  const { data, error } = await supabase
    .from('appointments')
    .select('*')
    .eq('id', id)
    .maybeSingle()
  if (error) throw error
  return data
}

/** The database copies household_id from the pet; it's passed for the types. */
export async function createAppointment(
  pet: { id: string; householdId: string },
  fields: AppointmentFields,
): Promise<void> {
  const { error } = await supabase
    .from('appointments')
    .insert({ ...fields, pet_id: pet.id, household_id: pet.householdId })
  if (error) throw error
}

/** The pet can't be changed once a visit is saved. */
export async function updateAppointment(
  id: string,
  fields: AppointmentFields,
): Promise<void> {
  const { error } = await supabase
    .from('appointments')
    .update(fields)
    .eq('id', id)
  if (error) throw error
}

export async function deleteAppointment(id: string): Promise<void> {
  const { error } = await supabase.from('appointments').delete().eq('id', id)
  if (error) throw error
}
