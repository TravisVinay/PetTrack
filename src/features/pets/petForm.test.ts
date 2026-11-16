import { describe, expect, it } from 'vitest'
import {
  emptyPetForm,
  formatWeight,
  kgToLb,
  lbToKg,
  petToFormValues,
  sexLabel,
  speciesLabel,
  toPetFields,
  validatePetForm,
  type PetFormValues,
} from './petForm.ts'

const today = new Date(2026, 10, 15)

const valid: PetFormValues = {
  ...emptyPetForm,
  name: 'Rex',
  species: 'dog',
}

describe('validatePetForm', () => {
  it('accepts a pet with only a name and species', () => {
    expect(validatePetForm(valid, today)).toEqual({})
  })

  it('requires a name and a species', () => {
    const errors = validatePetForm(emptyPetForm, today)

    expect(errors.name).toBeDefined()
    expect(errors.species).toBeDefined()
  })

  it('rejects a name that is only spaces or too long', () => {
    expect(validatePetForm({ ...valid, name: '   ' }, today).name).toBeDefined()
    expect(
      validatePetForm({ ...valid, name: 'x'.repeat(61) }, today).name,
    ).toBeDefined()
  })

  it('rejects an unknown species', () => {
    expect(
      validatePetForm({ ...valid, species: 'dragon' }, today).species,
    ).toBeDefined()
  })

  it('accepts a birthday today or earlier, rejects the future', () => {
    expect(
      validatePetForm({ ...valid, birthday: '2026-11-15' }, today),
    ).toEqual({})
    expect(
      validatePetForm({ ...valid, birthday: '2026-11-16' }, today).birthday,
    ).toMatch(/future/)
    expect(
      validatePetForm({ ...valid, birthday: 'nonsense' }, today).birthday,
    ).toMatch(/valid date/)
  })

  it.each(['0', '-3', 'heavy', '4401'])('rejects weight %s', (weightLb) => {
    expect(
      validatePetForm({ ...valid, weightLb }, today).weightLb,
    ).toBeDefined()
  })

  it.each(['4', '4.25', '4,5', ' 30 '])('accepts weight %s', (weightLb) => {
    expect(validatePetForm({ ...valid, weightLb }, today)).toEqual({})
  })
})

describe('toPetFields', () => {
  it('trims text and turns blanks into null', () => {
    expect(
      toPetFields({ ...valid, name: '  Rex ', breed: '  ', notes: '' }),
    ).toEqual({
      name: 'Rex',
      species: 'dog',
      breed: null,
      sex: 'unknown',
      neutered: null,
      birthday: null,
      weight_kg: null,
      notes: null,
      feedings: [],
      quick_logs: [],
    })
  })

  it('keeps filled-in values and parses the weight', () => {
    expect(
      toPetFields({
        name: 'Mia',
        species: 'cat',
        breed: 'Tabby',
        sex: 'female',
        neutered: true,
        birthday: '2022-04-01',
        weightLb: '9,5',
        notes: 'Shy',
        feedings: ' Breakfast \n\nDinner\ndinner',
        quickLogs: ['groomed', 'bath'],
      }),
    ).toEqual({
      name: 'Mia',
      species: 'cat',
      breed: 'Tabby',
      sex: 'female',
      neutered: true,
      birthday: '2022-04-01',
      weight_kg: 4.31,
      notes: 'Shy',
      feedings: ['Breakfast', 'Dinner'],
      quick_logs: ['bath', 'groomed'],
    })
  })

  it('does not record neutered when the sex is unknown', () => {
    expect(
      toPetFields({ ...valid, sex: 'unknown', neutered: true }).neutered,
    ).toBeNull()
  })

  it('round-trips through petToFormValues', () => {
    const fields = toPetFields({
      ...valid,
      sex: 'male',
      neutered: false,
      weightLb: '12.5',
      birthday: '2020-01-02',
    })

    expect(toPetFields(petToFormValues(fields))).toEqual(fields)
  })
})

describe('weight in pounds', () => {
  it('converts pounds to kilograms for storage', () => {
    expect(lbToKg(10)).toBe(4.54)
    expect(lbToKg(27.5)).toBe(12.47)
  })

  it('shows stored kilograms as pounds', () => {
    expect(kgToLb(4.54)).toBe(10)
    expect(formatWeight(12.47)).toBe('27.5 lb')
  })

  it('gives back the pounds the user typed, for every tenth of a pound', () => {
    for (let tenths = 1; tenths <= 3000; tenths++) {
      const lb = tenths / 10
      expect(kgToLb(lbToKg(lb))).toBe(lb)
    }
  })

  it('fills the edit form in pounds', () => {
    const fields = toPetFields({ ...valid, weightLb: '27.5' })

    expect(petToFormValues(fields).weightLb).toBe('27.5')
  })
})

describe('labels', () => {
  it('names species', () => {
    expect(speciesLabel('small_mammal')).toBe('Small mammal')
    expect(speciesLabel('???')).toBe('Other')
  })

  it('describes sex and neuter status', () => {
    expect(sexLabel('male', true)).toBe('Male, neutered')
    expect(sexLabel('female', true)).toBe('Female, spayed')
    expect(sexLabel('female', false)).toBe('Female')
    expect(sexLabel('unknown', null)).toBeNull()
  })
})
