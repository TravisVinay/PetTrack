import { Link } from 'react-router'
import LoadError from '../../components/LoadError.tsx'
import { useLoad } from '../../lib/useLoad.ts'
import { useHousehold } from '../household/householdContext.ts'
import { petAge } from './petAge.ts'
import { speciesLabel } from './petForm.ts'
import PetPhoto from './PetPhoto.tsx'
import { listPets } from './petsApi.ts'

export default function PetsPage() {
  const { household } = useHousehold()
  const pets = useLoad(`pets:${household.id}`, () => listPets(household.id))
  const today = new Date()

  return (
    <section>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Pets</h1>
        <Link
          to="/pets/new"
          className="flex min-h-11 items-center rounded-lg bg-teal-700 px-4 font-semibold text-white"
        >
          Add pet
        </Link>
      </div>

      <div className="mt-4">
        {pets.status === 'loading' && (
          <p role="status" className="text-slate-500">
            Loading pets…
          </p>
        )}

        {pets.status === 'error' && (
          <LoadError message={pets.error} onRetry={pets.reload} />
        )}

        {pets.status === 'ready' && pets.data.length === 0 && (
          <p className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-slate-600">
            No pets yet. Tap <span className="font-semibold">Add pet</span> to
            create your first profile.
          </p>
        )}

        {pets.status === 'ready' && pets.data.length > 0 && (
          <ul className="space-y-3">
            {pets.data.map((pet) => {
              const age = petAge(pet.birthday, today)
              return (
                <li key={pet.id}>
                  <Link
                    to={`/pets/${pet.id}`}
                    className="flex items-center gap-4 rounded-xl border border-slate-200 p-3"
                  >
                    <PetPhoto
                      url={pet.photoUrl}
                      name={pet.name}
                      className="h-16 w-16 shrink-0 rounded-full"
                    />
                    <span className="min-w-0">
                      <span className="block truncate text-lg font-semibold">
                        {pet.name}
                      </span>
                      <span className="block truncate text-sm text-slate-600">
                        {[pet.breed ?? speciesLabel(pet.species), age]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}
