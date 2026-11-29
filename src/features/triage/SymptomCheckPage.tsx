import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useLoad } from '../../lib/useLoad.ts'
import { CallClinicLink } from '../clinic/ClinicSection.tsx'
import { cachedClinic, getClinic } from '../clinic/clinicApi.ts'
import { useHousehold } from '../household/householdContext.ts'
import { cachedPets, listPets, type PetBasics } from '../pets/petsApi.ts'
import { emergencyPath } from './emergency.ts'
import {
  checkRedFlags,
  redFlagsFor,
  toxinsFor,
  type RedFlagId,
  type ToxinId,
} from './redFlags.ts'

function toggle<T>(list: readonly T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item]
}

/** A check id made on this phone, so saving can be retried without duplicates. */
function newCheckId(): string {
  return crypto.randomUUID()
}

/**
 * /health/check[?pet=<id>]: step 1 of "Something's wrong?". The red-flag
 * questions come first; ticking any of them leads straight to the emergency
 * screen, without waiting for the network.
 */
export default function SymptomCheckPage() {
  const navigate = useNavigate()
  const [search] = useSearchParams()
  const { household } = useHousehold()

  // Pets as last saved on this phone, then fresh ones if the network allows.
  const fresh = useLoad(`pets:${household.id}`, () => listPets(household.id))
  const pets: PetBasics[] | null =
    fresh.status === 'ready' ? fresh.data : cachedPets(household.id)
  const freshClinic = useLoad(`clinic:${household.id}`, () =>
    getClinic(household.id),
  )
  const clinic =
    freshClinic.status === 'ready'
      ? freshClinic.data
      : cachedClinic(household.id)

  const [chosen, setChosen] = useState<string | null>(search.get('pet'))
  const petId =
    pets && pets.some((p) => p.id === chosen)
      ? chosen
      : pets?.length === 1
        ? pets[0].id
        : null
  const pet = pets?.find((p) => p.id === petId)

  const [flags, setFlags] = useState<RedFlagId[]>([])
  const [toxins, setToxins] = useState<ToxinId[]>([])
  const [noneApply, setNoneApply] = useState(false)

  // Without a known pet, ask every question rather than wait.
  const species = pet?.species ?? 'other'
  const questions = redFlagsFor(species)
  const result = checkRedFlags({ flags, toxins })

  function getHelp() {
    navigate(
      emergencyPath({
        checkId: newCheckId(),
        petId: petId ?? null,
        flags: result.flags.map((f) => f.id),
        toxins: result.toxins.map((t) => t.id),
      }),
    )
  }

  return (
    <section>
      <Link to="/health" className="text-sm font-medium text-teal-700">
        ← Health
      </Link>
      <h1 className="mt-3 text-2xl font-semibold">Something’s wrong?</h1>

      {clinic && <CallClinicLink clinic={clinic} className="mt-3" />}

      {pets && pets.length > 1 && (
        <fieldset className="mt-4">
          <legend className="text-sm font-semibold text-slate-700">
            Which pet?
          </legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {pets.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={p.id === petId}
                onClick={() => setChosen(p.id)}
                className={`min-h-11 rounded-full border px-4 font-medium ${
                  p.id === petId
                    ? 'border-teal-700 bg-teal-700 text-white'
                    : 'border-slate-300 text-slate-800'
                }`}
              >
                {p.name}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <fieldset className="mt-5">
        <legend className="font-semibold">
          Is any of this happening{pet ? ` to ${pet.name}` : ''} right now?
        </legend>
        <p className="text-sm text-slate-600">Tick everything that applies.</p>
        <ul className="mt-2 space-y-2">
          {questions.map((flag) => {
            const ticked = flags.includes(flag.id)
            return (
              <li key={flag.id}>
                <label
                  className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 ${
                    ticked ? 'border-red-400 bg-red-50' : 'border-slate-200'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={ticked}
                    onChange={() => {
                      setFlags((f) => toggle(f, flag.id))
                      setNoneApply(false)
                    }}
                    className="h-5 w-5 shrink-0 accent-red-700"
                  />
                  <span>{flag.label}</span>
                </label>
                {flag.id === 'toxin' && ticked && (
                  <fieldset className="mt-2 ml-8">
                    <legend className="text-sm text-slate-700">
                      What was it? (optional)
                    </legend>
                    <div className="mt-1 flex flex-wrap gap-2">
                      {toxinsFor(species).map((toxin) => (
                        <label
                          key={toxin.id}
                          className="flex min-h-11 items-center gap-2 rounded-full border border-slate-300 px-3 text-sm"
                        >
                          <input
                            type="checkbox"
                            checked={toxins.includes(toxin.id)}
                            onChange={() =>
                              setToxins((t) => toggle(t, toxin.id))
                            }
                            className="accent-red-700"
                          />
                          {toxin.label}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                )}
              </li>
            )
          })}
        </ul>
      </fieldset>

      {!result.isEmergency && (
        <div className="mt-5">
          <button
            type="button"
            onClick={() => setNoneApply(true)}
            className="min-h-12 w-full rounded-lg border border-slate-300 px-4 font-medium text-slate-800"
          >
            None of these
          </button>
          {noneApply && (
            <div
              role="status"
              className="mt-3 rounded-lg bg-slate-100 p-3 text-sm text-slate-800"
            >
              <p>
                No emergency signs ticked. A step-by-step symptom check is
                coming soon. Until then, if you’re worried, call your vet. If
                anything above starts happening, come back here.
              </p>
              <p className="mt-2 font-medium">
                This isn’t a diagnosis. When in doubt, call your vet.
              </p>
            </div>
          )}
        </div>
      )}

      {result.isEmergency && (
        <div className="sticky bottom-0 z-10 -mx-4 -mb-4 mt-5 bg-white/95 px-4 py-3 shadow-[0_-2px_8px_rgba(0,0,0,0.08)]">
          <button
            type="button"
            onClick={getHelp}
            className="min-h-14 w-full rounded-lg bg-red-700 px-4 text-lg font-bold text-white"
          >
            Get help now
          </button>
        </div>
      )}
    </section>
  )
}
