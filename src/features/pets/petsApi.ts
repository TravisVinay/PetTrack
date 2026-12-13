import type { Tables } from '../../lib/database.types.ts'
import { readCache, writeCache } from '../../lib/localCache.ts'
import { supabase } from '../../lib/supabase.ts'
import type { PetFields } from './petForm.ts'
import { resizeImage } from './resizeImage.ts'
import { recordWeight } from '../weights/weightsApi.ts'
import { listPhotoPaths, removePhotoFiles } from '../photos/photosApi.ts'

const BUCKET = 'pet-photos'
const SIGNED_URL_SECONDS = 60 * 60

/** A pet row plus a temporary link to its photo (null if it has none). */
export type Pet = Tables<'pets'> & { photoUrl: string | null }

/** What to do with the photo when saving a pet. */
export type PhotoChange =
  { kind: 'keep' } | { kind: 'remove' } | { kind: 'replace'; file: Blob }

async function signedUrls(paths: string[]): Promise<Map<string, string>> {
  const urls = new Map<string, string>()
  if (paths.length === 0) return urls
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrls(paths, SIGNED_URL_SECONDS)
  // A missing photo link shouldn't hide the pets themselves.
  if (error || !data) return urls
  for (const item of data) {
    if (item.path && item.signedUrl) urls.set(item.path, item.signedUrl)
  }
  return urls
}

async function withPhotoUrls(rows: Tables<'pets'>[]): Promise<Pet[]> {
  const paths = rows.flatMap((row) => (row.photo_path ? [row.photo_path] : []))
  const urls = await signedUrls(paths)
  return rows.map((row) => ({
    ...row,
    // Rows from a database that hasn't had the care-routine migration applied
    // yet lack these columns; fall back to the column defaults.
    feedings: row.feedings ?? [],
    quick_logs: row.quick_logs ?? ['walked', 'bath', 'groomed'],
    photoUrl: row.photo_path ? (urls.get(row.photo_path) ?? null) : null,
  }))
}

async function uploadPhoto(
  householdId: string,
  petId: string,
  file: Blob,
): Promise<string> {
  const photo = await resizeImage(file)
  // Storage rules only allow paths that start with the user's household id.
  const path = `${householdId}/${petId}/${Date.now()}.jpg`
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, photo, { contentType: 'image/jpeg' })
  if (error) throw error
  return path
}

/** Best effort: a leftover file is harmless, so failures are ignored. */
async function removePhoto(path: string | null) {
  if (!path) return
  await supabase.storage.from(BUCKET).remove([path])
}

/** Just enough about a pet for the emergency check when offline. */
export type PetBasics = Pick<Pet, 'id' | 'name' | 'species'>

const petsCacheKey = (householdId: string) => `pets:${householdId}`

/** The household's pets as last loaded on this device, or null. */
export function cachedPets(householdId: string): PetBasics[] | null {
  return readCache<PetBasics[]>(petsCacheKey(householdId))
}

export async function listPets(householdId: string): Promise<Pet[]> {
  const { data, error } = await supabase
    .from('pets')
    .select('*')
    .eq('household_id', householdId)
    .order('name')
  if (error) throw error
  writeCache(
    petsCacheKey(householdId),
    data.map(({ id, name, species }) => ({ id, name, species })),
  )
  return withPhotoUrls(data)
}

/** Returns null if the pet doesn't exist or isn't in the user's household. */
export async function getPet(petId: string): Promise<Pet | null> {
  const { data, error } = await supabase
    .from('pets')
    .select('*')
    .eq('id', petId)
    .maybeSingle()
  if (error) throw error
  if (!data) return null
  return (await withPhotoUrls([data]))[0]
}

export async function createPet(
  householdId: string,
  fields: PetFields,
  photo: Blob | null,
): Promise<string> {
  const id = crypto.randomUUID()
  const photoPath = photo ? await uploadPhoto(householdId, id, photo) : null

  const { error } = await supabase
    .from('pets')
    .insert({ id, household_id: householdId, ...fields, photo_path: photoPath })
  if (error) {
    await removePhoto(photoPath)
    throw error
  }
  if (fields.weight_kg !== null)
    await recordWeightQuietly(
      { id, household_id: householdId },
      fields.weight_kg,
    )
  return id
}

/**
 * A weight typed into the pet form also becomes a weigh-in, so the weight
 * chart matches the profile. The pet itself is already saved, so a failure
 * here only costs a chart point and isn't reported as a failed save.
 */
async function recordWeightQuietly(
  pet: { id: string; household_id: string },
  weightKg: number,
) {
  try {
    await recordWeight(pet, weightKg)
  } catch {
    // Keep going: see above.
  }
}

export async function updatePet(
  pet: Tables<'pets'>,
  fields: PetFields,
  photo: PhotoChange,
): Promise<void> {
  let photoPath = pet.photo_path
  if (photo.kind === 'replace') {
    photoPath = await uploadPhoto(pet.household_id, pet.id, photo.file)
  } else if (photo.kind === 'remove') {
    photoPath = null
  }

  const { error } = await supabase
    .from('pets')
    .update({ ...fields, photo_path: photoPath })
    .eq('id', pet.id)
  if (error) {
    if (photoPath !== pet.photo_path) await removePhoto(photoPath)
    throw error
  }
  if (photoPath !== pet.photo_path) await removePhoto(pet.photo_path)
  if (fields.weight_kg !== null && fields.weight_kg !== pet.weight_kg)
    await recordWeightQuietly(pet, fields.weight_kg)
}

export async function deletePet(pet: Tables<'pets'>): Promise<void> {
  // Gallery rows go with the pet, so read their file paths first. If that fails,
  // still delete the pet: leftover files are harmless.
  const galleryPaths = await listPhotoPaths(pet.id).catch(() => [])
  const { error } = await supabase.from('pets').delete().eq('id', pet.id)
  if (error) throw error
  await removePhoto(pet.photo_path)
  await removePhotoFiles(galleryPaths)
}
