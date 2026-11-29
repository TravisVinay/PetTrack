import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useLoad } from '../../lib/useLoad.ts'
import { telHref } from '../clinic/clinic.ts'
import { CallClinicLink } from '../clinic/ClinicSection.tsx'
import { cachedClinic, getClinic } from '../clinic/clinicApi.ts'
import { useHousehold } from '../household/householdContext.ts'
import { cachedPets } from '../pets/petsApi.ts'
import {
  EMERGENCY_VET_SEARCH_URL,
  POISON_HOTLINES,
  emergencyCheck,
  readEmergencyParams,
  showPoisonHotlines,
} from './emergency.ts'
import { flushChecks, isPending, queueCheck } from './pendingChecks.ts'
import { sendCheck } from './symptomChecksApi.ts'

type SaveState = 'saving' | 'saved' | 'offline' | 'not_saved'

/**
 * Writes the check to this device straight away, then tries to send it.
 * Never holds up the screen.
 */
function useSaveCheck(
  check: ReturnType<typeof emergencyCheck> | null,
): SaveState {
  const [state, setState] = useState<SaveState>('saving')

  useEffect(() => {
    if (!check) return
    queueCheck(check)
    let active = true
    flushChecks(sendCheck).then(() => {
      if (active) setState(isPending(check.id) ? 'offline' : 'saved')
    })
    return () => {
      active = false
    }
  }, [check])

  return check ? state : 'not_saved'
}

const buttonClass =
  'flex min-h-12 items-center justify-center rounded-lg px-4 py-2 text-center font-semibold break-words'

/** /health/check/emergency?check=&pet=&flags=&toxins= */
export default function EmergencyPage() {
  const [search] = useSearchParams()
  const { household } = useHousehold()
  const { checkId, petId, result } = useMemo(
    () => readEmergencyParams(search),
    [search],
  )

  // The vet's number as last saved on this phone, refreshed if online.
  const fresh = useLoad(`clinic:${household.id}`, () => getClinic(household.id))
  const clinic =
    fresh.status === 'ready' ? fresh.data : cachedClinic(household.id)
  const canCall = Boolean(clinic && telHref(clinic.vet_clinic_phone))

  const pet = petId
    ? (cachedPets(household.id) ?? []).find((p) => p.id === petId)
    : undefined
  const petName = pet?.name ?? 'Your pet'

  const [seenAt] = useState(() => new Date())
  const check = useMemo(
    () =>
      checkId && petId
        ? emergencyCheck({
            id: checkId,
            petId,
            householdId: household.id,
            result,
            now: seenAt,
          })
        : null,
    [checkId, petId, household.id, result, seenAt],
  )
  const saved = useSaveCheck(check)
  const poison = showPoisonHotlines(result)

  return (
    <section>
      <div className="-mx-4 -mt-4 bg-red-700 px-4 py-4 text-white">
        <h1 className="text-2xl font-bold">Get help now</h1>
        <p className="mt-1">
          {petName} needs to see a vet now. Call ahead so they can get ready for
          you.
        </p>
      </div>

      <div className="mt-4 space-y-3">
        {clinic && canCall && <CallClinicLink clinic={clinic} urgent />}
        {!canCall && (
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
            No vet phone number is saved on this phone. Find the nearest
            emergency vet below.
          </p>
        )}

        <div className="rounded-xl border border-slate-200 p-3">
          <h2 className="font-semibold">Vet closed or not answering?</h2>
          <p className="mt-1 text-sm text-slate-700">
            Go to the nearest emergency vet. They’re open nights and weekends.
            Call on the way if you can.
          </p>
          <a
            href={EMERGENCY_VET_SEARCH_URL}
            target="_blank"
            rel="noreferrer"
            className={`${buttonClass} mt-3 ${
              canCall
                ? 'border-2 border-red-700 text-red-800'
                : 'min-h-14 bg-red-700 text-lg text-white'
            }`}
          >
            Find an emergency vet near you
          </a>
        </div>

        {poison && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-3">
            <h2 className="font-semibold text-red-900">Possible poisoning</h2>
            {result.toxins.length > 0 && (
              <p className="mt-1 text-sm text-red-900">
                {result.toxins.map((t) => t.label).join(', ')}
              </p>
            )}
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-800">
              <li>
                Don’t make your pet vomit unless a vet or the hotline tells you
                to.
              </li>
              <li>Bring the packaging or what’s left of it with you.</li>
            </ul>
            <p className="mt-3 text-sm font-medium text-slate-800">
              Pet poison hotlines:
            </p>
            <ul className="mt-2 space-y-2">
              {POISON_HOTLINES.map((line) => (
                <li key={line.name}>
                  <a
                    href={line.tel}
                    className={`${buttonClass} flex-col border border-red-300 bg-white text-red-900`}
                  >
                    <span>
                      Call {line.name} · {line.phone}
                    </span>
                    <span className="text-xs font-normal text-slate-600">
                      {line.note}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}

        {result.flags.length > 0 && (
          <div>
            <h2 className="font-semibold">Why this is urgent</h2>
            <ul className="mt-2 space-y-2">
              {result.flags.map((flag) => (
                <li
                  key={flag.id}
                  className="rounded-lg border border-slate-200 p-3"
                >
                  <p className="font-medium">{flag.label}</p>
                  <p className="mt-0.5 text-sm text-slate-700">{flag.why}</p>
                </li>
              ))}
            </ul>
          </div>
        )}

        <p className="rounded-lg bg-slate-100 p-3 text-sm font-medium text-slate-800">
          This isn’t a diagnosis. When in doubt, call your vet.
        </p>

        <p role="status" className="text-xs text-slate-500">
          {saved === 'saving' && 'Saving to the health history…'}
          {saved === 'saved' && `Saved to ${petName}’s health history.`}
          {saved === 'offline' &&
            'Not saved yet: no connection. It will be saved when you’re back online.'}
          {saved === 'not_saved' && 'No pet was chosen, so this isn’t saved.'}
        </p>

        <Link
          to="/health"
          className="flex min-h-11 items-center text-sm font-medium text-teal-700"
        >
          ← Back to Health
        </Link>
      </div>
    </section>
  )
}
