import { supabase } from '../../lib/supabase.ts'
import type { WeighIn } from './weights.ts'

type PetRef = { id: string; household_id: string }

/** All of a pet's weigh-ins, oldest first. */
export async function listWeights(petId: string): Promise<WeighIn[]> {
  const { data, error } = await supabase
    .from('weights')
    .select('id, weight_kg, measured_at')
    .eq('pet_id', petId)
    .order('measured_at', { ascending: true })
  if (error) throw error
  return data
}

/**
 * Keeps the weight on the pet's profile equal to its latest weigh-in. With
 * no weigh-ins left, the profile keeps whatever it had.
 */
async function syncPetWeight(petId: string): Promise<void> {
  const { data, error } = await supabase
    .from('weights')
    .select('weight_kg')
    .eq('pet_id', petId)
    .order('measured_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) throw error
  if (!data) return
  const update = await supabase
    .from('pets')
    .update({ weight_kg: data.weight_kg })
    .eq('id', petId)
  if (update.error) throw update.error
}

export async function addWeight(
  pet: PetRef,
  entry: { weight_kg: number; measured_at: string },
): Promise<void> {
  const { error } = await supabase.from('weights').insert({
    pet_id: pet.id,
    household_id: pet.household_id,
    ...entry,
  })
  if (error) throw error
  await syncPetWeight(pet.id)
}

export async function deleteWeight(id: string, petId: string): Promise<void> {
  const { error } = await supabase.from('weights').delete().eq('id', id)
  if (error) throw error
  await syncPetWeight(petId)
}

/** A weigh-in for right now, when the weight is set from the pet form. */
export async function recordWeight(
  pet: PetRef,
  weightKg: number,
): Promise<void> {
  const { error } = await supabase.from('weights').insert({
    pet_id: pet.id,
    household_id: pet.household_id,
    weight_kg: weightKg,
  })
  if (error) throw error
}
