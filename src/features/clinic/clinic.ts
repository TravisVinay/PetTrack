import type { Household } from '../household/householdApi.ts'

export type Clinic = Pick<
  Household,
  'vet_clinic_name' | 'vet_clinic_phone' | 'vet_clinic_address'
>

export const CLINIC_NAME_MAX = 80
export const CLINIC_PHONE_MAX = 30
export const CLINIC_ADDRESS_MAX = 200

export type ClinicFormValues = { name: string; phone: string; address: string }
export type ClinicFormErrors = Partial<Record<keyof ClinicFormValues, string>>

const PHONE_CHARS = /^\+?[\d\s().-]+$/

/** True if any clinic detail is saved. */
export function hasClinic(clinic: Clinic): boolean {
  return Boolean(
    clinic.vet_clinic_name ||
    clinic.vet_clinic_phone ||
    clinic.vet_clinic_address,
  )
}

/**
 * A `tel:` link for a phone number as people type it ("(206) 555-0142",
 * "+44 20 7946 0958"), or null if it isn't a usable number.
 */
export function telHref(phone: string | null | undefined): string | null {
  const value = phone?.trim() ?? ''
  if (!value || !PHONE_CHARS.test(value)) return null
  const digits = value.replace(/\D/g, '')
  if (digits.length < 3 || digits.length > 15) return null
  return `tel:${value.startsWith('+') ? '+' : ''}${digits}`
}

/** A link that opens the address in the phone's maps app (or Google Maps). */
export function mapsHref(address: string | null | undefined): string | null {
  const value = address?.trim()
  if (!value) return null
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(value)}`
}

export function clinicToFormValues(clinic: Clinic): ClinicFormValues {
  return {
    name: clinic.vet_clinic_name ?? '',
    phone: clinic.vet_clinic_phone ?? '',
    address: clinic.vet_clinic_address ?? '',
  }
}

export function validateClinicForm(values: ClinicFormValues): ClinicFormErrors {
  const errors: ClinicFormErrors = {}
  if (values.name.trim().length > CLINIC_NAME_MAX)
    errors.name = `Keep it under ${CLINIC_NAME_MAX} characters.`
  const phone = values.phone.trim()
  if (phone && (phone.length > CLINIC_PHONE_MAX || !telHref(phone)))
    errors.phone = 'Enter a phone number, e.g. (206) 555-0142.'
  if (values.address.trim().length > CLINIC_ADDRESS_MAX)
    errors.address = `Keep it under ${CLINIC_ADDRESS_MAX} characters.`
  return errors
}

/** Form values (already validated) to what the database stores. */
export function toClinicFields(values: ClinicFormValues): Clinic {
  const clean = (s: string) => s.trim().replace(/\s+/g, ' ') || null
  return {
    vet_clinic_name: clean(values.name),
    vet_clinic_phone: clean(values.phone),
    vet_clinic_address: values.address.trim() || null,
  }
}
