/**
 * What the emergency screen shows and saves. Plain functions so they can be
 * tested; nothing here touches the network.
 */

import {
  RED_FLAGS,
  TOXINS,
  checkRedFlags,
  type RedFlagId,
  type RedFlagResult,
  type ToxinId,
} from './redFlags.ts'

export type Hotline = {
  name: string
  /** As shown on screen. */
  phone: string
  /** For the tap-to-call link. */
  tel: string
  note: string
}

/**
 * Pet poison hotlines (US, 24/7, both charge a per-case fee).
 * Numbers checked on each service's own website on 2026-11-29:
 * aspca.org/pet-care/aspca-poison-control and petpoisonhelpline.com.
 * Fees vary, so the app doesn't quote one.
 */
export const POISON_HOTLINES: readonly Hotline[] = [
  {
    name: 'ASPCA Animal Poison Control',
    phone: '(888) 426-4435',
    tel: 'tel:+18884264435',
    note: '24/7 · a fee may apply',
  },
  {
    name: 'Pet Poison Helpline',
    phone: '(855) 764-7661',
    tel: 'tel:+18557647661',
    note: '24/7 · a fee may apply',
  },
]

/** Opens a maps search for emergency vets near the phone's location. */
export const EMERGENCY_VET_SEARCH_URL =
  'https://www.google.com/maps/search/?api=1&query=emergency%20vet%20open%20now'

/** True when the poison hotlines should be shown. */
export function showPoisonHotlines(result: RedFlagResult): boolean {
  return result.flags.some((flag) => flag.id === 'toxin')
}

/** The emergency screen's link: which pet, which flags, which check record. */
export function emergencyPath(params: {
  checkId: string
  petId: string | null
  flags: readonly RedFlagId[]
  toxins: readonly ToxinId[]
}): string {
  const search = new URLSearchParams({ check: params.checkId })
  if (params.petId) search.set('pet', params.petId)
  search.set('flags', params.flags.join(','))
  if (params.toxins.length > 0) search.set('toxins', params.toxins.join(','))
  return `/health/check/emergency?${search.toString()}`
}

const FLAG_IDS = new Set<string>(RED_FLAGS.map((f) => f.id))
const TOXIN_IDS = new Set<string>(TOXINS.map((t) => t.id))

function list(value: string | null): string[] {
  return (value ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
}

/**
 * Reads the emergency screen's link back. Unknown ids are dropped; the
 * screen is shown whatever comes back, since landing here means someone
 * thought it was an emergency.
 */
export function readEmergencyParams(search: URLSearchParams): {
  checkId: string | null
  petId: string | null
  result: RedFlagResult
} {
  const flags = list(search.get('flags')).filter((id) =>
    FLAG_IDS.has(id),
  ) as RedFlagId[]
  const toxins = list(search.get('toxins')).filter((id) =>
    TOXIN_IDS.has(id),
  ) as ToxinId[]
  return {
    checkId: search.get('check'),
    petId: search.get('pet'),
    result: checkRedFlags({ flags, toxins }),
  }
}

/** A symptom_checks row for a check the red flags alone decided. */
export type EmergencyCheck = {
  id: string
  pet_id: string
  household_id: string
  input: { flags: RedFlagId[]; toxins: ToxinId[] }
  red_flags: RedFlagId[]
  result: null
  urgency: 'emergency'
  /** When the owner saw the emergency screen (the row may be saved later). */
  created_at: string
}

export function emergencyCheck(params: {
  id: string
  petId: string
  householdId: string
  result: RedFlagResult
  now: Date
}): EmergencyCheck {
  const flags = params.result.flags.map((f) => f.id)
  return {
    id: params.id,
    pet_id: params.petId,
    household_id: params.householdId,
    input: { flags, toxins: params.result.toxins.map((t) => t.id) },
    red_flags: flags,
    // No AI ran: the red flags alone set the urgency, and it is final.
    result: null,
    urgency: 'emergency',
    created_at: params.now.toISOString(),
  }
}
