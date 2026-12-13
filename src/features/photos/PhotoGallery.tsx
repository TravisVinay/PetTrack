import { useContext, useState, type ChangeEvent } from 'react'
import { Link } from 'react-router'
import LoadError from '../../components/LoadError.tsx'
import { errorMessage } from '../../lib/errorMessage.ts'
import { useLoad } from '../../lib/useLoad.ts'
import { QuickLogContext } from '../logs/quickLogContext.ts'
import { pickImages, uploadProblem } from './gallery.ts'
import { addPhoto, listPhotos } from './photosApi.ts'

/** Photos shown before "Show all": three rows of three. */
const SHORT = 9

type Props = {
  pet: { id: string; household_id: string; name: string }
}

/** A pet's photo gallery: a grid of thumbnails and "Add photos". */
export default function PhotoGallery({ pet }: Props) {
  // Reloads when anyone in the household changes something (live sync).
  const version = useContext(QuickLogContext)?.version ?? 0
  const [added, setAdded] = useState(0)
  const photos = useLoad(
    `photos:${pet.id}`,
    () => listPhotos(pet.id),
    version + added,
  )
  const [progress, setProgress] = useState<{
    done: number
    total: number
  } | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [showAll, setShowAll] = useState(false)

  async function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const picked = pickImages(Array.from(input.files ?? []))
    input.value = '' // so picking the same photos again still fires a change
    setProblem(null)
    let failed = 0
    let lastError: unknown = null
    for (const [i, file] of picked.images.entries()) {
      setProgress({ done: i, total: picked.images.length })
      try {
        await addPhoto(pet, file)
      } catch (e) {
        failed++
        lastError = e
      }
    }
    setProgress(null)
    setAdded((n) => n + 1)
    let message = uploadProblem({ ...picked, failed })
    if (message && failed > 0 && failed === picked.images.length)
      message += ` ${errorMessage(lastError, '')}`.trimEnd()
    setProblem(message)
  }

  const list = photos.status === 'ready' ? photos.data : []
  const shown = showAll ? list : list.slice(0, SHORT)
  const busy = progress !== null

  return (
    <section aria-labelledby="photos-heading">
      <div className="flex items-center justify-between gap-3">
        <h2
          id="photos-heading"
          className="text-sm font-semibold text-slate-700"
        >
          Photos
        </h2>
        <label
          className={`flex min-h-11 cursor-pointer items-center rounded-lg px-2 text-sm font-semibold text-teal-700 has-focus-visible:ring-2 has-focus-visible:ring-teal-600/40 dark:text-teal-300 ${
            busy ? 'pointer-events-none opacity-60' : ''
          }`}
        >
          Add photos
          <input
            type="file"
            accept="image/*"
            multiple
            disabled={busy}
            onChange={handleFiles}
            className="sr-only"
          />
        </label>
      </div>

      {progress && (
        <p role="status" className="mt-1 text-sm text-slate-600">
          Adding photo {progress.done + 1} of {progress.total}…
        </p>
      )}
      {problem && (
        <p role="alert" className="mt-1 text-sm text-red-700 dark:text-red-400">
          {problem}
        </p>
      )}

      {photos.status === 'loading' && (
        <p role="status" className="mt-1 text-sm text-slate-500">
          Loading photos…
        </p>
      )}
      {photos.status === 'error' && (
        <div className="mt-2">
          <LoadError message={photos.error} onRetry={photos.reload} />
        </div>
      )}
      {photos.status === 'ready' && list.length === 0 && !busy && (
        <p className="mt-1 text-sm text-slate-500">
          No photos yet. Add some to keep a record of {pet.name} over time.
        </p>
      )}

      {shown.length > 0 && (
        <ul className="mt-2 grid grid-cols-3 gap-1.5">
          {shown.map((photo, i) => (
            <li key={photo.id}>
              <Link
                to={`/pets/${pet.id}/photos/${photo.id}`}
                className="block aspect-square overflow-hidden rounded-lg bg-slate-100"
              >
                {photo.url ? (
                  <img
                    src={photo.url}
                    alt={`Photo ${i + 1} of ${pet.name}`}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="flex h-full items-center justify-center p-1 text-center text-xs text-slate-500">
                    Photo {i + 1} (couldn’t load)
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}

      {!showAll && list.length > SHORT && (
        <button
          type="button"
          onClick={() => setShowAll(true)}
          className="mt-1 min-h-11 w-full text-sm font-semibold text-teal-700 dark:text-teal-300"
        >
          Show all {list.length} photos
        </button>
      )}
    </section>
  )
}
