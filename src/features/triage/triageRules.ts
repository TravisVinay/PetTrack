/**
 * Guided triage: fixed rules that turn the step-2 answers (and what the app
 * knows about the pet) into an urgency. Plain code, no AI. See
 * docs/SYMPTOM_CHECKER.md and the safety rules in CLAUDE.md.
 *
 * How it stays cautious:
 * - Every problem the owner describes gets a finding. Anything without a
 *   specific rule is "call your vet".
 * - "Watch at home" (monitor) only comes from answers that reassure, e.g.
 *   vomited once AND keeping water down. An unanswered follow-up never
 *   relaxes anything.
 * - The most urgent finding wins, and extra rules (getting worse, very young
 *   or old, medicines…) can only raise the level.
 * - If any red flag is implied, the answer is "emergency" (the form sends
 *   those to the emergency screen first; this is a second line of defence).
 */

import { activeFollowUps, type FollowUpAnswers } from './followUps.ts'
import { mightBe } from './redFlags.ts'
import type { Urgency } from './symptomCheck.ts'
import {
  describeAnswers,
  impliedRedFlags,
  type SymptomAnswers,
  type SymptomId,
} from './symptoms.ts'
import type { TriageContext } from './triageContext.ts'

export type TriageResult = {
  urgency: Urgency
  /** Why: the reason for each rule that set this level. */
  reasons: string[]
  common_causes: { name: string; explanation: string }[]
  watch_for: string[]
  /** A short summary to read or show to the vet. */
  vet_summary: string
}

type Finding = { urgency: Urgency; reason: string }

const RANK: Record<Urgency, number> = {
  monitor: 0,
  call_vet: 1,
  vet_24h: 2,
  emergency: 3,
}

/** The more urgent of two levels. */
export function moreUrgent(a: Urgency, b: Urgency): Urgency {
  return RANK[a] >= RANK[b] ? a : b
}

/** Puppies and kittens (under 1 year). */
export const YOUNG_YEARS = 1
/** Older pets, for whom dehydration and not eating are riskier. */
export const SENIOR_YEARS = 10

const VOMITING: readonly SymptomId[] = ['vomited_once', 'vomited_repeatedly']
const GUT: readonly SymptomId[] = [...VOMITING, 'diarrhea']

type Facts = {
  answers: SymptomAnswers
  fu: FollowUpAnswers
  has: (id: SymptomId) => boolean
  /** True for cats, and when the species is unknown (can't rule cats out). */
  catLike: boolean
  /** Rabbits and small mammals (or unknown): not eating can mean GI stasis. */
  stasisRisk: boolean
  young: boolean
  senior: boolean
  context: TriageContext | null
}

const f = (urgency: Urgency, reason: string): Finding => ({ urgency, reason })

/** One finding for each problem the owner described. */
function problemFindings(x: Facts): Finding[] {
  const { answers, fu, has } = x
  const out: Finding[] = []

  // Eating
  if (answers.eating !== 'normal') {
    const none = answers.eating === 'none'
    if (fu.last_meal === '2_plus_days')
      out.push(f('vet_24h', 'It hasn’t eaten a normal meal in 2 or more days.'))
    else if (fu.last_meal === 'yesterday' && x.catLike)
      out.push(
        f(
          'vet_24h',
          'Cats that stop eating for a day or more can develop a serious liver problem.',
        ),
      )
    else if (x.stasisRisk)
      out.push(
        f(
          'vet_24h',
          'Rabbits and other small pets can get a dangerous gut slowdown (GI stasis) when they eat less.',
        ),
      )
    else if (none && x.young)
      out.push(
        f(
          'vet_24h',
          'Puppies and kittens can get low blood sugar when they don’t eat.',
        ),
      )
    else if (!none && fu.last_meal === 'today')
      out.push(
        f('monitor', 'It’s eating a bit less, but ate a normal meal today.'),
      )
    else
      out.push(
        f(
          'call_vet',
          none ? 'It isn’t eating.' : 'It’s eating less than usual.',
        ),
      )
  }

  // Drinking
  if (answers.drinking === 'more')
    out.push(
      f(
        'call_vet',
        'Drinking a lot more than usual can be a sign of kidney problems or diabetes.',
      ),
    )
  if (answers.drinking === 'less')
    out.push(f('call_vet', 'Drinking less can lead to dehydration.'))

  // Energy
  if (answers.energy === 'very_low')
    out.push(f('vet_24h', 'Very low energy is a sign of being quite unwell.'))
  if (answers.energy === 'lower')
    out.push(f('call_vet', 'It has less energy than usual.'))

  // Vomiting
  if (VOMITING.some(has)) {
    if (fu.keeps_water === 'no')
      out.push(
        f(
          'vet_24h',
          'It can’t keep water down, so it can get dehydrated quickly.',
        ),
      )
    else if (fu.vomit_count === '4_plus')
      out.push(f('vet_24h', 'It has vomited 4 or more times in a day.'))
    else if (
      has('vomited_once') &&
      !has('vomited_repeatedly') &&
      (fu.vomit_count === undefined || fu.vomit_count === '1') &&
      fu.keeps_water === 'yes'
    )
      out.push(f('monitor', 'It vomited once and is keeping water down.'))
    else out.push(f('call_vet', 'It has been vomiting.'))
  }

  // Diarrhea
  if (has('diarrhea')) {
    if (fu.diarrhea_watery === 'yes')
      out.push(f('call_vet', 'Watery diarrhea can dehydrate a pet.'))
    else if (fu.diarrhea_watery === 'no')
      out.push(f('monitor', 'The diarrhea is soft rather than watery.'))
    else out.push(f('call_vet', 'It has diarrhea.'))
  }

  if (has('constipated'))
    out.push(
      x.catLike
        ? f(
            'vet_24h',
            'In cats, straining in the litter box can be a blocked bladder rather than constipation.',
          )
        : f('call_vet', 'It’s straining to poop.'),
    )

  // Peeing (no pee coming out is a red flag, handled before this)
  if (has('peeing_more'))
    out.push(
      f(
        'call_vet',
        'Peeing more or having accidents can be an infection, diabetes or kidney problems.',
      ),
    )
  if (has('pee_blood'))
    out.push(
      x.catLike
        ? f('vet_24h', 'Blood in a cat’s pee should be checked soon.')
        : f('call_vet', 'There’s blood in the pee.'),
    )

  // Breathing (fast or hard breathing is a red flag, handled before this)
  if (has('coughing'))
    out.push(
      fu.cough_bad === 'yes'
        ? f(
            'vet_24h',
            'A frequent cough, or one that keeps it awake, should be checked soon.',
          )
        : fu.cough_bad === 'no'
          ? f('monitor', 'An occasional cough.')
          : f('call_vet', 'It’s coughing.'),
    )
  if (has('sneezing'))
    out.push(f('monitor', 'Sneezing or a runny nose on its own is often mild.'))

  // Moving
  if (has('limping'))
    out.push(
      fu.limp_weight === 'none'
        ? f(
            'vet_24h',
            'Not putting any weight on a leg can mean a fracture or serious injury.',
          )
        : fu.limp_weight === 'yes'
          ? f('monitor', 'It’s limping but still using the leg.')
          : f('call_vet', 'It’s limping.'),
    )
  if (has('stiff'))
    out.push(
      f(
        'call_vet',
        'Stiffness is often joint pain, which a vet can help with.',
      ),
    )
  if (has('wobbly'))
    out.push(
      fu.wobbly_sudden === 'yes'
        ? f(
            'vet_24h',
            'Sudden wobbliness can be a problem with balance or the brain.',
          )
        : f('call_vet', 'It’s wobbly or unsteady.'),
    )

  // Skin and coat
  if (has('itching'))
    out.push(f('monitor', 'Itching on its own is rarely urgent.'))
  if (has('hair_loss'))
    out.push(f('monitor', 'Hair loss on its own is rarely urgent.'))
  if (has('lump'))
    out.push(
      fu.lump_fast === 'yes' || fu.lump_fast === 'not_sure'
        ? f(
            'vet_24h',
            'A new lump that appeared quickly or hurts (it may be an abscess) should be seen soon.',
          )
        : f('call_vet', 'Any new lump should be checked by a vet.'),
    )
  if (has('wound'))
    out.push(
      fu.wound_deep === 'yes' || fu.wound_deep === 'not_sure'
        ? f(
            'vet_24h',
            'Deep or large wounds heal best when treated within hours.',
          )
        : fu.wound_deep === 'no'
          ? f('monitor', 'A small, shallow wound.')
          : f('call_vet', 'It has a wound or swelling.'),
    )

  // Eyes and ears
  if (has('eye_red') || has('eye_discharge'))
    out.push(
      fu.eye_open === 'no'
        ? f(
            'vet_24h',
            'Squinting or keeping an eye shut can mean a painful injury or ulcer.',
          )
        : f('call_vet', 'Eye problems can get worse quickly.'),
    )
  if (has('ear_scratching'))
    out.push(
      f(
        'monitor',
        'Ear scratching is often an ear infection: not urgent, but worth a visit if it doesn’t settle.',
      ),
    )

  // Behavior: often a sign of pain
  if (has('hiding'))
    out.push(
      f(
        'call_vet',
        'Hiding can be a sign of pain or illness, especially in cats.',
      ),
    )
  if (has('restless'))
    out.push(f('call_vet', 'Not being able to settle can be a sign of pain.'))
  if (has('grumpy'))
    out.push(f('call_vet', 'A sudden change in temper is often pain.'))
  if (has('whining'))
    out.push(f('call_vet', 'Crying or whining can be a sign of pain.'))

  // Free text: the app can't judge it, so the vet should.
  if (answers.details.trim())
    out.push(
      f(
        'call_vet',
        'The app can’t judge what you wrote, so talk it through with your vet.',
      ),
    )

  return out
}

/** Rules about the whole picture; these can only raise the level. */
function overallFindings(x: Facts): Finding[] {
  const { answers, has, context } = x
  const out: Finding[] = []
  const gut = GUT.some(has)

  if (answers.trend === 'worse')
    out.push(
      answers.since === '1_3_days' || answers.since === 'longer'
        ? f('vet_24h', 'It has been getting worse for a day or more.')
        : f('call_vet', 'It’s getting worse.'),
    )
  if (answers.since === 'longer')
    out.push(f('call_vet', 'It has gone on for more than 3 days.'))

  if (gut && (x.young || x.senior))
    out.push(
      f(
        'vet_24h',
        x.young
          ? 'Puppies and kittens dehydrate quickly with vomiting or diarrhea.'
          : 'Older pets dehydrate quickly with vomiting or diarrhea.',
      ),
    )
  if (gut && answers.drinking === 'less')
    out.push(
      f(
        'vet_24h',
        'Vomiting or diarrhea while drinking less can quickly lead to dehydration.',
      ),
    )
  if (VOMITING.some(has) && has('diarrhea'))
    out.push(f('call_vet', 'It has both vomiting and diarrhea.'))

  const meds = context?.medications ?? []
  if (
    meds.length > 0 &&
    (gut || answers.eating !== 'normal' || answers.energy !== 'normal')
  )
    out.push(
      f(
        'call_vet',
        `This could be a side effect of ${meds.map((m) => m.name).join(', ')}: ask your vet before the next dose.`,
      ),
    )

  const change = context?.weight?.change
  if (change && Math.abs(change.percent) >= 5)
    out.push(
      f(
        'call_vet',
        `Its weight has gone ${change.percent < 0 ? 'down' : 'up'} ${Math.abs(Math.round(change.percent))}% recently.`,
      ),
    )

  return out
}

const CAUSES: Partial<Record<string, { name: string; explanation: string }[]>> =
  {
    vomiting: [
      {
        name: 'Eating something it shouldn’t',
        explanation: 'Scavenged food, a new treat, or a sudden change of food.',
      },
      {
        name: 'Stomach upset or infection',
        explanation:
          'Often settles in a day, but a vet should hear if it doesn’t.',
      },
      {
        name: 'Something stuck in the gut',
        explanation: 'A swallowed toy, bone or string can cause a blockage.',
      },
    ],
    diarrhea: [
      {
        name: 'A change in food or a new treat',
        explanation: 'The gut needs time to adjust to new food.',
      },
      {
        name: 'Stress',
        explanation: 'Travel, visitors or a move can upset the gut.',
      },
      {
        name: 'Parasites or infection',
        explanation: 'A vet can test a stool sample.',
      },
    ],
    eating: [
      {
        name: 'Upset stomach',
        explanation: 'Nausea often puts pets off their food.',
      },
      {
        name: 'Dental pain',
        explanation: 'Sore teeth or gums make eating hurt.',
      },
      {
        name: 'Stress or a change at home',
        explanation: 'Some pets stop eating when things change.',
      },
    ],
    drinking: [
      {
        name: 'Kidney problems',
        explanation: 'Common in older pets; a blood test can check.',
      },
      {
        name: 'Diabetes',
        explanation: 'Drinking and peeing more are early signs.',
      },
      {
        name: 'Heat or more exercise',
        explanation: 'A normal reason to drink more for a day.',
      },
    ],
    limping: [
      {
        name: 'Sprain or strain',
        explanation: 'Often from a jump or rough play.',
      },
      {
        name: 'Something in the paw',
        explanation: 'A thorn, cut or torn nail.',
      },
      {
        name: 'Arthritis',
        explanation: 'Common in older pets, often worse after rest.',
      },
    ],
    itching: [
      { name: 'Fleas', explanation: 'Even indoor pets can get them.' },
      { name: 'Allergies', explanation: 'To food, pollen or dust.' },
      { name: 'Skin infection', explanation: 'Red, smelly or sore patches.' },
    ],
    ear_scratching: [
      {
        name: 'Ear infection',
        explanation: 'Often with a smell or brown discharge.',
      },
      { name: 'Ear mites', explanation: 'More common in young cats and dogs.' },
    ],
    coughing: [
      {
        name: 'Kennel cough (dogs)',
        explanation: 'Catching, often after time with other dogs.',
      },
      {
        name: 'Airway irritation',
        explanation: 'Smoke, dust or pulling on a collar.',
      },
      {
        name: 'Heart or lung disease',
        explanation:
          'More likely in older pets; a vet can listen to the chest.',
      },
    ],
    sneezing: [
      {
        name: 'Upper respiratory infection',
        explanation: 'Like a cold; common in cats.',
      },
      { name: 'Dust or irritants', explanation: 'Usually passes quickly.' },
    ],
    eye: [
      {
        name: 'Conjunctivitis',
        explanation: 'Red, runny eyes from infection or allergy.',
      },
      {
        name: 'Scratch or ulcer on the eye',
        explanation: 'Painful; needs eye drops from a vet.',
      },
    ],
    lump: [
      {
        name: 'Fatty lump (lipoma)',
        explanation: 'Common and usually harmless.',
      },
      {
        name: 'Abscess or cyst',
        explanation: 'Often warm or sore; may need draining.',
      },
      {
        name: 'Growth that needs testing',
        explanation: 'Only a vet can tell what a lump is.',
      },
    ],
    peeing: [
      { name: 'Urinary infection', explanation: 'Common, and treatable.' },
      {
        name: 'Diabetes or kidney problems',
        explanation: 'A urine or blood test can check.',
      },
    ],
    energy: [
      {
        name: 'Fever or infection',
        explanation: 'A vet can check its temperature.',
      },
      { name: 'Pain', explanation: 'Pets often hide pain by resting more.' },
    ],
  }

const MAX_CAUSES = 6

function commonCauses(x: Facts): TriageResult['common_causes'] {
  const { answers, has } = x
  const topics = [
    VOMITING.some(has) && 'vomiting',
    has('diarrhea') && 'diarrhea',
    answers.eating !== 'normal' && 'eating',
    answers.drinking === 'more' && 'drinking',
    (has('peeing_more') || has('pee_blood')) && 'peeing',
    has('limping') && 'limping',
    has('coughing') && 'coughing',
    has('sneezing') && 'sneezing',
    (has('eye_red') || has('eye_discharge')) && 'eye',
    has('lump') && 'lump',
    has('itching') && 'itching',
    has('ear_scratching') && 'ear_scratching',
    answers.energy !== 'normal' && 'energy',
  ].filter((t): t is string => Boolean(t))
  const seen = new Set<string>()
  const causes = topics
    .flatMap((t) => CAUSES[t] ?? [])
    .filter((c) => !seen.has(c.name) && seen.add(c.name))
  return causes.slice(0, MAX_CAUSES)
}

function watchFor(x: Facts): string[] {
  const { answers, has } = x
  const list: string[] = []
  if (VOMITING.some(has) || has('diarrhea'))
    list.push('Can’t keep water down, or blood in the vomit or poop')
  if (answers.eating !== 'normal')
    list.push('Still not eating normally tomorrow')
  if (has('limping')) list.push('Swelling, or not using the leg at all')
  if (has('peeing_more') || has('pee_blood') || has('constipated'))
    list.push('Straining with little or no pee coming out')
  if (has('eye_red') || has('eye_discharge'))
    list.push('Squinting, or keeping the eye shut')
  list.push(
    'Getting worse instead of better',
    'Trouble breathing, collapse, or pale, white or blue gums: get help now',
  )
  return list
}

function vetSummary(x: Facts): string {
  const pet = x.context?.pet
  const who = pet
    ? [pet.name, pet.breed ?? pet.species, pet.age].filter(Boolean).join(', ')
    : null
  const lines = [
    ...describeAnswers(x.answers),
    ...(x.context?.highlights ?? []),
  ]
  return [who && `${who}.`, lines.join('. ') + '.'].filter(Boolean).join(' ')
}

/**
 * The triage answer for step-2 answers. `species` comes from the pet when the
 * context couldn't be loaded; unknown species are treated cautiously.
 */
export function triage(input: {
  answers: SymptomAnswers
  context: TriageContext | null
  species?: string | null
}): TriageResult {
  const { answers, context } = input
  const species = context?.pet.species ?? input.species ?? null
  const age = context?.pet.age_years ?? null
  const facts: Facts = {
    answers,
    fu: activeFollowUps(answers),
    has: (id) => answers.symptoms.includes(id),
    catLike: mightBe(species, 'cat'),
    stasisRisk: mightBe(species, 'rabbit', 'small_mammal'),
    young: age !== null && age < YOUNG_YEARS,
    senior: age !== null && age >= SENIOR_YEARS,
    context,
  }

  const findings: Finding[] = []
  if (impliedRedFlags(answers, species).length > 0)
    findings.push(
      f('emergency', 'Something you described can be an emergency.'),
    )
  findings.push(...problemFindings(facts), ...overallFindings(facts))
  if (findings.length === 0)
    findings.push(f('call_vet', 'Your vet is the best person to judge this.'))

  const urgency = findings.map((x) => x.urgency).reduce(moreUrgent)
  const reasons = [
    ...new Set(
      findings.filter((x) => x.urgency === urgency).map((x) => x.reason),
    ),
  ]

  return {
    urgency,
    reasons,
    common_causes: commonCauses(facts),
    watch_for: watchFor(facts),
    vet_summary: vetSummary(facts),
  }
}
