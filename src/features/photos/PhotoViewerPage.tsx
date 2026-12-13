import { useEffect, useEffectEvent, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { usePageChange } from '../../components/usePageChange.ts'
import { errorMessage } from '../../lib/errorMessage.ts'
import { useLoad } from '../../lib/useLoad.ts'
import { getPet } from '../pets/petsApi.ts'
import { afterDelete, photoPosition } from './gallery.ts'
import { deletePhoto, listPhotos, setAsProfilePhoto } from './photosApi.ts'

const barButton =
  'flex min-h-11 items-center justify-center rounded-lg px-3 font-semibold disabled:opacity-40'

/** One gallery photo, full screen: previous / next, delete, set as profile photo. */
export default function PhotoViewerPage() {
  const { petId = '', photoId = '' } = useParams()
  const navigate = useNavigate()
  const main = usePageChange()
  const [version, setVersion] = useState(0)
  const data = useLoad(
    `viewer:${petId}`,
    async () => {
      const [pet, photos] = await Promise.all([
        getPet(petId),
        listPhotos(petId),
      ])
      return { pet, photos }
    },
    version,
  )
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{
    text: string
    isError: boolean
  } | null>(null)

  const petUrl = `/pets/${petId}`
  const pet = data.status === 'ready' ? data.data.pet : null
  const photos = data.status === 'ready' ? data.data.photos : []
  const pos = photoPosition(photos, photoId)
  const photo = pos ? photos[pos.index] : null
  const name = pet?.name ?? 'your pet'

  function go(id: string | undefined) {
    if (!id) return
    setConfirming(false)
    setMessage(null)
    navigate(`${petUrl}/photos/${id}`, { replace: true })
  }

  // Arrow keys move between photos wherever focus is (it can land on the page
  // itself when the Next or Prev button becomes disabled).
  const onKey = useEffectEvent((event: globalThis.KeyboardEvent) => {
    if (event.key === 'ArrowLeft') go(pos?.prev?.id)
    else if (event.key === 'ArrowRight') go(pos?.next?.id)
  })
  useEffect(() => {
    const listener = (event: globalThis.KeyboardEvent) => onKey(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])

  async function handleDelete() {
    if (!photo) return
    setBusy(true)
    setMessage(null)
    try {
      await deletePhoto(photo)
      const next = afterDelete(photos, photo.id)
      setConfirming(false)
      if (next) {
        setVersion((n) => n + 1)
        navigate(`${petUrl}/photos/${next.id}`, { replace: true })
      } else {
        navigate(petUrl, { replace: true })
      }
    } catch (e) {
      setMessage({
        text: errorMessage(e, 'Could not delete the photo.'),
        isError: true,
      })
    } finally {
      setBusy(false)
    }
  }

  async function handleSetProfile() {
    if (!photo || !pet) return
    setBusy(true)
    setMessage(null)
    try {
      await setAsProfilePhoto(pet, photo)
      setMessage({
        text: `This is now ${pet.name}’s profile photo.`,
        isError: false,
      })
      setVersion((n) => n + 1) // picks up the pet's new photo_path
    } catch (e) {
      setMessage({
        text: errorMessage(e, 'Could not change the profile photo.'),
        isError: true,
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <main
      ref={main}
      className="fixed inset-0 z-20 flex flex-col bg-black pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-white"
    >
      <div className="flex items-center justify-between gap-3 px-2 py-1">
        <Link to={petUrl} replace className={`${barButton} font-medium`}>
          ← Back
        </Link>
        <h1 tabIndex={-1} className="text-sm font-medium text-white/80">
          {pos
            ? `Photo ${pos.index + 1} of ${photos.length} · ${name}`
            : `Photos of ${name}`}
        </h1>
        <span className="w-16" aria-hidden="true" />
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center">
        {data.status === 'loading' && <p role="status">Loading…</p>}
        {data.status === 'error' && (
          <div className="px-6 text-center">
            <p role="alert">Couldn’t load this photo. {data.error}</p>
            <button
              type="button"
              onClick={data.reload}
              className={`${barButton} mx-auto mt-3 border border-white/60`}
            >
              Try again
            </button>
          </div>
        )}
        {data.status === 'ready' && !photo && (
          <p className="px-6 text-center">This photo has been removed.</p>
        )}
        {photo &&
          (photo.url ? (
            <img
              src={photo.url}
              alt={`Photo ${pos!.index + 1} of ${name}`}
              className="max-h-full max-w-full object-contain"
            />
          ) : (
            <p className="px-6 text-center">This photo couldn’t be loaded.</p>
          ))}
      </div>

      {photo && (
        <div className="space-y-2 px-3 py-2">
          {message && (
            <p
              role={message.isError ? 'alert' : 'status'}
              className={`rounded-lg px-3 py-2 text-sm ${message.isError ? 'bg-red-700' : 'bg-white/15'}`}
            >
              {message.text}
            </p>
          )}

          {confirming ? (
            <div className="rounded-lg bg-white/10 p-3">
              <p className="text-sm">
                Delete this photo for everyone in the household? It can’t be
                undone.
              </p>
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirming(false)}
                  className={`${barButton} flex-1 border border-white/60 font-medium`}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleDelete}
                  className={`${barButton} flex-1 bg-red-700`}
                >
                  {busy ? 'Deleting…' : 'Yes, delete'}
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-2">
              <button
                type="button"
                disabled={!pos?.prev}
                onClick={() => go(pos?.prev?.id)}
                aria-label="Previous photo"
                className={barButton}
              >
                ‹ Prev
              </button>
              <button
                type="button"
                disabled={busy || !pet}
                onClick={handleSetProfile}
                className={`${barButton} col-span-2 bg-teal-700 text-sm`}
              >
                Set as profile photo
              </button>
              <button
                type="button"
                disabled={!pos?.next}
                onClick={() => go(pos?.next?.id)}
                aria-label="Next photo"
                className={barButton}
              >
                Next ›
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirming(true)}
                className={`${barButton} col-span-4 border border-white/40 font-medium text-red-400`}
              >
                Delete photo
              </button>
            </div>
          )}
        </div>
      )}
    </main>
  )
}
