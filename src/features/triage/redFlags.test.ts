import { describe, expect, it } from 'vitest'
import { SPECIES } from '../pets/petForm.ts'
import {
  RED_FLAGS,
  TOXINS,
  checkRedFlags,
  mightBe,
  redFlagsFor,
  toxinsFor,
  type RedFlagId,
} from './redFlags.ts'
import doc from '../../../docs/SYMPTOM_CHECKER.md?raw'

const ids = (items: { id: string }[]) => items.map((item) => item.id)

describe('the red-flag list', () => {
  it('matches the design doc, in order', () => {
    expect(ids([...RED_FLAGS])).toEqual([
      'breathing',
      'collapse',
      'seizure',
      'gums',
      'bleeding',
      'trauma',
      'bloat',
      'urinary_blockage',
      'toxin',
      'eye',
      'bloody_vomit_diarrhea',
      'severe_pain',
    ])
  })

  it('has as many rules as the design doc lists', () => {
    const section = doc
      .split('## 1. Red flags')[1]
      .split('The list lives in one file')[0]
    const bullets = section.split('\n').filter((line) => line.startsWith('- '))
    expect(bullets).toHaveLength(RED_FLAGS.length)
  })

  it('has unique ids and a question and reason for every flag', () => {
    expect(new Set(ids([...RED_FLAGS])).size).toBe(RED_FLAGS.length)
    for (const flag of RED_FLAGS) {
      expect(flag.label.trim()).not.toBe('')
      expect(flag.why.trim()).not.toBe('')
    }
  })

  it('lists every poison from the design doc', () => {
    expect(ids([...TOXINS])).toEqual([
      'chocolate',
      'xylitol',
      'grapes',
      'onion_garlic',
      'lilies',
      'human_meds',
      'antifreeze',
      'rat_poison',
    ])
  })
})

describe('checkRedFlags: every rule sends you to the emergency screen', () => {
  it.each(RED_FLAGS.map((flag) => flag.id))('%s', (id: RedFlagId) => {
    const result = checkRedFlags({ flags: [id] })
    expect(result.isEmergency).toBe(true)
    expect(ids(result.flags)).toEqual([id])
  })

  it.each(TOXINS.map((toxin) => toxin.id))(
    'naming %s counts as the poison flag',
    (id) => {
      const result = checkRedFlags({ flags: [], toxins: [id] })
      expect(result.isEmergency).toBe(true)
      expect(ids(result.flags)).toEqual(['toxin'])
      expect(ids(result.toxins)).toEqual([id])
    },
  )
})

describe('checkRedFlags', () => {
  it('is not an emergency when nothing is ticked', () => {
    expect(checkRedFlags({ flags: [] })).toEqual({
      flags: [],
      toxins: [],
      isEmergency: false,
    })
    expect(checkRedFlags({ flags: [], toxins: [] }).isEmergency).toBe(false)
  })

  it('returns every match once, in list order', () => {
    const result = checkRedFlags({
      flags: ['severe_pain', 'breathing', 'severe_pain'],
    })
    expect(ids(result.flags)).toEqual(['breathing', 'severe_pain'])
  })

  it('reports the poison flag once when it is ticked and poisons are named', () => {
    const result = checkRedFlags({
      flags: ['toxin'],
      toxins: ['grapes', 'chocolate'],
    })
    expect(ids(result.flags)).toEqual(['toxin'])
    expect(ids(result.toxins)).toEqual(['chocolate', 'grapes'])
  })

  it('treats the poison flag alone (poison unknown) as an emergency', () => {
    const result = checkRedFlags({ flags: ['toxin'] })
    expect(result.isEmergency).toBe(true)
    expect(result.toxins).toEqual([])
  })

  it('ignores ids it does not know rather than crashing', () => {
    const result = checkRedFlags({
      flags: ['made_up' as RedFlagId, 'seizure'],
    })
    expect(ids(result.flags)).toEqual(['seizure'])
  })
})

describe('species-specific rules', () => {
  it('only rules a species out when it is known', () => {
    expect(mightBe('cat', 'cat')).toBe(true)
    expect(mightBe('dog', 'cat')).toBe(false)
    expect(mightBe('small_mammal', 'rabbit', 'small_mammal')).toBe(true)
    for (const unknown of [null, undefined, 'other', 'ferret'])
      expect(mightBe(unknown, 'cat')).toBe(true)
  })

  it('asks about bloat for dogs, not cats', () => {
    expect(ids(redFlagsFor('dog'))).toContain('bloat')
    expect(ids(redFlagsFor('cat'))).not.toContain('bloat')
  })

  it('asks about a blocked bladder for cats, not dogs', () => {
    expect(ids(redFlagsFor('cat'))).toContain('urinary_blockage')
    expect(ids(redFlagsFor('dog'))).not.toContain('urinary_blockage')
  })

  it('offers lilies as a poison for cats, not dogs', () => {
    expect(ids(toxinsFor('cat'))).toContain('lilies')
    expect(ids(toxinsFor('dog'))).not.toContain('lilies')
  })

  it('asks every species the general questions', () => {
    const general = RED_FLAGS.filter((flag) => flag.species === 'all')
    for (const { value } of SPECIES) {
      expect(ids(redFlagsFor(value))).toEqual(
        expect.arrayContaining(ids(general)),
      )
    }
  })

  it('asks only the general questions for species with no special rules', () => {
    for (const species of [
      'bird',
      'rabbit',
      'small_mammal',
      'reptile',
      'fish',
    ]) {
      expect(redFlagsFor(species)).toHaveLength(RED_FLAGS.length - 2)
      expect(toxinsFor(species)).toHaveLength(TOXINS.length - 1)
    }
  })

  it('asks everything when the species is "other" or unknown', () => {
    expect(redFlagsFor('other')).toHaveLength(RED_FLAGS.length)
    expect(toxinsFor('other')).toHaveLength(TOXINS.length)
    expect(redFlagsFor('')).toHaveLength(RED_FLAGS.length)
  })

  it('keeps questions in list order', () => {
    const order = ids([...RED_FLAGS])
    const asked = ids(redFlagsFor('dog'))
    expect(asked).toEqual(order.filter((id) => asked.includes(id)))
  })

  it('still counts a flag the owner ticked for another species (cautious)', () => {
    // e.g. a male dog that can't pee: the owner knows best.
    const result = checkRedFlags({ flags: ['urinary_blockage'] })
    expect(result.isEmergency).toBe(true)
  })
})
