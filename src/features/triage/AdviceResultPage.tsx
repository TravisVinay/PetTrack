import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useLoad } from '../../lib/useLoad.ts'
import { telHref } from '../clinic/clinic.ts'
import { CallClinicLink } from '../clinic/ClinicSection.tsx'
import { cachedClinic, getClinic } from '../clinic/clinicApi.ts'
import { useHousehold } from '../household/householdContext.ts'
import { cachedPets } from '../pets/petsApi.ts'
import { EMERGENCY_VET_SEARCH_URL } from './emergency.ts'
import { rememberedCheck, type SymptomInput } from './symptomCheck.ts'
import { describeAnswers } from './symptoms.ts'
import { saveMessage, useSaveCheck } from './useSaveCheck.ts'

/**
 * /health/check/result?check=<id>: the answer to a check with no red flags.
 * Until the guided triage questions (task 019) exist this is always "call your vet for
 * advice", never anything less urgent.
 */
export default function AdviceResultPage() {
  const [search] = useSearchParams()
  const { household } = useHousehold()
  const checkId = search.get('check') ?? ''
  const row = useMemo(() => rememberedCheck(checkId), [checkId])
  const input = row?.input as SymptomInput | undefined

  const fresh = useLoad(`clinic:${household.id}`, () => getClinic(household.id))
  const clinic =
    fresh.status === 'ready' ? fresh.data : cachedClinic(household.id)
  const canCall = Boolean(clinic && telHref(clinic.vet_clinic_phone))

  const petName =
    input?.context?.pet.name ??
    cachedPets(household.id)?.find((p) => p.id === row?.pet_id)?.name ??
    'Your pet'

  // Only checks for a known pet can be saved (the table needs one).
  const toSave = useMemo(() => (row?.pet_id ? row : null), [row])
  const saved = useSaveCheck(toSave)

  const lines = input ? describeAnswers(input.answers) : []
  const highlights = input?.context?.highlights ?? []
  const pet = input?.context?.pet
  const about = pet
    ? [pet.name, pet.breed ?? pet.species, pet.age].filter(Boolean).join(', ')
    : null

  return (
    <section>
      <div className="-mx-4 -mt-4 bg-amber-100 px-4 py-4 text-amber-950">
        <h1 className="text-2xl font-bold">Call your vet for advice</h1>
        <p className="mt-1">
          Tell them what’s happening with {petName}. They’ll say whether it
          needs a visit, and how soon.
        </p>
      </div>

      <div className="mt-4 space-y-3">
        {clinic && canCall ? (
          <CallClinicLink clinic={clinic} />
        ) : (
          <a
            href={EMERGENCY_VET_SEARCH_URL}
            target="_blank"
            rel="noreferrer"
            className="flex min-h-12 items-center justify-center rounded-lg bg-teal-700 px-4 py-2 text-center font-semibold text-white"
          >
            Find a vet near you
          </a>
        )}

        <div className="rounded-xl border border-red-200 bg-red-50 p-3">
          <p className="text-sm text-red-900">
            If it gets worse, or you see any emergency sign (trouble breathing,
            collapse, a seizure, pale gums…), get help now.
          </p>
          <Link
            to={`/health/check${row?.pet_id ? `?pet=${row.pet_id}` : ''}`}
            className="mt-2 flex min-h-11 items-center justify-center rounded-lg border-2 border-red-700 px-4 font-semibold text-red-800"
          >
            Check the emergency signs
          </Link>
        </div>

        {(lines.length > 0 || highlights.length > 0) && (
          <div className="rounded-xl border border-slate-200 p-3">
            <h2 className="font-semibold">What to tell your vet</h2>
            {about && <p className="mt-1 text-sm text-slate-700">{about}</p>}
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-800">
              {lines.map((line) => (
                <li key={line}>{line}</li>
              ))}
              {highlights.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        )}

        <p className="rounded-lg bg-slate-100 p-3 text-sm font-medium text-slate-800">
          This isn’t a diagnosis. When in doubt, call your vet.
        </p>

        {row && (
          <p role="status" className="text-xs text-slate-500">
            {saveMessage(saved, petName)}
          </p>
        )}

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
