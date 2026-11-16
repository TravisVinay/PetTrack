import { describe, expect, it } from 'vitest'
import { validateHouseholdForm } from './householdForm.ts'

describe('validateHouseholdForm', () => {
  it('accepts normal names', () => {
    expect(
      validateHouseholdForm({
        householdName: 'The Riveras',
        displayName: 'Sam',
      }),
    ).toEqual({})
  })

  it('rejects empty or whitespace-only names', () => {
    expect(
      validateHouseholdForm({ householdName: '   ', displayName: '' }),
    ).toEqual({
      householdName: 'Give your household a name.',
      displayName: 'Enter the name others will see.',
    })
  })

  it('rejects names longer than the database allows', () => {
    const errors = validateHouseholdForm({
      householdName: 'h'.repeat(81),
      displayName: 'd'.repeat(41),
    })

    expect(errors.householdName).toMatch(/under 80/)
    expect(errors.displayName).toMatch(/under 40/)
  })

  it('measures length after trimming', () => {
    expect(
      validateHouseholdForm({
        householdName: `  ${'h'.repeat(80)}  `,
        displayName: `  ${'d'.repeat(40)}  `,
      }),
    ).toEqual({})
  })
})
