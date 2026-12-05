import { describe, expect, it } from 'vitest'
import type { FollowUpAnswers } from './followUps.ts'
import type { Urgency } from './symptomCheck.ts'
import { emptyAnswers, type SymptomAnswers } from './symptoms.ts'
import type { TriageContext } from './triageContext.ts'
import { moreUrgent, triage } from './triageRules.ts'

function answers(
  overrides: Partial<SymptomAnswers> & { followUps?: FollowUpAnswers },
): SymptomAnswers {
  return { ...emptyAnswers(), since: 'today', trend: 'same', ...overrides }
}

function context(
  pet: Partial<TriageContext['pet']> = {},
  extra: Partial<TriageContext> = {},
): TriageContext {
  return {
    pet: {
      name: 'Rex',
      species: 'dog',
      breed: 'Labrador',
      sex: 'male',
      neutered: true,
      age: '4 years',
      age_years: 4,
      weight_kg: 30,
      ...pet,
    },
    medications: [],
    meals: null,
    weight: null,
    highlights: [],
    ...extra,
  }
}

const dog = context()
const cat = context({ name: 'Mia', species: 'cat', breed: null })
const puppy = context({ age: '4 months', age_years: 0 })
const senior = context({ age: '12 years', age_years: 12 })
const rabbit = context({ name: 'Bun', species: 'rabbit', breed: null })

type Case = [
  name: string,
  answers: SymptomAnswers,
  ctx: TriageContext | null,
  urgency: Urgency,
  reason: RegExp,
]

// One row per rule: the answers that trigger it, and what it must say.
const RULES: Case[] = [
  // Eating
  [
    'not eating for 2+ days',
    answers({ eating: 'none', followUps: { last_meal: '2_plus_days' } }),
    dog,
    'vet_24h',
    /2 or more days/,
  ],
  [
    'a cat not eating since yesterday',
    answers({ eating: 'less', followUps: { last_meal: 'yesterday' } }),
    cat,
    'vet_24h',
    /liver/,
  ],
  [
    'a dog not eating since yesterday',
    answers({ eating: 'none', followUps: { last_meal: 'yesterday' } }),
    dog,
    'call_vet',
    /isn’t eating/,
  ],
  [
    'a rabbit eating less, even if it ate today',
    answers({ eating: 'less', followUps: { last_meal: 'today' } }),
    rabbit,
    'vet_24h',
    /GI stasis/,
  ],
  [
    'a small mammal not eating',
    answers({ eating: 'none' }),
    context({ name: 'Pip', species: 'small_mammal', breed: 'Guinea pig' }),
    'vet_24h',
    /GI stasis/,
  ],
  [
    'a puppy not eating',
    answers({ eating: 'none' }),
    puppy,
    'vet_24h',
    /low blood sugar/,
  ],
  [
    'eating less, but ate today',
    answers({ eating: 'less', followUps: { last_meal: 'today' } }),
    dog,
    'monitor',
    /ate a normal meal today/,
  ],
  [
    'eating less, last meal not given',
    answers({ eating: 'less' }),
    dog,
    'call_vet',
    /eating less/,
  ],
  [
    'not eating, but ate today',
    answers({ eating: 'none', followUps: { last_meal: 'today' } }),
    dog,
    'call_vet',
    /isn’t eating/,
  ],
  // Drinking and energy
  [
    'drinking a lot more',
    answers({ drinking: 'more' }),
    dog,
    'call_vet',
    /kidney problems or diabetes/,
  ],
  [
    'drinking less',
    answers({ drinking: 'less' }),
    dog,
    'call_vet',
    /dehydration/,
  ],
  [
    'very low energy',
    answers({ energy: 'very_low' }),
    dog,
    'vet_24h',
    /quite unwell/,
  ],
  [
    'very low energy, can stand slowly',
    answers({ energy: 'very_low', followUps: { can_stand: 'slowly' } }),
    dog,
    'vet_24h',
    /quite unwell/,
  ],
  [
    'lower energy',
    answers({ energy: 'lower' }),
    dog,
    'call_vet',
    /less energy/,
  ],
  // Vomiting
  [
    'vomiting, can’t keep water down',
    answers({ symptoms: ['vomited_once'], followUps: { keeps_water: 'no' } }),
    dog,
    'vet_24h',
    /can’t keep water down/,
  ],
  [
    'vomited 4+ times',
    answers({
      symptoms: ['vomited_repeatedly'],
      followUps: { vomit_count: '4_plus', keeps_water: 'yes' },
    }),
    dog,
    'vet_24h',
    /4 or more times/,
  ],
  [
    'vomited once, keeping water down',
    answers({ symptoms: ['vomited_once'], followUps: { keeps_water: 'yes' } }),
    dog,
    'monitor',
    /vomited once/,
  ],
  [
    'vomited once, water not asked',
    answers({ symptoms: ['vomited_once'] }),
    dog,
    'call_vet',
    /vomiting/,
  ],
  [
    'vomited once, unsure about water',
    answers({
      symptoms: ['vomited_once'],
      followUps: { keeps_water: 'not_sure' },
    }),
    dog,
    'call_vet',
    /vomiting/,
  ],
  [
    'vomited 2–3 times',
    answers({
      symptoms: ['vomited_repeatedly'],
      followUps: { vomit_count: '2_3', keeps_water: 'yes' },
    }),
    dog,
    'call_vet',
    /vomiting/,
  ],
  // Diarrhea and constipation
  [
    'watery diarrhea',
    answers({ symptoms: ['diarrhea'], followUps: { diarrhea_watery: 'yes' } }),
    dog,
    'call_vet',
    /Watery diarrhea/,
  ],
  [
    'soft stool',
    answers({ symptoms: ['diarrhea'], followUps: { diarrhea_watery: 'no' } }),
    dog,
    'monitor',
    /soft rather than watery/,
  ],
  [
    'diarrhea, not described',
    answers({ symptoms: ['diarrhea'] }),
    dog,
    'call_vet',
    /has diarrhea/,
  ],
  [
    'a cat straining to poop, peeing normally',
    answers({ symptoms: ['constipated'], followUps: { pee_amount: 'yes' } }),
    cat,
    'vet_24h',
    /blocked bladder/,
  ],
  [
    'a cat straining in the litter box, pee not confirmed',
    answers({ symptoms: ['constipated'] }),
    cat,
    'emergency',
    /can be an emergency/,
  ],
  [
    'a dog straining to poop',
    answers({ symptoms: ['constipated'] }),
    dog,
    'call_vet',
    /straining to poop/,
  ],
  // Peeing
  [
    'peeing more',
    answers({ symptoms: ['peeing_more'], followUps: { pee_amount: 'yes' } }),
    dog,
    'call_vet',
    /infection, diabetes/,
  ],
  [
    'blood in a cat’s pee',
    answers({ symptoms: ['pee_blood'], followUps: { pee_amount: 'yes' } }),
    cat,
    'vet_24h',
    /cat’s pee/,
  ],
  [
    'blood in a dog’s pee',
    answers({ symptoms: ['pee_blood'], followUps: { pee_amount: 'yes' } }),
    dog,
    'call_vet',
    /blood in the pee/,
  ],
  // Breathing
  [
    'a bad cough',
    answers({ symptoms: ['coughing'], followUps: { cough_bad: 'yes' } }),
    dog,
    'vet_24h',
    /frequent cough/,
  ],
  [
    'an occasional cough',
    answers({ symptoms: ['coughing'], followUps: { cough_bad: 'no' } }),
    dog,
    'monitor',
    /occasional cough/,
  ],
  [
    'a cough, not described',
    answers({ symptoms: ['coughing'] }),
    dog,
    'call_vet',
    /coughing/,
  ],
  ['sneezing', answers({ symptoms: ['sneezing'] }), dog, 'monitor', /Sneezing/],
  // Moving
  [
    'not using the leg',
    answers({ symptoms: ['limping'], followUps: { limp_weight: 'none' } }),
    dog,
    'vet_24h',
    /fracture/,
  ],
  [
    'limping, using the leg',
    answers({ symptoms: ['limping'], followUps: { limp_weight: 'yes' } }),
    dog,
    'monitor',
    /still using the leg/,
  ],
  [
    'limping, a little weight',
    answers({ symptoms: ['limping'], followUps: { limp_weight: 'some' } }),
    dog,
    'call_vet',
    /limping/,
  ],
  ['stiff', answers({ symptoms: ['stiff'] }), dog, 'call_vet', /joint pain/],
  [
    'suddenly wobbly',
    answers({ symptoms: ['wobbly'], followUps: { wobbly_sudden: 'yes' } }),
    dog,
    'vet_24h',
    /balance or the brain/,
  ],
  [
    'slowly wobbly',
    answers({ symptoms: ['wobbly'], followUps: { wobbly_sudden: 'no' } }),
    dog,
    'call_vet',
    /unsteady/,
  ],
  // Skin
  ['itching', answers({ symptoms: ['itching'] }), dog, 'monitor', /Itching/],
  [
    'hair loss',
    answers({ symptoms: ['hair_loss'] }),
    dog,
    'monitor',
    /Hair loss/,
  ],
  [
    'a fast or painful lump',
    answers({ symptoms: ['lump'], followUps: { lump_fast: 'yes' } }),
    dog,
    'vet_24h',
    /appeared quickly/,
  ],
  [
    'a lump, unsure how fast',
    answers({ symptoms: ['lump'], followUps: { lump_fast: 'not_sure' } }),
    dog,
    'vet_24h',
    /appeared quickly/,
  ],
  [
    'a slow lump',
    answers({ symptoms: ['lump'], followUps: { lump_fast: 'no' } }),
    dog,
    'call_vet',
    /new lump/,
  ],
  [
    'a deep wound',
    answers({ symptoms: ['wound'], followUps: { wound_deep: 'yes' } }),
    dog,
    'vet_24h',
    /within hours/,
  ],
  [
    'a wound, unsure how deep',
    answers({ symptoms: ['wound'], followUps: { wound_deep: 'not_sure' } }),
    dog,
    'vet_24h',
    /within hours/,
  ],
  [
    'a small wound',
    answers({ symptoms: ['wound'], followUps: { wound_deep: 'no' } }),
    dog,
    'monitor',
    /shallow/,
  ],
  [
    'a wound, not described',
    answers({ symptoms: ['wound'] }),
    dog,
    'call_vet',
    /wound or swelling/,
  ],
  // Eyes and ears
  [
    'an eye kept shut',
    answers({ symptoms: ['eye_red'], followUps: { eye_open: 'no' } }),
    dog,
    'vet_24h',
    /ulcer/,
  ],
  [
    'a runny eye, open',
    answers({ symptoms: ['eye_discharge'], followUps: { eye_open: 'yes' } }),
    dog,
    'call_vet',
    /Eye problems/,
  ],
  [
    'ear scratching',
    answers({ symptoms: ['ear_scratching'] }),
    dog,
    'monitor',
    /ear infection/,
  ],
  // Behavior
  ['hiding', answers({ symptoms: ['hiding'] }), cat, 'call_vet', /Hiding/],
  ['restless', answers({ symptoms: ['restless'] }), dog, 'call_vet', /settle/],
  ['grumpy', answers({ symptoms: ['grumpy'] }), dog, 'call_vet', /temper/],
  ['whining', answers({ symptoms: ['whining'] }), dog, 'call_vet', /whining/],
  // Free text
  [
    'only free text',
    answers({ details: 'Keeps staring at the wall' }),
    dog,
    'call_vet',
    /can’t judge what you wrote/,
  ],
  // The whole picture
  [
    'getting worse for days',
    answers({ symptoms: ['itching'], since: '1_3_days', trend: 'worse' }),
    dog,
    'vet_24h',
    /getting worse for a day or more/,
  ],
  [
    'getting worse today',
    answers({ symptoms: ['itching'], since: 'today', trend: 'worse' }),
    dog,
    'call_vet',
    /getting worse/,
  ],
  [
    'going on for over 3 days',
    answers({ symptoms: ['itching'], since: 'longer' }),
    dog,
    'call_vet',
    /more than 3 days/,
  ],
  [
    'a puppy with diarrhea',
    answers({ symptoms: ['diarrhea'], followUps: { diarrhea_watery: 'no' } }),
    puppy,
    'vet_24h',
    /Puppies and kittens dehydrate/,
  ],
  [
    'an old pet vomiting',
    answers({ symptoms: ['vomited_once'], followUps: { keeps_water: 'yes' } }),
    senior,
    'vet_24h',
    /Older pets dehydrate/,
  ],
  [
    'vomiting while drinking less',
    answers({
      symptoms: ['vomited_once'],
      drinking: 'less',
      followUps: { keeps_water: 'yes' },
    }),
    dog,
    'vet_24h',
    /while drinking less/,
  ],
  [
    'vomiting and diarrhea',
    answers({
      symptoms: ['vomited_once', 'diarrhea'],
      followUps: { keeps_water: 'yes', diarrhea_watery: 'no' },
    }),
    dog,
    'call_vet',
    /both vomiting and diarrhea/,
  ],
  [
    'tummy trouble while on medicine',
    answers({ symptoms: ['diarrhea'], followUps: { diarrhea_watery: 'no' } }),
    context(
      {},
      {
        medications: [
          { name: 'Apoquel', dose: '16 mg', schedule: 'Twice a day' },
        ],
      },
    ),
    'call_vet',
    /side effect of Apoquel/,
  ],
  [
    'a big weight change',
    answers({ symptoms: ['itching'] }),
    context(
      {},
      {
        weight: {
          latest_kg: 27.5,
          change: { from_kg: 30, percent: -8.3, days: 30 },
        },
      },
    ),
    'call_vet',
    /weight has gone down 8%/,
  ],
]

describe('triage: every rule', () => {
  it.each(RULES)('%s', (_name, a, ctx, urgency, reason) => {
    const result = triage({ answers: a, context: ctx })
    expect(result.urgency).toBe(urgency)
    expect(result.reasons.join(' ')).toMatch(reason)
  })
})

describe('triage: staying cautious', () => {
  it('lets the most urgent finding win', () => {
    const result = triage({
      answers: answers({
        symptoms: ['itching', 'limping'],
        followUps: { limp_weight: 'none' },
      }),
      context: dog,
    })
    expect(result.urgency).toBe('vet_24h')
    // Only the reasons for that level are shown as "why".
    expect(result.reasons).toEqual([
      'Not putting any weight on a leg can mean a fracture or serious injury.',
    ])
  })

  it('answers "call your vet" when no rule matches, never a blank', () => {
    const result = triage({
      answers: { ...emptyAnswers(), since: null, trend: null },
      context: null,
    })
    expect(result.urgency).toBe('call_vet')
    expect(result.reasons).toEqual([
      'Your vet is the best person to judge this.',
    ])
  })

  it('is an emergency if any red flag is implied', () => {
    for (const a of [
      answers({ symptoms: ['vomit_blood'] }),
      answers({ symptoms: ['breathing_hard'] }),
      answers({ energy: 'very_low', followUps: { can_stand: 'no' } }),
      answers({ symptoms: ['peeing_more'], followUps: { pee_amount: 'none' } }),
    ]) {
      expect(triage({ answers: a, context: dog }).urgency).toBe('emergency')
    }
  })

  it('treats an unknown species like a cat for cat-only dangers', () => {
    const a = answers({
      symptoms: ['constipated'],
      followUps: { pee_amount: 'yes' },
    })
    expect(triage({ answers: a, context: null }).urgency).toBe('vet_24h')
    expect(triage({ answers: a, context: null, species: 'dog' }).urgency).toBe(
      'call_vet',
    )
    expect(
      triage({ answers: a, context: context({ species: 'other' }) }).urgency,
    ).toBe('vet_24h')
  })

  it('treats an unknown species like a rabbit when it eats less', () => {
    const a = answers({ eating: 'less', followUps: { last_meal: 'today' } })
    expect(triage({ answers: a, context: null }).urgency).toBe('vet_24h')
    expect(
      triage({ answers: a, context: context({ species: 'other' }) }).urgency,
    ).toBe('vet_24h')
    expect(triage({ answers: a, context: dog }).urgency).toBe('monitor')
  })

  it('makes a cat straining in the litter box an emergency until pee is confirmed', () => {
    const straining = answers({ symptoms: ['constipated'] })
    for (const amount of [undefined, 'little', 'none']) {
      const a = { ...straining, followUps: { pee_amount: amount } }
      expect(triage({ answers: a, context: cat }).urgency).toBe('emergency')
      expect(triage({ answers: a, context: null }).urgency).toBe('emergency')
    }
    expect(triage({ answers: straining, context: dog }).urgency).toBe(
      'call_vet',
    )
  })

  it('ignores follow-up answers for symptoms that were unticked', () => {
    const result = triage({
      answers: answers({
        symptoms: ['itching'],
        followUps: { limp_weight: 'none', wound_deep: 'yes' },
      }),
      context: dog,
    })
    expect(result.urgency).toBe('monitor')
  })

  it('only says "watch at home" when every answer reassures', () => {
    const calm = answers({
      symptoms: ['vomited_once', 'sneezing'],
      followUps: { keeps_water: 'yes' },
    })
    expect(triage({ answers: calm, context: dog }).urgency).toBe('monitor')
    expect(
      triage({ answers: { ...calm, energy: 'lower' }, context: dog }).urgency,
    ).toBe('call_vet')
  })

  it('never lowers anything: adding answers can only keep or raise the level', () => {
    const base = answers({
      symptoms: ['vomited_once'],
      followUps: { keeps_water: 'yes' },
    })
    const before = triage({ answers: base, context: dog }).urgency
    const after = triage({
      answers: { ...base, symptoms: [...base.symptoms, 'itching'] },
      context: dog,
    }).urgency
    expect(moreUrgent(after, before)).toBe(after)
  })
})

describe('triage: what it tells the owner', () => {
  const result = triage({
    answers: answers({
      eating: 'less',
      symptoms: ['vomited_repeatedly', 'limping'],
      followUps: { vomit_count: '2_3', keeps_water: 'yes', limp_weight: 'yes' },
      since: '1_3_days',
    }),
    context: context({}, { highlights: ['Weight down 8% in 30 days'] }),
  })

  it('lists common causes for what was described, without repeats', () => {
    const names = result.common_causes.map((c) => c.name)
    expect(names).toContain('Eating something it shouldn’t')
    expect(names).toContain('Dental pain')
    expect(new Set(names).size).toBe(names.length)
    expect(names.length).toBeLessThanOrEqual(6)
  })

  it('says what to watch for, ending with the emergency signs', () => {
    expect(result.watch_for).toContain(
      'Can’t keep water down, or blood in the vomit or poop',
    )
    expect(result.watch_for).toContain('Swelling, or not using the leg at all')
    expect(result.watch_for.at(-1)).toMatch(/get help now/)
  })

  it('writes a summary for the vet', () => {
    expect(result.vet_summary).toBe(
      'Rex, Labrador, 4 years. Eating: less. Vomited more than once. Limping. ' +
        'How many times has it vomited in the last 24 hours? 2–3 times. ' +
        // Unanswered questions (when it last ate) are left out.
        'Is it keeping water down? Yes. Is it putting weight on the leg? Yes, mostly. ' +
        'Started 1–3 days ago. Since then: same. Weight down 8% in 30 days.',
    )
  })
})
