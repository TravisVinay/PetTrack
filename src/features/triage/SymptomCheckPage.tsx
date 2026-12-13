import { useRef, useState } from 'react'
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
import { rememberCheck, triageCheck } from './symptomCheck.ts'
import SymptomForm from './SymptomForm.tsx'
import { impliedRedFlags, type SymptomAnswers } from './symptoms.ts'
import { loadTriageContext } from './triageContextApi.ts'
import { triage } from './triageRules.ts'

function toggle<T>(list: readonly T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item]
}

/** A check id made on this phone, so saving can be retried without duplicates. */
function newCheckId(): string {
  return crypto.randomUUID()
}

/**
 * /health/check[?pet=<id>]: "Something's wrong?". Step 1 is the red-flag
 * questions; ticking any of them leads straight to the emergency screen,
 * without waiting for the network. "None of these" opens step 2, the symptom
 * form, which ends on the advice screen.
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
  const [step, setStep] = useState<'flags' | 'details'>('flags')
  const [petMissing, setPetMissing] = useState(false)
  const top = useRef<HTMLHeadingElement>(null)

  // Without a known pet, ask every question rather than wait.
  const species = pet?.species ?? 'other'
  const questions = redFlagsFor(species)
  const result = checkRedFlags({ flags, toxins })

  // What the app knows about the pet, loaded while the owner fills in step 2.
  // The form never waits for it; if it hasn't arrived, the check goes without.
  const contextPetId = step === 'details' ? petId : null
  const context = useLoad(`triage-context:${contextPetId ?? 'none'}`, () =>
    contextPetId ? loadTriageContext(contextPetId) : Promise.resolve(null),
  )

  function goToEmergency(redFlags: RedFlagId[], poisons: ToxinId[]) {
    navigate(
      emergencyPath({
        checkId: newCheckId(),
        petId: petId ?? null,
        flags: redFlags,
        toxins: poisons,
      }),
    )
  }

  function noneOfThese() {
    if (pets && pets.length > 1 && !petId) {
      setPetMissing(true)
      return
    }
    setStep('details')
    top.current?.scrollIntoView?.()
  }

  function getAdvice(answers: SymptomAnswers) {
    const known = context.status === 'ready' ? context.data : null
    const result = triage({ answers, context: known, species: pet?.species })
    // The form already routes red flags to the emergency screen; if the rules
    // still find one, go there too rather than show anything less urgent.
    if (result.urgency === 'emergency') {
      goToEmergency(impliedRedFlags(answers, pet?.species), [])
      return
    }
    const row = triageCheck({
      id: newCheckId(),
      petId: petId ?? '',
      householdId: household.id,
      answers,
      context: known,
      result,
      now: new Date(),
    })
    rememberCheck(row)
    navigate(`/health/check/result?check=${row.id}`)
  }

  return (
    <section>
      <Link
        to="/health"
        className="text-sm font-medium text-teal-700 dark:text-teal-300"
      >
        ← Health
      </Link>
      <h1 ref={top} className="mt-3 text-2xl font-semibold">
        Something’s wrong?
      </h1>

      {clinic && <CallClinicLink clinic={clinic} className="mt-3" />}

      {step === 'details' && (
        <>
          <p className="mt-4 flex items-center justify-between gap-2 rounded-lg bg-slate-100 px-3 py-1 text-sm text-slate-700">
            No emergency signs ticked.
            <button
              type="button"
              onClick={() => setStep('flags')}
              className="min-h-11 shrink-0 px-1 font-semibold text-teal-700 dark:text-teal-300"
            >
              Change
            </button>
          </p>
          <SymptomForm
            petName={pet?.name ?? null}
            species={pet?.species ?? null}
            onEmergency={(implied) => goToEmergency(implied, [])}
            onSubmit={getAdvice}
          />
        </>
      )}

      {step === 'flags' && pets && pets.length > 1 && (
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
                onClick={() => {
                  setChosen(p.id)
                  setPetMissing(false)
                }}
                className={`min-h-11 rounded-full border px-4 font-medium ${
                  p.id === petId
                    ? 'border-teal-700 dark:border-teal-500 bg-teal-700 text-white'
                    : 'border-slate-300 text-slate-800'
                }`}
              >
                {p.name}
              </button>
            ))}
          </div>
          {petMissing && (
            <p
              role="alert"
              className="mt-1 text-sm text-red-700 dark:text-red-400"
            >
              Choose which pet first.
            </p>
          )}
        </fieldset>
      )}

      {step === 'flags' && (
        <fieldset className="mt-5">
          <legend className="font-semibold">
            Is any of this happening{pet ? ` to ${pet.name}` : ''} right now?
          </legend>
          <p className="text-sm text-slate-600">
            Tick everything that applies.
          </p>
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
                      onChange={() => setFlags((f) => toggle(f, flag.id))}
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
      )}

      {step === 'flags' && !result.isEmergency && (
        <button
          type="button"
          onClick={noneOfThese}
          className="mt-5 min-h-12 w-full rounded-lg border border-slate-300 px-4 font-medium text-slate-800"
        >
          None of these
        </button>
      )}

      {step === 'flags' && result.isEmergency && (
        <div className="sticky bottom-0 z-10 -mx-4 -mb-4 mt-5 bg-surface/95 px-4 py-3 shadow-[0_-2px_8px_rgba(0,0,0,0.08)]">
          <button
            type="button"
            onClick={() =>
              goToEmergency(
                result.flags.map((f) => f.id),
                result.toxins.map((t) => t.id),
              )
            }
            className="min-h-14 w-full rounded-lg bg-red-700 px-4 text-lg font-bold text-white"
          >
            Get help now
          </button>
        </div>
      )}
    </section>
  )
}
