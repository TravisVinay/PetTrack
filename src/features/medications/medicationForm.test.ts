import { describe, expect, it } from 'vitest'
import {
  changeHowOften,
  emptyMedicationForm,
  medicationToFormValues,
  toMedicationFields,
  validateMedicationForm,
  type Medication,
  type MedicationFormValues,
} from './medicationForm.ts'

const base = (overrides: Partial<MedicationFormValues> = {}) => ({
  ...emptyMedicationForm('2026-01-10'),
  name: 'Apoquel',
  ...overrides,
})

const row: Medication = {
  id: 'm1',
  household_id: 'h1',
  pet_id: 'p1',
  name: 'Apoquel',
  dose: '16 mg',
  frequency: 'daily',
  interval_days: null,
  times_of_day: ['08:00:00', '20:00:00'],
  start_date: '2026-01-10',
  end_date: null,
  active: true,
  notes: null,
  created_at: '2026-01-10T00:00:00Z',
}

describe('the medication form', () => {
  it('starts as once a day at 8 AM from today', () => {
    expect(emptyMedicationForm('2026-01-10')).toMatchObject({
      howOften: 'once_daily',
      times: ['08:00'],
      startDate: '2026-01-10',
      endDate: '',
    })
  })

  it('switches between how-often options, keeping times it can', () => {
    const once = base({ times: ['07:30'] })
    const twice = changeHowOften(once, 'twice_daily')
    expect(twice.times).toEqual(['07:30', '20:00'])
    expect(changeHowOften(twice, 'weekly').times).toEqual(['07:30'])
    expect(changeHowOften(twice, 'as_needed').times).toEqual([])
    expect(changeHowOften(base({ times: [] }), 'once_daily').times).toEqual([
      '08:00',
    ])
  })

  it('saves each how-often option as the database expects', () => {
    expect(toMedicationFields(base())).toMatchObject({
      frequency: 'daily',
      times_of_day: ['08:00'],
      interval_days: null,
    })
    expect(
      toMedicationFields(
        base({ howOften: 'twice_daily', times: ['20:00', '08:00'] }),
      ),
    ).toMatchObject({ frequency: 'daily', times_of_day: ['08:00', '20:00'] })
    expect(
      toMedicationFields(base({ howOften: 'every_n_days', intervalDays: '3' })),
    ).toMatchObject({ frequency: 'every_n_days', interval_days: 3 })
    expect(toMedicationFields(base({ howOften: 'weekly' }))).toMatchObject({
      frequency: 'weekly',
      interval_days: null,
    })
    expect(
      toMedicationFields(base({ howOften: 'as_needed', times: [] })),
    ).toMatchObject({ frequency: 'as_needed', times_of_day: [] })
  })

  it('trims text and turns empty optional fields into nothing', () => {
    expect(
      toMedicationFields(
        base({ name: '  Pro  Heart ', dose: ' ', notes: '  ', endDate: '' }),
      ),
    ).toMatchObject({
      name: 'Pro Heart',
      dose: null,
      notes: null,
      end_date: null,
    })
  })

  it('reads a saved medication back into the form', () => {
    expect(medicationToFormValues(row)).toMatchObject({
      howOften: 'twice_daily',
      times: ['08:00', '20:00'],
      dose: '16 mg',
      endDate: '',
    })
    expect(
      medicationToFormValues({
        ...row,
        frequency: 'every_n_days',
        interval_days: 3,
        times_of_day: ['09:00:00'],
      }),
    ).toMatchObject({ howOften: 'every_n_days', intervalDays: '3' })
    expect(
      medicationToFormValues({ ...row, frequency: 'as_needed' }),
    ).toMatchObject({ howOften: 'as_needed', times: [] })
  })

  it('round-trips through the database shape', () => {
    const values = medicationToFormValues(row)
    expect(toMedicationFields(values)).toMatchObject({
      frequency: 'daily',
      times_of_day: ['08:00', '20:00'],
    })
  })
})

describe('validateMedicationForm', () => {
  it('accepts a complete form', () => {
    expect(validateMedicationForm(base())).toEqual({})
  })

  it('needs a name', () => {
    expect(validateMedicationForm(base({ name: '  ' })).name).toBeDefined()
    expect(
      validateMedicationForm(base({ name: 'x'.repeat(81) })).name,
    ).toBeDefined()
  })

  it('needs a sensible number of days for "every few days"', () => {
    for (const bad of ['', '1', '2.5', '91', 'abc']) {
      expect(
        validateMedicationForm(
          base({ howOften: 'every_n_days', intervalDays: bad }),
        ).intervalDays,
      ).toBeDefined()
    }
    expect(
      validateMedicationForm(
        base({ howOften: 'every_n_days', intervalDays: '14' }),
      ),
    ).toEqual({})
  })

  it('needs a time for each dose, all different', () => {
    expect(validateMedicationForm(base({ times: [''] })).times).toBeDefined()
    expect(
      validateMedicationForm(
        base({ howOften: 'twice_daily', times: ['08:00', '08:00'] }),
      ).times,
    ).toMatch(/different/)
    expect(
      validateMedicationForm(base({ howOften: 'as_needed', times: [] })),
    ).toEqual({})
  })

  it('needs a start date and an end date not before it', () => {
    expect(
      validateMedicationForm(base({ startDate: '' })).startDate,
    ).toBeDefined()
    expect(
      validateMedicationForm(base({ endDate: '2026-01-09' })).endDate,
    ).toMatch(/before/)
    expect(validateMedicationForm(base({ endDate: '2026-01-10' }))).toEqual({})
  })
})
