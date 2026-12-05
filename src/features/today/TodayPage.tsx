import { Link } from 'react-router'
import LoadError from '../../components/LoadError.tsx'
import NextAppointment from '../appointments/NextAppointment.tsx'
import { useAppointments } from '../appointments/useAppointments.ts'
import { useLoad } from '../../lib/useLoad.ts'
import { useHousehold } from '../household/householdContext.ts'
import {
  feedingProgress,
  feedingStatus,
  progressText,
} from '../logs/careRoutine.ts'
import PetCareControls from '../logs/PetCareControls.tsx'
import TodayMedications from '../medications/TodayMedications.tsx'
import { useHouseholdMedications } from '../medications/useHouseholdMedications.ts'
import Reminders from '../reminders/Reminders.tsx'
import { reminders } from '../reminders/reminders.ts'
import {
  useLastLogs,
  useMemberName,
  useTodaysLogs,
} from '../logs/useCareData.ts'
import PetPhoto from '../pets/PetPhoto.tsx'
import { listPets } from '../pets/petsApi.ts'

export default function TodayPage() {
  const { household } = useHousehold()
  const pets = useLoad(`pets:${household.id}`, () => listPets(household.id))
  const today = useTodaysLogs()
  const last = useLastLogs()
  const nameOf = useMemberName()
  const meds = useHouseholdMedications()
  const appointments = useAppointments()
  const now = new Date()

  const todaysLogs = today.status === 'ready' ? today.data : null
  const summary =
    pets.status === 'ready' && todaysLogs
      ? progressText(feedingProgress(pets.data, todaysLogs, now))
      : null
  const reminderList =
    pets.status === 'ready'
      ? reminders({
          pets: pets.data,
          medications: meds.status === 'ready' ? meds.data : null,
          appointments:
            appointments.status === 'ready' ? appointments.data : null,
          lastLogs: last.status === 'ready' ? last.data : null,
          now,
        })
      : []

  return (
    <section>
      <h1 className="text-2xl font-semibold">Today</h1>
      <p className="text-slate-600">
        {now.toLocaleDateString(undefined, {
          weekday: 'long',
          month: 'long',
          day: 'numeric',
        })}
      </p>
      {summary && (
        <p
          role="status"
          className="mt-3 rounded-lg bg-teal-50 px-3 py-2 font-medium text-teal-900"
        >
          {summary}
        </p>
      )}
      <Reminders items={reminderList} />

      <div className="mt-4 space-y-3">
        {pets.status === 'loading' && (
          <p role="status" className="text-slate-500">
            Loading pets…
          </p>
        )}

        {pets.status === 'error' && (
          <LoadError message={pets.error} onRetry={pets.reload} />
        )}

        {today.status === 'error' && (
          <LoadError message={today.error} onRetry={today.reload} />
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
            {pets.data.map((pet) => {
              const left = todaysLogs
                ? feedingStatus(pet.id, pet.feedings, todaysLogs, now).filter(
                    (item) => !item.doneBy,
                  ).length
                : null
              return (
                <li
                  key={pet.id}
                  className="rounded-xl border border-slate-200 p-3"
                >
                  <div className="flex items-center gap-3">
                    <Link
                      to={`/pets/${pet.id}`}
                      className="flex min-w-0 flex-1 items-center gap-3"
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
                    {left !== null && pet.feedings.length > 0 && (
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
                          left === 0
                            ? 'bg-teal-100 text-teal-900'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {left === 0 ? 'All fed' : `${left} left`}
                      </span>
                    )}
                  </div>
                  <div className="mt-3">
                    <PetCareControls
                      pet={pet}
                      todaysLogs={todaysLogs}
                      nameOf={nameOf}
                      lastLogs={last.status === 'ready' ? last.data : null}
                    />
                  </div>
                </li>
              )
            })}
          </ul>
        )}

        {pets.status === 'ready' && pets.data.length > 0 && (
          <>
            <TodayMedications pets={pets.data} meds={meds} />
            <NextAppointment pets={pets.data} appointments={appointments} />
          </>
        )}
      </div>
    </section>
  )
}
