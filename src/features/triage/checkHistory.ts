/**
 * Showing saved symptom checks: urgency badges, one-line summaries for the
 * history list, the text to share with a vet, and merging checks still
 * waiting to be sent from this phone into the list.
 */

import { RED_FLAGS, TOXINS } from './redFlags.ts'
import type { SymptomCheckRow, SymptomInput, Urgency } from './symptomCheck.ts'
import { describeAnswers } from './symptoms.ts'
import type { TriageResult } from './triageRules.ts'

/** A check as read back from the database (or from this phone). */
export type SavedCheck = SymptomCheckRow & { created_by?: string | null }

export const URGENCY_INFO: Record<Urgency, { label: string; badge: string }> = {
  emergency: { label: 'Emergency', badge: 'bg-red-700 text-white' },
  vet_24h: {
    label: 'Vet within 24 h',
    badge: 'bg-urgent-24h text-urgent-24h-ink',
  },
  call_vet: {
    label: 'Call your vet',
    badge: 'bg-urgent-call text-urgent-call-ink',
  },
  monitor: {
    label: 'Watch at home',
    badge: 'bg-urgent-watch text-urgent-watch-ink',
  },
}

/** Unknown values (an old or edited row) read as "call your vet", never less. */
export function urgencyOf(value: string): Urgency {
  return value in URGENCY_INFO ? (value as Urgency) : 'call_vet'
}

function inputOf(check: SavedCheck): Partial<SymptomInput> {
  const input = check.input
  return input && typeof input === 'object' && !Array.isArray(input)
    ? (input as unknown as Partial<SymptomInput>)
    : {}
}

/** The triage rules' answer, if this check has one. */
export function resultOf(check: SavedCheck): TriageResult | null {
  const r = check.result
  return r && typeof r === 'object' && !Array.isArray(r)
    ? (r as unknown as TriageResult)
    : null
}

function flagLabels(check: SavedCheck): string[] {
  return check.red_flags.flatMap((id) => {
    const flag = RED_FLAGS.find((f) => f.id === id)
    return flag ? [flag.label] : []
  })
}

/** Poisons named in an emergency check. */
export function toxinLabels(check: SavedCheck): string[] {
  const ids = inputOf(check).toxins ?? []
  return ids.flatMap((id) => {
    const toxin = TOXINS.find((t) => t.id === id)
    return toxin ? [toxin.label] : []
  })
}

/** What happened, in a few words, for the history list. */
export function checkSummary(check: SavedCheck, maxItems = 2): string {
  const items =
    check.red_flags.length > 0
      ? flagLabels(check)
      : describeAnswers(
          inputOf(check).answers ?? {
            eating: 'normal',
            drinking: 'normal',
            energy: 'normal',
            symptoms: [],
            since: null,
            trend: null,
            details: '',
            followUps: {},
          },
        ).filter(
          (line) => !/^(Started|Since then|Owner’s words|.*\?)/.test(line),
        )
  if (items.length === 0) return 'Symptom check'
  const shown = items.slice(0, maxItems).join(', ')
  return items.length > maxItems
    ? `${shown} +${items.length - maxItems} more`
    : shown
}

/** Text to send or read to the vet. */
export function shareText(check: SavedCheck, petName: string): string {
  const result = resultOf(check)
  if (result?.vet_summary) return result.vet_summary
  const parts: string[] = []
  const flags = flagLabels(check)
  if (flags.length > 0) parts.push(`Emergency signs: ${flags.join('; ')}.`)
  const toxins = toxinLabels(check)
  if (toxins.length > 0) parts.push(`May have eaten: ${toxins.join(', ')}.`)
  const input = inputOf(check)
  if (input.answers) parts.push(describeAnswers(input.answers).join('. ') + '.')
  if (input.context?.highlights.length)
    parts.push(input.context.highlights.join('. ') + '.')
  return [`${petName}.`, ...parts].join(' ')
}

/**
 * The pet's checks for the history list: saved ones plus any still waiting
 * on this phone (marked pending), newest first, each listed once.
 */
export function mergeHistory(
  saved: readonly SavedCheck[],
  pending: readonly SymptomCheckRow[],
  petId: string,
): (SavedCheck & { pending: boolean })[] {
  const ids = new Set(saved.map((c) => c.id))
  return [
    ...saved.map((c) => ({ ...c, pending: false })),
    ...pending
      .filter((c) => c.pet_id === petId && !ids.has(c.id))
      .map((c) => ({ ...c, pending: true })),
  ].sort(
    (a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  )
}
