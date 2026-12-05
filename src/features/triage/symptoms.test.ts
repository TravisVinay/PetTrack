import { describe, expect, it } from 'vitest'
import { RED_FLAGS } from './redFlags.ts'
import {
  SYMPTOM_GROUPS,
  describeAnswers,
  describesSomething,
  emptyAnswers,
  impliedRedFlags,
  validateAnswers,
  type SymptomAnswers,
} from './symptoms.ts'

const answers = (overrides: Partial<SymptomAnswers>): SymptomAnswers => ({
  ...emptyAnswers(),
  ...overrides,
})

describe('SYMPTOM_GROUPS', () => {
  it('covers the groups in the design doc', () => {
    expect(SYMPTOM_GROUPS.map((g) => g.id)).toEqual([
      'vomiting',
      'stool',
      'urination',
      'breathing',
      'movement',
      'skin',
      'eyes_ears',
      'behavior',
    ])
  })

  it('has unique symptom ids', () => {
    const ids = SYMPTOM_GROUPS.flatMap((g) => g.symptoms.map((s) => s.id))
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('only points at red flags that exist', () => {
    const flagIds = RED_FLAGS.map((f) => f.id as string)
    for (const group of SYMPTOM_GROUPS) {
      for (const symptom of group.symptoms) {
        if ('redFlag' in symptom) expect(flagIds).toContain(symptom.redFlag)
      }
    }
  })
})

describe('impliedRedFlags', () => {
  it('treats red flags described in other words as red flags', () => {
    expect(impliedRedFlags(answers({ symptoms: ['vomit_blood'] }))).toEqual([
      'bloody_vomit_diarrhea',
    ])
    expect(impliedRedFlags(answers({ symptoms: ['stool_blood'] }))).toEqual([
      'bloody_vomit_diarrhea',
    ])
    expect(impliedRedFlags(answers({ symptoms: ['pee_straining'] }))).toEqual([
      'urinary_blockage',
    ])
    expect(impliedRedFlags(answers({ symptoms: ['breathing_hard'] }))).toEqual([
      'breathing',
    ])
  })

  it('treats a cat straining in the litter box as a possible blockage', () => {
    const straining = answers({ symptoms: ['constipated'] })
    expect(impliedRedFlags(straining, 'cat')).toEqual(['urinary_blockage'])
    // Unknown species can't rule out a cat.
    expect(impliedRedFlags(straining)).toEqual(['urinary_blockage'])
    expect(impliedRedFlags(straining, 'other')).toEqual(['urinary_blockage'])
    expect(impliedRedFlags(straining, 'dog')).toEqual([])
    // ...unless the owner says pee is coming out normally.
    expect(
      impliedRedFlags(
        answers({
          symptoms: ['constipated'],
          followUps: { pee_amount: 'yes' },
        }),
        'cat',
      ),
    ).toEqual([])
  })

  it('lists each flag once', () => {
    expect(
      impliedRedFlags(answers({ symptoms: ['vomit_blood', 'stool_blood'] })),
    ).toEqual(['bloody_vomit_diarrhea'])
  })

  it('finds nothing in everyday symptoms', () => {
    expect(
      impliedRedFlags(
        answers({ symptoms: ['vomited_once', 'limping', 'itching'] }),
      ),
    ).toEqual([])
  })
})

describe('validateAnswers', () => {
  it('needs something described and when it started', () => {
    expect(Object.keys(validateAnswers(emptyAnswers())).sort()).toEqual([
      'describe',
      'since',
    ])
  })

  it('accepts any one way of describing it', () => {
    for (const a of [
      answers({ symptoms: ['limping'] }),
      answers({ eating: 'less' }),
      answers({ drinking: 'more' }),
      answers({ energy: 'very_low' }),
      answers({ details: 'Keeps licking her paw' }),
    ]) {
      expect(describesSomething(a)).toBe(true)
      expect(validateAnswers({ ...a, since: 'today' })).toEqual({})
    }
  })

  it('does not count blank text as describing anything', () => {
    expect(describesSomething(answers({ details: '   ' }))).toBe(false)
  })

  it('limits the free text', () => {
    expect(
      validateAnswers(answers({ since: 'today', details: 'x'.repeat(1001) }))
        .details,
    ).toMatch(/1000/)
  })
})

describe('describeAnswers', () => {
  it('turns the answers into lines to read to the vet', () => {
    expect(
      describeAnswers({
        eating: 'less',
        drinking: 'normal',
        energy: 'lower',
        symptoms: ['vomited_repeatedly', 'diarrhea'],
        since: '1_3_days',
        trend: 'worse',
        details: '  Ate part of a sock? ',
        followUps: {},
      }),
    ).toEqual([
      'Eating: less',
      'Energy: lower',
      'Vomited more than once',
      'Diarrhea',
      'Started 1–3 days ago',
      'Since then: worse',
      'Owner’s words: “Ate part of a sock?”',
    ])
  })

  it('says when it started in plain words', () => {
    const started = (since: SymptomAnswers['since']) =>
      describeAnswers(answers({ since }))
    expect(started('under_1h')).toEqual(['Started under an hour ago'])
    expect(started('today')).toEqual(['Started today'])
    expect(started('longer')).toEqual(['Started more than 3 days ago'])
  })
})
