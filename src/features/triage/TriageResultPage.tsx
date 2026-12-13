import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useLoad } from '../../lib/useLoad.ts'
import { telHref } from '../clinic/clinic.ts'
import { CallClinicLink } from '../clinic/ClinicSection.tsx'
import { cachedClinic, getClinic } from '../clinic/clinicApi.ts'
import { useHousehold } from '../household/householdContext.ts'
import { formatLogTime } from '../logs/careLogs.ts'
import { useMemberName } from '../logs/useCareData.ts'
import { cachedPets } from '../pets/petsApi.ts'
import {
  resultOf,
  shareText,
  toxinLabels,
  urgencyOf,
  type SavedCheck,
} from './checkHistory.ts'
import { EMERGENCY_VET_SEARCH_URL, POISON_HOTLINES } from './emergency.ts'
import { RED_FLAGS } from './redFlags.ts'
import {
  rememberedCheck,
  type SymptomInput,
  type Urgency,
} from './symptomCheck.ts'
import { getSymptomCheck } from './symptomChecksApi.ts'
import { describeAnswers } from './symptoms.ts'
import { saveMessage, useSaveCheck } from './useSaveCheck.ts'

type Banner = { title: string; text: (pet: string) => string; tone: string }

const BANNERS: Record<Urgency, Banner> = {
  emergency: {
    title: 'Emergency signs',
    text: (pet) =>
      `This check found emergency signs, so ${pet} needed a vet straight away.`,
    tone: 'bg-red-700 text-white',
  },
  vet_24h: {
    title: 'See a vet within 24 hours',
    text: (pet) =>
      `Call your vet today and book a visit for ${pet}. If they can’t see ${pet} within a day, go to an emergency vet.`,
    tone: 'bg-urgent-24h text-urgent-24h-ink',
  },
  call_vet: {
    title: 'Call your vet for advice',
    text: (pet) =>
      `Tell them what’s happening with ${pet}. They’ll say whether it needs a visit, and how soon.`,
    tone: 'bg-urgent-call text-urgent-call-ink',
  },
  monitor: {
    title: 'Watch closely at home',
    text: (pet) =>
      `From your answers, this can usually be watched at home for now. Call your vet if anything below happens, if ${pet} isn’t better in a day or two, or if you’re worried.`,
    tone: 'bg-urgent-watch text-urgent-watch-ink',
  },
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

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

/** Opens the phone's share sheet, or copies the text where that isn't available. */
function ShareButton({ title, text }: { title: string; text: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')

  async function share() {
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ title, text })
        return
      }
      await navigator.clipboard.writeText(text)
      setState('copied')
    } catch (e) {
      // Closing the share sheet isn't an error.
      if (e instanceof DOMException && e.name === 'AbortError') return
      setState('failed')
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={share}
        className="min-h-11 w-full rounded-lg border border-teal-700 dark:border-teal-500 px-4 font-semibold text-teal-800"
      >
        Share with your vet
      </button>
      <p role="status" className="mt-1 text-center text-xs text-slate-600">
        {state === 'copied' && 'Copied. Paste it into a message to your vet.'}
        {state === 'failed' &&
          'Couldn’t share or copy here. Read the summary above to your vet.'}
      </p>
    </div>
  )
}

/** What a past emergency check found (read-only; no "Get help now" again). */
function EmergencyDetails({ check }: { check: SavedCheck }) {
  const flags = RED_FLAGS.filter((f) =>
    (check.red_flags as string[]).includes(f.id),
  )
  const toxins = toxinLabels(check)
  return (
    <>
      <div>
        <h2 className="font-semibold">Emergency signs</h2>
        <ul className="mt-2 space-y-2">
          {flags.map((flag) => (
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
      {flags.some((f) => f.id === 'toxin') && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3">
          <h2 className="font-semibold text-red-900">Possible poisoning</h2>
          {toxins.length > 0 && (
            <p className="mt-1 text-sm text-red-900">{toxins.join(', ')}</p>
          )}
          <ul className="mt-2 space-y-1 text-sm">
            {POISON_HOTLINES.map((line) => (
              <li key={line.name}>
                <a
                  href={line.tel}
                  className="font-medium text-red-900 underline"
                >
                  {line.name} · {line.phone}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  )
}

/**
 * /health/check/result?check=<id>: a symptom check's result. A check made on
 * this phone is shown (and sent) from here, so it works offline; a past one
 * from the pet's history is loaded from the database. Every result offers a
 * call to the vet and shows the disclaimer.
 */
export default function TriageResultPage() {
  const [search] = useSearchParams()
  const { household } = useHousehold()
  const nameOf = useMemberName()
  const checkId = search.get('check') ?? ''

  // Made on this phone (just now, or not yet sent)?
  const local = useMemo(() => rememberedCheck(checkId), [checkId])
  const remote = useLoad(`symptom-check:${checkId}`, () =>
    !local && UUID.test(checkId)
      ? getSymptomCheck(checkId)
      : Promise.resolve(null),
  )
  const check: SavedCheck | null =
    local ?? (remote.status === 'ready' ? remote.data : null)
  const loading = !local && remote.status === 'loading'

  // Only checks made on this phone for a known pet are sent from here.
  const toSave = useMemo(() => (local?.pet_id ? local : null), [local])
  const saved = useSaveCheck(toSave)

  const fresh = useLoad(`clinic:${household.id}`, () => getClinic(household.id))
  const clinic =
    fresh.status === 'ready' ? fresh.data : cachedClinic(household.id)
  const canCall = Boolean(clinic && telHref(clinic.vet_clinic_phone))

  const input = check?.input as Partial<SymptomInput> | undefined
  const result = check ? resultOf(check) : null
  const petName =
    input?.context?.pet.name ??
    cachedPets(household.id)?.find((p) => p.id === check?.pet_id)?.name ??
    'Your pet'

  // A missing or unexpected answer is shown as "call your vet", never less.
  const level = check ? urgencyOf(check.urgency) : 'call_vet'
  const banner = BANNERS[level]

  const pet = input?.context?.pet
  const about = pet
    ? [pet.name, pet.breed ?? pet.species, pet.age].filter(Boolean).join(', ')
    : null
  const tell = [
    ...(about ? [about] : []),
    ...(input?.answers ? describeAnswers(input.answers) : []),
    ...(input?.context?.highlights ?? []),
  ]
  const who = check?.created_by ? nameOf(check.created_by) : ''

  if (loading) {
    return (
      <p role="status" className="text-slate-500">
        Loading…
      </p>
    )
  }

  return (
    <section>
      <div className={`-mx-4 -mt-4 px-4 py-4 ${banner.tone}`}>
        <h1 className="text-2xl font-bold">{banner.title}</h1>
        <p className="mt-1">{banner.text(petName)}</p>
        {check && (
          <p className="mt-2 text-sm">
            Checked{' '}
            {formatLogTime(check.created_at, new Date()).replace(
              /^(Today|Yesterday|Just now)/,
              (word) => word.toLowerCase(),
            )}
            {who && ` by ${who}`}
          </p>
        )}
      </div>

      <div className="mt-4 space-y-3">
        {clinic && canCall ? (
          <CallClinicLink clinic={clinic} urgent={level === 'emergency'} />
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

        {check && level === 'emergency' && <EmergencyDetails check={check} />}

        <List title="Why" items={result?.reasons ?? []} />
        <List title="Watch for" items={result?.watch_for ?? []} />

        <div className="rounded-xl border border-red-200 bg-red-50 p-3">
          <p className="text-sm text-red-900">
            If it gets worse, or you see any emergency sign (trouble breathing,
            collapse, a seizure, pale gums…), get help now.
          </p>
          <Link
            to={`/health/check${check?.pet_id ? `?pet=${check.pet_id}` : ''}`}
            className="mt-2 flex min-h-11 items-center justify-center rounded-lg border-2 border-red-700 dark:border-red-500 px-4 font-semibold text-red-800"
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
        {check && (
          <ShareButton
            title={`${petName}: symptom check`}
            text={shareText(check, petName)}
          />
        )}

        <p className="rounded-lg bg-slate-100 p-3 text-sm font-medium text-slate-800">
          This isn’t a diagnosis. When in doubt, call your vet.
        </p>

        {local && (
          <p role="status" className="text-xs text-slate-500">
            {saveMessage(saved, petName)}
          </p>
        )}
        {!check && (
          <p className="text-sm text-slate-600">
            This check isn’t on this phone and couldn’t be loaded.
          </p>
        )}

        <Link
          to={check?.pet_id ? `/pets/${check.pet_id}` : '/health'}
          className="flex min-h-11 items-center text-sm font-medium text-teal-700 dark:text-teal-300"
        >
          ← Back to {check?.pet_id ? petName : 'Health'}
        </Link>
      </div>
    </section>
  )
}
