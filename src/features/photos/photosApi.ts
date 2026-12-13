import { supabase } from '../../lib/supabase.ts'
import { resizeImage } from '../pets/resizeImage.ts'
import { reuseSignedUrl, type SignedUrl } from './gallery.ts'

const BUCKET = 'pet-photos'
const SIGNED_URL_SECONDS = 60 * 60

type PetRef = { id: string; household_id: string }

/** A gallery photo plus a temporary link to it (null if the link failed). */
export type GalleryPhoto = {
  id: string
  pet_id: string
  path: string
  created_at: string
  uploaded_by: string | null
  url: string | null
}

// Links are reused while they have time left, so reloading the gallery (which
// happens whenever anyone in the household logs care) doesn't re-download photos.
const urlCache = new Map<string, SignedUrl>()

async function signedUrls(paths: string[]): Promise<Map<string, string>> {
  const now = Date.now()
  const urls = new Map<string, string>()
  const missing: string[] = []
  for (const path of paths) {
    const url = reuseSignedUrl(urlCache.get(path), now)
    if (url) urls.set(path, url)
    else missing.push(path)
  }
  if (missing.length === 0) return urls
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrls(missing, SIGNED_URL_SECONDS)
  // A missing link shows a placeholder rather than hiding the photo.
  if (error || !data) return urls
  for (const item of data) {
    if (!item.path || !item.signedUrl) continue
    urls.set(item.path, item.signedUrl)
    urlCache.set(item.path, {
      url: item.signedUrl,
      expiresAt: now + SIGNED_URL_SECONDS * 1000,
    })
  }
  return urls
}

/** A pet's gallery, newest first. */
export async function listPhotos(petId: string): Promise<GalleryPhoto[]> {
  const { data, error } = await supabase
    .from('pet_photos')
    .select('id, pet_id, path, created_at, uploaded_by')
    .eq('pet_id', petId)
    .order('created_at', { ascending: false })
  if (error) throw error
  const urls = await signedUrls(data.map((row) => row.path))
  return data.map((row) => ({ ...row, url: urls.get(row.path) ?? null }))
}

/** Resize, upload and record one photo. */
export async function addPhoto(pet: PetRef, file: Blob): Promise<void> {
  const photo = await resizeImage(file)
  const path = `${pet.household_id}/${pet.id}/gallery/${crypto.randomUUID()}.jpg`
  const upload = await supabase.storage
    .from(BUCKET)
    .upload(path, photo, { contentType: 'image/jpeg' })
  if (upload.error) throw upload.error
  const { error } = await supabase
    .from('pet_photos')
    .insert({ pet_id: pet.id, household_id: pet.household_id, path })
  if (error) {
    await supabase.storage.from(BUCKET).remove([path])
    throw error
  }
}

/** Remove the row, then the file (best effort: a leftover file is harmless). */
export async function deletePhoto(photo: Pick<GalleryPhoto, 'id' | 'path'>) {
  const { error } = await supabase
    .from('pet_photos')
    .delete()
    .eq('id', photo.id)
  if (error) throw error
  urlCache.delete(photo.path)
  await supabase.storage.from(BUCKET).remove([photo.path])
}

/**
 * Make a gallery photo the profile photo. The file is copied, so the profile
 * photo and the gallery photo can each be removed without affecting the other.
 */
export async function setAsProfilePhoto(
  pet: PetRef & { photo_path: string | null },
  photo: Pick<GalleryPhoto, 'path'>,
): Promise<void> {
  const path = `${pet.household_id}/${pet.id}/${Date.now()}.jpg`
  const copy = await supabase.storage.from(BUCKET).copy(photo.path, path)
  if (copy.error) throw copy.error
  const { error } = await supabase
    .from('pets')
    .update({ photo_path: path })
    .eq('id', pet.id)
  if (error) {
    await supabase.storage.from(BUCKET).remove([path])
    throw error
  }
  if (pet.photo_path)
    await supabase.storage.from(BUCKET).remove([pet.photo_path])
}

/** Paths of a pet's gallery files, read before the pet is deleted. */
export async function listPhotoPaths(petId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from('pet_photos')
    .select('path')
    .eq('pet_id', petId)
  if (error) throw error
  return data.map((row) => row.path)
}

/** Best effort: used after a pet is deleted (its rows go with it). */
export async function removePhotoFiles(paths: string[]): Promise<void> {
  if (paths.length === 0) return
  try {
    await supabase.storage.from(BUCKET).remove(paths)
  } catch {
    // Leftover files are harmless.
  }
}
