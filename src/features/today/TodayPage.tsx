import { Link } from 'react-router'
import LoadError from '../../components/LoadError.tsx'
import { useLoad } from '../../lib/useLoad.ts'
import { useHousehold } from '../household/householdContext.ts'
import PetCareControls from '../logs/PetCareControls.tsx'
import { useMemberName, useTodaysLogs } from '../logs/useCareData.ts'
import PetPhoto from '../pets/PetPhoto.tsx'
import { listPets } from '../pets/petsApi.ts'

export default function TodayPage() {
  const { household } = useHousehold()
  const pets = useLoad(`pets:${household.id}`, () => listPets(household.id))
  const today = useTodaysLogs()
  const nameOf = useMemberName()

  return (
    <section>
      <h1 className="text-2xl font-semibold">Today</h1>
      <p className="mt-1 text-slate-600">
        Check things off as you do them. Everyone in the household sees it.
      </p>

      <div className="mt-4">
        {pets.status === 'loading' && (
          <p role="status" className="text-slate-500">
            Loading pets…
          </p>
        )}

        {pets.status === 'error' && (
          <LoadError message={pets.error} onRetry={pets.reload} />
        )}

        {today.status === 'error' && (
          <div className="mb-3">
            <LoadError message={today.error} onRetry={today.reload} />
          </div>
        )}

        {pets.status === 'ready' && pets.data.length === 0 && (
          <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center">
            <p className="text-slate-600">Add a pet to start logging care.</p>
            <Link
              to="/pets/new"
              className="mt-3 inline-flex min-h-11 items-center rounded-lg bg-teal-700 px-4 font-semibold text-white"
            >
              Add pet
            </Link>
          </div>
        )}

        {pets.status === 'ready' && pets.data.length > 0 && (
          <ul className="space-y-3">
            {pets.data.map((pet) => (
              <li
                key={pet.id}
                className="rounded-xl border border-slate-200 p-3"
              >
                <Link
                  to={`/pets/${pet.id}`}
                  className="flex items-center gap-3"
                >
                  <PetPhoto
                    url={pet.photoUrl}
                    name={pet.name}
                    className="h-11 w-11 shrink-0 rounded-full"
                  />
                  <span className="truncate text-lg font-semibold">
                    {pet.name}
                  </span>
                </Link>
                <div className="mt-3">
                  <PetCareControls
                    pet={pet}
                    todaysLogs={today.status === 'ready' ? today.data : null}
                    nameOf={nameOf}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
