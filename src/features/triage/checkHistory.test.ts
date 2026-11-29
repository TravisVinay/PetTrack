import { describe, expect, it } from 'vitest'
import {
  checkSummary,
  mergeHistory,
  resultOf,
  shareText,
  urgencyOf,
  type SavedCheck,
} from './checkHistory.ts'
import { emergencyCheck } from './emergency.ts'
import { checkRedFlags } from './redFlags.ts'
import { triageCheck } from './symptomCheck.ts'
import { emptyAnswers, type SymptomAnswers } from './symptoms.ts'
import { triage } from './triageRules.ts'

const now = new Date('2026-01-12T20:00:00Z')

function emergency(id = 'e1', at = now): SavedCheck {
  return emergencyCheck({
    id,
    petId: 'p1',
    householdId: 'h1',
    result: checkRedFlags({ flags: ['seizure'], toxins: ['chocolate'] }),
    now: at,
  })
}

function triaged(
  overrides: Partial<SymptomAnswers>,
  id = 't1',
  at = now,
): SavedCheck {
  const answers = { ...emptyAnswers(), since: 'today' as const, ...overrides }
  return triageCheck({
    id,
    petId: 'p1',
    householdId: 'h1',
    answers,
    context: null,
    result: triage({ answers, context: null, species: 'dog' }),
    now: at,
  })
}

describe('urgencyOf', () => {
  it('reads unknown values as "call your vet", never lower', () => {
    expect(urgencyOf('vet_24h')).toBe('vet_24h')
    expect(urgencyOf('fine')).toBe('call_vet')
  })
})

describe('checkSummary', () => {
  it('names the red flags of an emergency check', () => {
    expect(checkSummary(emergency())).toBe(
      'Having or just had a seizure, Ate or licked something that might be poisonous',
    )
  })

  it('names the main symptoms of a triage check, not the timing', () => {
    expect(
      checkSummary(
        triaged({
          eating: 'less',
          symptoms: ['limping', 'itching'],
          followUps: { limp_weight: 'yes' },
          trend: 'same',
        }),
      ),
    ).toBe('Eating: less, Limping +1 more')
  })

  it('falls back to "Symptom check"', () => {
    expect(checkSummary(triaged({ details: '' }))).toBe('Symptom check')
    expect(checkSummary({ ...triaged({}), input: 'odd' })).toBe('Symptom check')
  })
})

describe('shareText', () => {
  it('uses the triage rules’ vet summary', () => {
    const check = triaged({ symptoms: ['limping'] })
    expect(shareText(check, 'Rex')).toBe(resultOf(check)!.vet_summary)
    expect(shareText(check, 'Rex')).toMatch(/Limping/)
  })

  it('describes an emergency check', () => {
    expect(shareText(emergency(), 'Rex')).toBe(
      'Rex. Emergency signs: Having or just had a seizure; Ate or licked something that might be poisonous. May have eaten: Chocolate.',
    )
  })
})

describe('mergeHistory', () => {
  it('lists saved and waiting checks once each, newest first', () => {
    const old = triaged(
      { symptoms: ['itching'] },
      'old',
      new Date('2026-01-01'),
    )
    const saved = [old, emergency('e1', new Date('2026-01-10'))]
    const pending = [
      triaged({ symptoms: ['limping'] }, 'new', new Date('2026-01-12')),
      emergency('e1', new Date('2026-01-10')), // already saved
      { ...emergency('other-pet'), pet_id: 'p2' },
    ]
    const list = mergeHistory(saved, pending, 'p1')
    expect(list.map((c) => [c.id, c.pending])).toEqual([
      ['new', true],
      ['e1', false],
      ['old', false],
    ])
  })
})
