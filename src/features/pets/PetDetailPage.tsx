import { errorMessage } from '../../lib/errorMessage.ts'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import LoadError from '../../components/LoadError.tsx'
import { useLoad } from '../../lib/useLoad.ts'
import MedicationsSection from '../medications/MedicationsSection.tsx'
import CheckHistory from '../triage/CheckHistory.tsx'
import WeightSection from '../weights/WeightSection.tsx'
import PhotoGallery from '../photos/PhotoGallery.tsx'
import PetCareControls from '../logs/PetCareControls.tsx'
import RecentActivity from '../logs/RecentActivity.tsx'
import {
  useLastLogs,
  useMemberName,
  useTodaysLogs,
} from '../logs/useCareData.ts'
import { parseDateOnly, petAge } from './petAge.ts'
import { formatWeight, sexLabel, speciesLabel } from './petForm.ts'
import PetPhoto from './PetPhoto.tsx'
import { deletePet, getPet, type Pet } from './petsApi.ts'

function formatBirthday(birthday: string): string {
  const date = parseDateOnly(birthday)
  if (!date) return birthday
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

function BackLink() {
  return (
    <Link
      to="/pets"
      className="text-sm font-medium text-teal-700 dark:text-teal-300"
    >
      ← All pets
    </Link>
  )
}

function PetDetails({ pet, onChanged }: { pet: Pet; onChanged: () => void }) {
  const navigate = useNavigate()
  const today = useTodaysLogs()
  const last = useLastLogs()
  const nameOf = useMemberName()
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const age = petAge(pet.birthday, new Date())
  const sex = sexLabel(pet.sex, pet.neutered)
  const rows: [string, string | null][] = [
    ['Species', speciesLabel(pet.species)],
    ['Breed', pet.breed],
    ['Sex', sex],
    ['Birthday', pet.birthday ? formatBirthday(pet.birthday) : null],
    ['Age', age],
    ['Weight', pet.weight_kg === null ? null : formatWeight(pet.weight_kg)],
  ]

  async function handleRemove() {
    setBusy(true)
    setError(null)
    try {
      await deletePet(pet)
      navigate('/pets', { replace: true })
    } catch (e) {
      setError(errorMessage(e, 'Could not remove this pet.'))
      setBusy(false)
    }
  }

  return (
    <>
      <div className="mt-3 flex items-center gap-4">
        <PetPhoto
          url={pet.photoUrl}
          name={pet.name}
          className="h-28 w-28 shrink-0 rounded-2xl"
        />
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold break-words">{pet.name}</h1>
          <p className="text-slate-600">
            {[pet.breed ?? speciesLabel(pet.species), age]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
      </div>

      <Link
        to={`/health/check?pet=${pet.id}`}
        className="mt-4 flex min-h-12 items-center justify-center rounded-lg border-2 border-red-700 dark:border-red-500 px-4 font-semibold text-red-800"
      >
        Something’s wrong with {pet.name}?
      </Link>

      <div className="mt-5">
        <h2 className="mb-2 text-sm font-semibold text-slate-700">Today</h2>
        <PetCareControls
          pet={pet}
          todaysLogs={today.status === 'ready' ? today.data : null}
          nameOf={nameOf}
          lastLogs={last.status === 'ready' ? last.data : null}
        />
      </div>

      <div className="mt-5">
        <MedicationsSection petId={pet.id} />
        <Link
          to={`/health/appointments/new?pet=${pet.id}`}
          className="mt-2 flex min-h-11 items-center px-1 text-sm font-semibold text-teal-700 dark:text-teal-300"
        >
          + Add a vet visit for {pet.name}
        </Link>
      </div>

      <div className="mt-5">
        <CheckHistory petId={pet.id} />
      </div>

      <div className="mt-5">
        <WeightSection pet={pet} onChanged={onChanged} />
      </div>

      <div className="mt-5">
        <PhotoGallery pet={pet} />
      </div>

      <div className="mt-5">
        <RecentActivity petId={pet.id} nameOf={nameOf} />
      </div>

      <h2 className="mt-5 text-sm font-semibold text-slate-700">About</h2>
      <dl className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200">
        {rows
          .filter(([, value]) => value)
          .map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4 px-3 py-2.5">
              <dt className="text-slate-600">{label}</dt>
              <dd className="text-right font-medium">{value}</dd>
            </div>
          ))}
      </dl>

      {pet.notes && (
        <div className="mt-4">
          <h2 className="text-sm font-semibold text-slate-700">Notes</h2>
          <p className="mt-1 whitespace-pre-wrap text-slate-800">{pet.notes}</p>
        </div>
      )}

      <Link
        to={`/pets/${pet.id}/edit`}
        className="mt-6 flex min-h-12 items-center justify-center rounded-lg bg-teal-700 px-4 font-semibold text-white"
      >
        Edit
      </Link>

      {error && (
        <p
          role="alert"
          className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800"
        >
          {error}
        </p>
      )}

      {confirming ? (
        <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3">
          <p className="text-sm text-red-900">
            Remove {pet.name}? This also deletes their logs, medications,
            appointments and photos for everyone in the household. It can't be
            undone.
          </p>
          <div className="mt-3 flex gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirming(false)}
              className="min-h-11 flex-1 rounded-lg border border-slate-300 bg-surface px-4 font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleRemove}
              className="min-h-11 flex-1 rounded-lg bg-red-700 px-4 font-semibold text-white disabled:opacity-60"
            >
              Yes, remove
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="mt-3 min-h-12 w-full rounded-lg border border-red-300 px-4 font-medium text-red-700 dark:text-red-400"
        >
          Remove pet
        </button>
      )}
    </>
  )
}

export default function PetDetailPage() {
  const { petId = '' } = useParams()
  const pet = useLoad(`pet:${petId}`, () => getPet(petId))

  return (
    <section>
      <BackLink />
      {pet.status === 'loading' && (
        <p role="status" className="mt-3 text-slate-500">
          Loading…
        </p>
      )}
      {pet.status === 'error' && (
        <div className="mt-3">
          <LoadError message={pet.error} onRetry={pet.reload} />
        </div>
      )}
      {pet.status === 'ready' && !pet.data && (
        <p className="mt-3 text-slate-600">
          This pet doesn't exist or has been removed.
        </p>
      )}
      {pet.status === 'ready' && pet.data && (
        <PetDetails pet={pet.data} onChanged={pet.reload} />
      )}
    </section>
  )
}
