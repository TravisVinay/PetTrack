import { describe, expect, it } from 'vitest'
import {
  FOLLOW_UPS,
  activeFollowUps,
  describeFollowUps,
  followUpRedFlags,
  followUpsFor,
} from './followUps.ts'
import {
  emptyAnswers,
  impliedRedFlags,
  type SymptomAnswers,
} from './symptoms.ts'

const answers = (overrides: Partial<SymptomAnswers>): SymptomAnswers => ({
  ...emptyAnswers(),
  ...overrides,
})

const ids = (a: SymptomAnswers) => followUpsFor(a).map((f) => f.id)

describe('followUpsFor', () => {
  it('asks nothing extra when nothing is chosen', () => {
    expect(ids(emptyAnswers())).toEqual([])
  })

  it('asks only about what was chosen', () => {
    expect(ids(answers({ symptoms: ['vomited_once'] }))).toEqual([
      'vomit_count',
      'keeps_water',
    ])
    expect(ids(answers({ symptoms: ['limping', 'lump'] }))).toEqual([
      'limp_weight',
      'lump_fast',
    ])
  })

  it('asks whether pee is coming out when it strains to poop', () => {
    expect(ids(answers({ symptoms: ['constipated'] }))).toEqual(['pee_amount'])
  })

  it('asks about the last meal when eating changed, and standing when energy is very low', () => {
    expect(ids(answers({ eating: 'less' }))).toEqual(['last_meal'])
    expect(ids(answers({ eating: 'none' }))).toEqual(['last_meal'])
    expect(ids(answers({ energy: 'very_low' }))).toEqual(['can_stand'])
    expect(ids(answers({ energy: 'lower' }))).toEqual([])
  })

  it('has unique ids and at least two options each', () => {
    const all = FOLLOW_UPS.map((f) => f.id)
    expect(new Set(all).size).toBe(all.length)
    for (const f of FOLLOW_UPS) expect(f.options.length).toBeGreaterThan(1)
  })
})

describe('follow-up answers', () => {
  it('drops answers to questions that no longer apply', () => {
    const a = answers({
      symptoms: ['limping'],
      followUps: { limp_weight: 'none', keeps_water: 'no' },
    })
    expect(activeFollowUps(a)).toEqual({ limp_weight: 'none' })
  })

  it('turns "can’t stand" and "no pee" into red flags', () => {
    expect(
      followUpRedFlags(
        answers({ energy: 'very_low', followUps: { can_stand: 'no' } }),
      ),
    ).toEqual(['collapse'])
    for (const amount of ['little', 'none']) {
      expect(
        impliedRedFlags(
          answers({
            symptoms: ['peeing_more'],
            followUps: { pee_amount: amount },
          }),
        ),
      ).toEqual(['urinary_blockage'])
    }
    expect(
      followUpRedFlags(
        answers({
          symptoms: ['peeing_more'],
          followUps: { pee_amount: 'yes' },
        }),
      ),
    ).toEqual([])
  })

  it('ignores a red-flag answer to a question that no longer applies', () => {
    expect(
      followUpRedFlags(answers({ followUps: { can_stand: 'no' } })),
    ).toEqual([])
  })

  it('describes the answers for the vet', () => {
    expect(
      describeFollowUps(
        answers({
          symptoms: ['vomited_repeatedly'],
          followUps: { vomit_count: '4_plus' },
        }),
      ),
    ).toEqual(['How many times has it vomited in the last 24 hours? 4 or more'])
  })
})
