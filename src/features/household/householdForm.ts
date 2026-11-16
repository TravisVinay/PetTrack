export const HOUSEHOLD_NAME_MAX = 80
export const DISPLAY_NAME_MAX = 40

export type HouseholdFormValues = {
  householdName: string
  displayName: string
}

export type HouseholdFormErrors = Partial<
  Record<keyof HouseholdFormValues, string>
>

/** Mirrors the length checks in the database so users get a friendly message first. */
export function validateHouseholdForm(
  values: HouseholdFormValues,
): HouseholdFormErrors {
  const errors: HouseholdFormErrors = {}
  const householdName = values.householdName.trim()
  const displayName = values.displayName.trim()

  if (!householdName) {
    errors.householdName = 'Give your household a name.'
  } else if (householdName.length > HOUSEHOLD_NAME_MAX) {
    errors.householdName = `Keep it under ${HOUSEHOLD_NAME_MAX} characters.`
  }

  if (!displayName) {
    errors.displayName = 'Enter the name others will see.'
  } else if (displayName.length > DISPLAY_NAME_MAX) {
    errors.displayName = `Keep it under ${DISPLAY_NAME_MAX} characters.`
  }

  return errors
}
