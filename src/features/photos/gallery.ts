/** Pure gallery logic: picking files, upload messages, moving between photos. */

/** At most this many photos are uploaded from one pick, to keep it quick on a phone. */
export const MAX_PER_UPLOAD = 20

/** Keep image files only, up to MAX_PER_UPLOAD. */
export function pickImages<T extends { type: string }>(
  files: readonly T[],
): { images: T[]; skippedNonImages: number; overLimit: number } {
  const all = files.filter((f) => f.type.startsWith('image/'))
  return {
    images: all.slice(0, MAX_PER_UPLOAD),
    skippedNonImages: files.length - all.length,
    overLimit: Math.max(0, all.length - MAX_PER_UPLOAD),
  }
}

function photos(n: number) {
  return n === 1 ? '1 photo' : `${n} photos`
}

/** What to tell the person after an upload, or null when all went well. */
export function uploadProblem(result: {
  failed: number
  skippedNonImages: number
  overLimit: number
}): string | null {
  const parts: string[] = []
  if (result.failed > 0)
    parts.push(`${photos(result.failed)} couldn’t be uploaded.`)
  if (result.skippedNonImages > 0)
    parts.push(
      result.skippedNonImages === 1
        ? '1 file wasn’t a photo and was skipped.'
        : `${result.skippedNonImages} files weren’t photos and were skipped.`,
    )
  if (result.overLimit > 0)
    parts.push(
      `Only ${MAX_PER_UPLOAD} photos can be added at once; ${photos(result.overLimit)} left out.`,
    )
  return parts.length ? parts.join(' ') : null
}

/** Position of a photo in the gallery and its neighbours, or null if it's gone. */
export function photoPosition<T extends { id: string }>(
  list: readonly T[],
  id: string,
): { index: number; prev: T | null; next: T | null } | null {
  const index = list.findIndex((p) => p.id === id)
  if (index === -1) return null
  return {
    index,
    prev: list[index - 1] ?? null,
    next: list[index + 1] ?? null,
  }
}

/** Where to go after deleting a photo: the next one, else the previous, else none. */
export function afterDelete<T extends { id: string }>(
  list: readonly T[],
  id: string,
): T | null {
  const pos = photoPosition(list, id)
  if (!pos) return null
  return pos.next ?? pos.prev
}

export type SignedUrl = { url: string; expiresAt: number }

/** Links are reused only with at least this long left, so a page left open still works. */
export const MIN_URL_LIFE_MS = 15 * 60 * 1000

export function reuseSignedUrl(
  cached: SignedUrl | undefined,
  now: number,
): string | null {
  return cached && cached.expiresAt - now >= MIN_URL_LIFE_MS ? cached.url : null
}
