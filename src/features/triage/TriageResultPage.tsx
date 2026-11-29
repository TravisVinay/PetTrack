import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useLoad } from '../../lib/useLoad.ts'
import { telHref } from '../clinic/clinic.ts'
import { CallClinicLink } from '../clinic/ClinicSection.tsx'
import { cachedClinic, getClinic } from '../clinic/clinicApi.ts'
import { useHousehold } from '../household/householdContext.ts'
import { cachedPets } from '../pets/petsApi.ts'
import { EMERGENCY_VET_SEARCH_URL } from './emergency.ts'
import {
  rememberedCheck,
  type SymptomInput,
  type Urgency,
} from './symptomCheck.ts'
import { describeAnswers } from './symptoms.ts'
import type { TriageResult } from './triageRules.ts'
import { saveMessage, useSaveCheck } from './useSaveCheck.ts'

type Banner = { title: string; text: (pet: string) => string; tone: string }

const BANNERS: Record<Exclude<Urgency, 'emergency'>, Banner> = {
  vet_24h: {
    title: 'See a vet within 24 hours',
    text: (pet) =>
      `Call your vet today and book a visit for ${pet}. If they can’t see ${pet} within a day, go to an emergency vet.`,
    tone: 'bg-orange-200 text-orange-950',
  },
  call_vet: {
    title: 'Call your vet for advice',
    text: (pet) =>
      `Tell them what’s happening with ${pet}. They’ll say whether it needs a visit, and how soon.`,
    tone: 'bg-amber-100 text-amber-950',
  },
  monitor: {
    title: 'Watch closely at home',
    text: (pet) =>
      `From your answers, this can usually be watched at home for now. Call your vet if anything below happens, if ${pet} isn’t better in a day or two, or if you’re worried.`,
    tone: 'bg-sky-100 text-sky-950',
  },
}

function List({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null
  return (
    <div className="rounded-xl border border-slate-200 p-3">
      <h2 className="font-semibold">{title}</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-800">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  )
}

/**
 * /health/check/result?check=<id>: the guided triage's answer for a check
 * with no red flags. Every level still offers a call to the vet.
 */
export default function TriageResultPage() {
  const [search] = useSearchParams()
  const { household } = useHousehold()
  const checkId = search.get('check') ?? ''
  const row = useMemo(() => rememberedCheck(checkId), [checkId])
  const input = row?.input as SymptomInput | undefined
  const result = (row?.result ?? null) as TriageResult | null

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

  // A missing or unexpected answer is shown as "call your vet", never less.
  const level =
    row && row.urgency in BANNERS
      ? (row.urgency as keyof typeof BANNERS)
      : 'call_vet'
  const banner = BANNERS[level]

  const pet = input?.context?.pet
  const about = pet
    ? [pet.name, pet.breed ?? pet.species, pet.age].filter(Boolean).join(', ')
    : null
  const tell = [
    ...(about ? [about] : []),
    ...(input ? describeAnswers(input.answers) : []),
    ...(input?.context?.highlights ?? []),
  ]

  return (
    <section>
      <div className={`-mx-4 -mt-4 px-4 py-4 ${banner.tone}`}>
        <h1 className="text-2xl font-bold">{banner.title}</h1>
        <p className="mt-1">{banner.text(petName)}</p>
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

        <List title="Why" items={result?.reasons ?? []} />
        <List title="Watch for" items={result?.watch_for ?? []} />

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

        {result && result.common_causes.length > 0 && (
          <div className="rounded-xl border border-slate-200 p-3">
            <h2 className="font-semibold">
              Common causes to ask your vet about
            </h2>
            <ul className="mt-2 space-y-1.5 text-sm text-slate-800">
              {result.common_causes.map((c) => (
                <li key={c.name}>
                  <span className="font-medium">{c.name}:</span> {c.explanation}
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-slate-500">
              Only a vet can tell what’s really going on.
            </p>
          </div>
        )}

        <List title="What to tell your vet" items={tell} />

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
