import {
  cleanQuickLogs,
  feedingsError,
  parseFeedings,
} from '../logs/careRoutine.ts'
import { parseDateOnly } from './petAge.ts'

export const SPECIES = [
  { value: 'dog', label: 'Dog' },
  { value: 'cat', label: 'Cat' },
  { value: 'bird', label: 'Bird' },
  { value: 'rabbit', label: 'Rabbit' },
  { value: 'small_mammal', label: 'Small mammal' },
  { value: 'reptile', label: 'Reptile' },
  { value: 'fish', label: 'Fish' },
  { value: 'other', label: 'Other' },
] as const

export const SEXES = [
  { value: 'unknown', label: 'Not sure' },
  { value: 'female', label: 'Female' },
  { value: 'male', label: 'Male' },
] as const

export const PET_NAME_MAX = 60
export const WEIGHT_MAX_LB = 4400

// The app shows pounds; the database stores kilograms (pets.weight_kg).
const KG_PER_LB = 0.45359237

export function lbToKg(lb: number): number {
  return Math.round(lb * KG_PER_LB * 100) / 100
}

/** Pounds to one decimal place, which survives the round trip through kg. */
export function kgToLb(kg: number): number {
  return Math.round((kg / KG_PER_LB) * 10) / 10
}

export function formatWeight(kg: number): string {
  return `${kgToLb(kg)} lb`
}

export function speciesLabel(species: string): string {
  return SPECIES.find((s) => s.value === species)?.label ?? 'Other'
}

export function sexLabel(sex: string, neutered: boolean | null): string | null {
  if (sex !== 'male' && sex !== 'female') return null
  const base = sex === 'male' ? 'Male' : 'Female'
  if (neutered === true)
    return `${base}, ${sex === 'male' ? 'neutered' : 'spayed'}`
  return base
}

/** What the form holds: every field is text or a checkbox. */
export type PetFormValues = {
  name: string
  species: string
  breed: string
  sex: string
  neutered: boolean
  birthday: string
  weightLb: string
  notes: string
  /** The feeding checklist as typed: one item per line. */
  feedings: string
  /** Which of Walked / Bath / Groomed are switched on. */
  quickLogs: string[]
}

/** What gets saved: the editable columns of the pets table. */
export type PetFields = {
  name: string
  species: string
  breed: string | null
  sex: string
  neutered: boolean | null
  birthday: string | null
  weight_kg: number | null
  notes: string | null
  feedings: string[]
  quick_logs: string[]
}

export type PetFormErrors = Partial<Record<keyof PetFormValues, string>>

export const emptyPetForm: PetFormValues = {
  name: '',
  species: '',
  breed: '',
  sex: 'unknown',
  neutered: false,
  birthday: '',
  weightLb: '',
  notes: '',
  feedings: '',
  quickLogs: [],
}

export function petToFormValues(pet: PetFields): PetFormValues {
  return {
    name: pet.name,
    species: pet.species,
    breed: pet.breed ?? '',
    sex: pet.sex,
    neutered: pet.neutered === true,
    birthday: pet.birthday ?? '',
    weightLb: pet.weight_kg === null ? '' : String(kgToLb(pet.weight_kg)),
    notes: pet.notes ?? '',
    feedings: pet.feedings.join('\n'),
    quickLogs: cleanQuickLogs(pet.quick_logs),
  }
}

function parseWeight(text: string): number {
  return Number(text.trim().replace(',', '.'))
}

export function validatePetForm(
  values: PetFormValues,
  today: Date,
): PetFormErrors {
  const errors: PetFormErrors = {}
  const name = values.name.trim()

  if (!name) errors.name = "Enter your pet's name."
  else if (name.length > PET_NAME_MAX) {
    errors.name = `Keep the name under ${PET_NAME_MAX} characters.`
  }

  if (!SPECIES.some((s) => s.value === values.species)) {
    errors.species = 'Choose what kind of animal this is.'
  }

  if (values.birthday) {
    const born = parseDateOnly(values.birthday)
    const startOfToday = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate(),
    )
    if (!born) errors.birthday = 'Enter a valid date.'
    else if (born > startOfToday) {
      errors.birthday = "A birthday can't be in the future."
    }
  }

  if (values.weightLb.trim()) {
    const weight = parseWeight(values.weightLb)
    if (!Number.isFinite(weight) || weight <= 0) {
      errors.weightLb = 'Enter a weight above 0, or leave it blank.'
    } else if (weight > WEIGHT_MAX_LB) {
      errors.weightLb = `Enter a weight under ${WEIGHT_MAX_LB} lb.`
    }
  }

  const feedingProblem = feedingsError(parseFeedings(values.feedings))
  if (feedingProblem) errors.feedings = feedingProblem

  return errors
}

/** Converts valid form values to what the database stores. */
export function toPetFields(values: PetFormValues): PetFields {
  const known = values.sex === 'male' || values.sex === 'female'
  return {
    name: values.name.trim(),
    species: values.species,
    breed: values.breed.trim() || null,
    sex: known ? values.sex : 'unknown',
    neutered: known ? values.neutered : null,
    birthday: values.birthday || null,
    weight_kg: values.weightLb.trim()
      ? lbToKg(parseWeight(values.weightLb))
      : null,
    notes: values.notes.trim() || null,
    feedings: parseFeedings(values.feedings),
    quick_logs: cleanQuickLogs(values.quickLogs),
  }
}
