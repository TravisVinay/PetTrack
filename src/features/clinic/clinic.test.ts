import { describe, expect, it } from 'vitest'
import {
  hasClinic,
  mapsHref,
  telHref,
  toClinicFields,
  validateClinicForm,
} from './clinic.ts'

describe('telHref', () => {
  it('turns typed phone numbers into tel: links', () => {
    expect(telHref('(206) 555-0142')).toBe('tel:2065550142')
    expect(telHref('206.555.0142')).toBe('tel:2065550142')
    expect(telHref(' +44 20 7946 0958 ')).toBe('tel:+442079460958')
    expect(telHref('911')).toBe('tel:911')
  })

  it('refuses things that are not phone numbers', () => {
    for (const bad of [
      null,
      undefined,
      '',
      '   ',
      'call us',
      '555-CATS',
      '12',
      '1234567890123456',
    ]) {
      expect(telHref(bad)).toBeNull()
    }
  })
})

describe('mapsHref', () => {
  it('links to a maps search for the address', () => {
    expect(mapsHref('12 Main St, Seattle')).toBe(
      'https://www.google.com/maps/search/?api=1&query=12%20Main%20St%2C%20Seattle',
    )
  })

  it('is null without an address', () => {
    expect(mapsHref('  ')).toBeNull()
    expect(mapsHref(null)).toBeNull()
  })
})

describe('hasClinic', () => {
  const none = {
    vet_clinic_name: null,
    vet_clinic_phone: null,
    vet_clinic_address: null,
  }

  it('is true when any detail is saved', () => {
    expect(hasClinic(none)).toBe(false)
    expect(hasClinic({ ...none, vet_clinic_phone: '911' })).toBe(true)
  })
})

describe('the clinic form', () => {
  const values = {
    name: 'Northside Vet',
    phone: '(206) 555-0142',
    address: '12 Main St',
  }

  it('accepts a full clinic, and an empty one', () => {
    expect(validateClinicForm(values)).toEqual({})
    expect(validateClinicForm({ name: '', phone: '', address: '' })).toEqual({})
  })

  it('asks for a real phone number', () => {
    expect(validateClinicForm({ ...values, phone: 'ask Sam' }).phone).toMatch(
      /phone number/,
    )
  })

  it('limits lengths', () => {
    const errors = validateClinicForm({
      name: 'x'.repeat(81),
      phone: '1'.repeat(31),
      address: 'x'.repeat(201),
    })
    expect(Object.keys(errors).sort()).toEqual(['address', 'name', 'phone'])
  })

  it('trims, and saves empty fields as null', () => {
    expect(
      toClinicFields({
        name: '  Northside   Vet ',
        phone: ' ',
        address: ' 12 Main St\n',
      }),
    ).toEqual({
      vet_clinic_name: 'Northside Vet',
      vet_clinic_phone: null,
      vet_clinic_address: '12 Main St',
    })
  })
})
