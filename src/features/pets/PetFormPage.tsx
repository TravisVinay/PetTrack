import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import LoadError from '../../components/LoadError.tsx'
import { useLoad } from '../../lib/useLoad.ts'
import { useHousehold } from '../household/householdContext.ts'
import { toDateOnly } from './petAge.ts'
import {
  PET_NAME_MAX,
  SEXES,
  SPECIES,
  emptyPetForm,
  petToFormValues,
  toPetFields,
  validatePetForm,
  type PetFormErrors,
  type PetFormValues,
} from './petForm.ts'
import PetPhoto from './PetPhoto.tsx'
import {
  createPet,
  getPet,
  updatePet,
  type Pet,
  type PhotoChange,
} from './petsApi.ts'

const MAX_ORIGINAL_BYTES = 25 * 1024 * 1024

const inputClass =
  'mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base ' +
  'focus:border-teal-600 focus:ring-2 focus:ring-teal-600/30 focus:outline-none'
const labelClass = 'block text-sm font-medium text-slate-700'

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null
  return (
    <p id={id} className="mt-1 text-sm text-red-700">
      {message}
    </p>
  )
}

/** The add/edit form. `pet` is null when adding. */
function PetForm({ pet }: { pet: Pet | null }) {
  const { household } = useHousehold()
  const navigate = useNavigate()
  const [values, setValues] = useState<PetFormValues>(
    pet ? petToFormValues(pet) : emptyPetForm,
  )
  const [errors, setErrors] = useState<PetFormErrors>({})
  const [newPhoto, setNewPhoto] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [photoRemoved, setPhotoRemoved] = useState(false)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  // Free the preview image when it is replaced or the form closes.
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  function set<K extends keyof PetFormValues>(key: K, value: PetFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }))
  }

  function handlePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setPhotoError('Choose a photo (an image file).')
      return
    }
    if (file.size > MAX_ORIGINAL_BYTES) {
      setPhotoError('That photo is too large. Choose one under 25 MB.')
      return
    }
    setPhotoError(null)
    setNewPhoto(file)
    setPreviewUrl(URL.createObjectURL(file))
    setPhotoRemoved(false)
  }

  function handleRemovePhoto() {
    setNewPhoto(null)
    setPreviewUrl(null)
    setPhotoRemoved(true)
    setPhotoError(null)
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const found = validatePetForm(values, new Date())
    setErrors(found)
    setSubmitError(null)
    if (Object.keys(found).length > 0) return

    setBusy(true)
    try {
      const fields = toPetFields(values)
      if (pet) {
        const photo: PhotoChange = newPhoto
          ? { kind: 'replace', file: newPhoto }
          : photoRemoved
            ? { kind: 'remove' }
            : { kind: 'keep' }
        await updatePet(pet, fields, photo)
        navigate(`/pets/${pet.id}`, { replace: true })
      } else {
        const id = await createPet(household.id, fields, newPhoto)
        navigate(`/pets/${id}`, { replace: true })
      }
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : 'Could not save.')
      setBusy(false)
    }
  }

  const shownPhoto =
    previewUrl ?? (photoRemoved ? null : (pet?.photoUrl ?? null))
  const sexKnown = values.sex === 'male' || values.sex === 'female'

  return (
    <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
      <div className="flex items-center gap-4">
        <PetPhoto
          url={shownPhoto}
          name={values.name.trim() || 'your pet'}
          className="h-24 w-24 shrink-0 rounded-2xl"
        />
        <div className="space-y-2">
          <label className="flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-slate-300 px-4 font-medium text-slate-700 focus-within:ring-2 focus-within:ring-teal-600/40">
            {shownPhoto ? 'Change photo' : 'Add photo'}
            <input
              type="file"
              accept="image/*"
              onChange={handlePhoto}
              className="sr-only"
            />
          </label>
          {shownPhoto && (
            <button
              type="button"
              onClick={handleRemovePhoto}
              className="block text-sm font-medium text-red-700 underline"
            >
              Remove photo
            </button>
          )}
        </div>
      </div>
      {photoError && (
        <p role="alert" className="text-sm text-red-700">
          {photoError}
        </p>
      )}

      <div>
        <label className={labelClass}>
          Name
          <input
            type="text"
            maxLength={PET_NAME_MAX}
            value={values.name}
            onChange={(e) => set('name', e.target.value)}
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={errors.name ? 'pet-name-error' : undefined}
            className={inputClass}
          />
        </label>
        <FieldError id="pet-name-error" message={errors.name} />
      </div>

      <div>
        <label className={labelClass}>
          Species
          <select
            value={values.species}
            onChange={(e) => set('species', e.target.value)}
            aria-invalid={errors.species ? true : undefined}
            aria-describedby={errors.species ? 'pet-species-error' : undefined}
            className={inputClass}
          >
            <option value="">Choose…</option>
            {SPECIES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <FieldError id="pet-species-error" message={errors.species} />
      </div>

      <label className={labelClass}>
        Breed <span className="font-normal text-slate-500">(optional)</span>
        <input
          type="text"
          value={values.breed}
          onChange={(e) => set('breed', e.target.value)}
          className={inputClass}
        />
      </label>

      <div>
        <label className={labelClass}>
          Sex
          <select
            value={values.sex}
            onChange={(e) => set('sex', e.target.value)}
            className={inputClass}
          >
            {SEXES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        {sexKnown && (
          <label className="mt-2 flex min-h-11 items-center gap-3 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={values.neutered}
              onChange={(e) => set('neutered', e.target.checked)}
              className="h-5 w-5 accent-teal-700"
            />
            {values.sex === 'male' ? 'Neutered' : 'Spayed'}
          </label>
        )}
      </div>

      <div>
        <label className={labelClass}>
          Birthday{' '}
          <span className="font-normal text-slate-500">
            (optional, a best guess is fine)
          </span>
          <input
            type="date"
            max={toDateOnly(new Date())}
            value={values.birthday}
            onChange={(e) => set('birthday', e.target.value)}
            aria-invalid={errors.birthday ? true : undefined}
            aria-describedby={
              errors.birthday ? 'pet-birthday-error' : undefined
            }
            className={inputClass}
          />
        </label>
        <FieldError id="pet-birthday-error" message={errors.birthday} />
      </div>

      <div>
        <label className={labelClass}>
          Weight in pounds{' '}
          <span className="font-normal text-slate-500">(optional)</span>
          <input
            type="text"
            inputMode="decimal"
            value={values.weightLb}
            onChange={(e) => set('weightLb', e.target.value)}
            aria-invalid={errors.weightLb ? true : undefined}
            aria-describedby={errors.weightLb ? 'pet-weight-error' : undefined}
            className={inputClass}
          />
        </label>
        <FieldError id="pet-weight-error" message={errors.weightLb} />
      </div>

      <label className={labelClass}>
        Notes <span className="font-normal text-slate-500">(optional)</span>
        <textarea
          rows={3}
          value={values.notes}
          onChange={(e) => set('notes', e.target.value)}
          placeholder="Allergies, quirks, feeding instructions…"
          className={inputClass}
        />
      </label>

      {submitError && (
        <p
          role="alert"
          className="rounded-lg bg-red-50 p-3 text-sm text-red-800"
        >
          {submitError}
        </p>
      )}

      <div className="flex gap-3 pb-2">
        <Link
          to={pet ? `/pets/${pet.id}` : '/pets'}
          className="flex min-h-12 flex-1 items-center justify-center rounded-lg border border-slate-300 px-4 font-medium text-slate-700"
        >
          Cancel
        </Link>
        <button
          type="submit"
          disabled={busy}
          className="min-h-12 flex-1 rounded-lg bg-teal-700 px-4 font-semibold text-white disabled:opacity-60"
        >
          {busy ? 'Saving…' : pet ? 'Save changes' : 'Add pet'}
        </button>
      </div>
    </form>
  )
}

function EditPet({ petId }: { petId: string }) {
  const pet = useLoad(`pet:${petId}`, () => getPet(petId))

  if (pet.status === 'loading') {
    return (
      <p role="status" className="mt-3 text-slate-500">
        Loading…
      </p>
    )
  }
  if (pet.status === 'error') {
    return (
      <div className="mt-3">
        <LoadError message={pet.error} onRetry={pet.reload} />
      </div>
    )
  }
  if (!pet.data) {
    return (
      <p className="mt-3 text-slate-600">
        This pet doesn't exist or has been removed.
      </p>
    )
  }
  return <PetForm pet={pet.data} />
}

/** Handles both /pets/new and /pets/:petId/edit. */
export default function PetFormPage() {
  const { petId } = useParams()

  return (
    <section>
      <h1 className="text-2xl font-semibold">
        {petId ? 'Edit pet' : 'Add a pet'}
      </h1>
      {petId ? <EditPet petId={petId} /> : <PetForm pet={null} />}
    </section>
  )
}
