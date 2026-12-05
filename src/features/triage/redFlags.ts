/**
 * Emergency red flags: situations where the answer is always "contact a vet
 * now". Plain code, no AI, and it runs before anything else in the symptom
 * check. If any flag matches, the app goes straight to the emergency screen.
 * Nothing later (including the triage rules) may lower that urgency.
 *
 * The list follows docs/SYMPTOM_CHECKER.md ("Red flags"). Keep the two in step,
 * and add a test in redFlags.test.ts for every rule.
 */

import { SPECIES } from '../pets/petForm.ts'

/** Every species a pet can be (pets.species in the database). */
export type Species = (typeof SPECIES)[number]['value']

export type RedFlag = {
  id: RedFlagId
  /** The question as the owner sees it: a short yes/no checkbox. */
  label: string
  /** Which pets the question is asked about. */
  species: 'all' | readonly Species[]
  /** Shown on the emergency screen: why this can't wait. */
  why: string
}

export const RED_FLAGS = [
  {
    id: 'breathing',
    label: 'Trouble breathing or choking',
    species: 'all',
    why: 'A pet that can’t get enough air can get worse within minutes.',
  },
  {
    id: 'collapse',
    label: 'Collapsed, can’t stand, or not responding',
    species: 'all',
    why: 'Collapse or not responding can mean a problem with the heart, blood or brain.',
  },
  {
    id: 'seizure',
    label: 'Having or just had a seizure',
    species: 'all',
    why: 'Seizures need a vet to find the cause, and long or repeated ones are dangerous.',
  },
  {
    id: 'gums',
    label: 'Gums are pale, white, grey or blue',
    species: 'all',
    why: 'Pale or blue gums can mean blood loss, shock or not enough oxygen.',
  },
  {
    id: 'bleeding',
    label: 'Heavy bleeding that won’t stop',
    species: 'all',
    why: 'Losing a lot of blood quickly is life-threatening.',
  },
  {
    id: 'trauma',
    label: 'Hit by a car, a serious fall or another major injury',
    species: 'all',
    why: 'Injuries inside the body may not show at first, even if your pet seems fine.',
  },
  {
    id: 'bloat',
    label: 'Swollen or hard belly, trying to vomit but nothing comes up',
    species: ['dog'],
    why: 'This can be bloat (a twisted stomach), which can be fatal within hours without surgery.',
  },
  {
    id: 'urinary_blockage',
    label: 'Straining to pee with little or nothing coming out',
    species: ['cat'],
    why: 'This can be a blocked bladder, especially in male cats, and is fatal without quick treatment.',
  },
  {
    id: 'toxin',
    label: 'Ate or licked something that might be poisonous',
    species: 'all',
    why: 'Many poisons do the most harm before signs appear, and early treatment works best.',
  },
  {
    id: 'eye',
    label: 'Eye injury, or an eye suddenly bulging',
    species: 'all',
    why: 'Eye injuries can cost the eye if not treated quickly.',
  },
  {
    id: 'bloody_vomit_diarrhea',
    label: 'Vomiting or diarrhea again and again, with blood',
    species: 'all',
    why: 'Repeated bloody vomiting or diarrhea can quickly lead to dangerous fluid and blood loss.',
  },
  {
    id: 'severe_pain',
    label: 'In severe pain: crying out, or won’t let you touch an area',
    species: 'all',
    why: 'Severe pain is often a sign of a serious problem and needs treatment.',
  },
] as const satisfies readonly (Omit<RedFlag, 'id'> & { id: string })[]

export type RedFlagId = (typeof RED_FLAGS)[number]['id']

export type Toxin = {
  id: ToxinId
  label: string
  species: 'all' | readonly Species[]
}

/**
 * Common poisons, offered under the 'toxin' flag. Picking one is optional
 * detail; the flag on its own is enough to make it an emergency.
 */
export const TOXINS = [
  { id: 'chocolate', label: 'Chocolate', species: 'all' },
  {
    id: 'xylitol',
    label: 'Xylitol (sugar-free gum, candy or peanut butter)',
    species: 'all',
  },
  { id: 'grapes', label: 'Grapes or raisins', species: 'all' },
  { id: 'onion_garlic', label: 'Onions or garlic', species: 'all' },
  { id: 'lilies', label: 'Lilies (any part, even pollen)', species: ['cat'] },
  { id: 'human_meds', label: 'Human medicine', species: 'all' },
  { id: 'antifreeze', label: 'Antifreeze', species: 'all' },
  { id: 'rat_poison', label: 'Rat or mouse poison', species: 'all' },
] as const satisfies readonly (Omit<Toxin, 'id'> & { id: string })[]

export type ToxinId = (typeof TOXINS)[number]['id']

function appliesTo(
  item: { species: 'all' | readonly Species[] },
  species: string,
): boolean {
  if (item.species === 'all') return true
  if ((item.species as readonly string[]).includes(species)) return true
  // For "other" (or a species we don't know) we can't rule a question out.
  return species === 'other' || !SPECIES.some((s) => s.value === species)
}

/**
 * True unless we know the pet is none of these kinds. A missing, "other" or
 * unrecognised species can't be ruled out, so species-specific dangers apply.
 */
export function mightBe(
  species: string | null | undefined,
  ...kinds: Species[]
): boolean {
  return species == null || appliesTo({ species: kinds }, species)
}

/** The red-flag questions to ask about a pet of this species, in order. */
export function redFlagsFor(species: string): RedFlag[] {
  return RED_FLAGS.filter((flag) => appliesTo(flag, species))
}

/** The poisons to offer for a pet of this species, in order. */
export function toxinsFor(species: string): Toxin[] {
  return TOXINS.filter((toxin) => appliesTo(toxin, species))
}

export type RedFlagInput = {
  /** The red-flag boxes the owner ticked. */
  flags: readonly RedFlagId[]
  /** Poisons picked under the 'toxin' flag, if any. */
  toxins?: readonly ToxinId[]
}

export type RedFlagResult = {
  /** Matched flags, in list order. Any match means: emergency screen. */
  flags: RedFlag[]
  /** Poisons named, so the emergency screen can show poison hotlines. */
  toxins: Toxin[]
  isEmergency: boolean
}

/**
 * Which red flags the owner's answers trigger.
 *
 * Errs toward caution: every ticked flag counts, even one not usually asked
 * for this species (the owner is looking at the pet; we aren't), and naming a
 * poison counts as the 'toxin' flag even if that box wasn't ticked.
 */
export function checkRedFlags(input: RedFlagInput): RedFlagResult {
  const toxins = TOXINS.filter((toxin) => input.toxins?.includes(toxin.id))
  const ticked = new Set<string>(input.flags)
  if (toxins.length > 0) ticked.add('toxin')

  const flags = RED_FLAGS.filter((flag) => ticked.has(flag.id))
  return { flags, toxins, isEmergency: flags.length > 0 }
}
