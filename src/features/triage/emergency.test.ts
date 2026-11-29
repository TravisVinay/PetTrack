import { describe, expect, it } from 'vitest'
import {
  POISON_HOTLINES,
  emergencyCheck,
  emergencyPath,
  readEmergencyParams,
  showPoisonHotlines,
} from './emergency.ts'
import { checkRedFlags } from './redFlags.ts'

function paramsOf(path: string) {
  return new URLSearchParams(path.split('?')[1])
}

describe('POISON_HOTLINES', () => {
  it('lists ASPCA and Pet Poison Helpline with matching tap-to-call links', () => {
    expect(POISON_HOTLINES.map((h) => h.name)).toEqual([
      'ASPCA Animal Poison Control',
      'Pet Poison Helpline',
    ])
    for (const line of POISON_HOTLINES) {
      expect(line.tel).toBe(`tel:+1${line.phone.replace(/\D/g, '')}`)
    }
  })

  it('has the numbers checked on 2026-11-29', () => {
    expect(POISON_HOTLINES.map((h) => h.phone)).toEqual([
      '(888) 426-4435',
      '(855) 764-7661',
    ])
  })
})

describe('showPoisonHotlines', () => {
  it('is true for the toxin flag, or a named poison on its own', () => {
    expect(showPoisonHotlines(checkRedFlags({ flags: ['toxin'] }))).toBe(true)
    expect(
      showPoisonHotlines(checkRedFlags({ flags: [], toxins: ['grapes'] })),
    ).toBe(true)
  })

  it('is false for other emergencies', () => {
    expect(showPoisonHotlines(checkRedFlags({ flags: ['seizure'] }))).toBe(
      false,
    )
  })
})

describe('the emergency link', () => {
  it('round-trips pet, flags and poisons', () => {
    const path = emergencyPath({
      checkId: 'c1',
      petId: 'p1',
      flags: ['seizure', 'toxin'],
      toxins: ['chocolate', 'xylitol'],
    })
    expect(path.startsWith('/health/check/emergency?')).toBe(true)

    const read = readEmergencyParams(paramsOf(path))
    expect(read.checkId).toBe('c1')
    expect(read.petId).toBe('p1')
    expect(read.result.flags.map((f) => f.id)).toEqual(['seizure', 'toxin'])
    expect(read.result.toxins.map((t) => t.id)).toEqual([
      'chocolate',
      'xylitol',
    ])
  })

  it('works without a pet', () => {
    const path = emergencyPath({
      checkId: 'c1',
      petId: null,
      flags: ['bleeding'],
      toxins: [],
    })
    expect(readEmergencyParams(paramsOf(path)).petId).toBeNull()
  })

  it('drops ids it does not know', () => {
    const read = readEmergencyParams(
      new URLSearchParams('flags=seizure,made_up,&toxins=nope,grapes'),
    )
    expect(read.result.flags.map((f) => f.id)).toEqual(['seizure', 'toxin'])
    expect(read.result.toxins.map((t) => t.id)).toEqual(['grapes'])
  })

  it('reads an empty link as no flags', () => {
    const read = readEmergencyParams(new URLSearchParams(''))
    expect(read.result.flags).toEqual([])
    expect(read.checkId).toBeNull()
  })
})

describe('emergencyCheck', () => {
  it('is an emergency decided by the red flags alone, with no triage result', () => {
    const now = new Date('2026-01-12T20:00:00Z')
    const check = emergencyCheck({
      id: 'c1',
      petId: 'p1',
      householdId: 'h1',
      result: checkRedFlags({ flags: ['seizure'], toxins: ['lilies'] }),
      now,
    })
    expect(check).toEqual({
      id: 'c1',
      pet_id: 'p1',
      household_id: 'h1',
      input: { flags: ['seizure', 'toxin'], toxins: ['lilies'] },
      red_flags: ['seizure', 'toxin'],
      result: null,
      urgency: 'emergency',
      created_at: '2026-01-12T20:00:00.000Z',
    })
  })
})
