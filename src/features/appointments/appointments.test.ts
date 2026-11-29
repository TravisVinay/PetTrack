import { describe, expect, it } from 'vitest'
import {
  appointmentTitle,
  appointmentToFormValues,
  emptyAppointmentForm,
  formatAppointmentTime,
  nextAppointment,
  splitAppointments,
  toAppointmentFields,
  validateAppointmentForm,
  type Appointment,
} from './appointments.ts'

const at = (y: number, mo: number, d: number, h = 0, mi = 0) =>
  new Date(y, mo - 1, d, h, mi)

function appt(id: string, startsAt: Date): Appointment {
  return {
    id,
    household_id: 'h1',
    pet_id: 'p1',
    starts_at: startsAt.toISOString(),
    clinic: null,
    reason: null,
    notes: null,
    created_at: '2026-01-01T00:00:00Z',
  }
}

// Monday 12 January 2026, noon.
const now = at(2026, 1, 12, 12)

describe('splitAppointments', () => {
  const list = [
    appt('feb', at(2026, 2, 3, 9)),
    appt('dec', at(2025, 12, 1, 9)),
    appt('tomorrow', at(2026, 1, 13, 15)),
    appt('jan5', at(2026, 1, 5, 10)),
    appt('this-morning', at(2026, 1, 12, 8)),
    appt('in-progress', at(2026, 1, 12, 10, 30)),
  ]

  it('puts upcoming visits soonest first and past ones latest first', () => {
    const { upcoming, past } = splitAppointments(list, now)
    expect(upcoming.map((a) => a.id)).toEqual([
      'in-progress',
      'tomorrow',
      'feb',
    ])
    expect(past.map((a) => a.id)).toEqual(['this-morning', 'jan5', 'dec'])
  })

  it('keeps a visit upcoming for two hours after it starts', () => {
    const visit = [appt('v', at(2026, 1, 12, 10))]
    expect(splitAppointments(visit, at(2026, 1, 12, 12)).upcoming).toHaveLength(
      1,
    )
    expect(splitAppointments(visit, at(2026, 1, 12, 12, 1)).past).toHaveLength(
      1,
    )
  })

  it('does not change the list it was given', () => {
    const copy = [...list]
    splitAppointments(list, now)
    expect(list).toEqual(copy)
  })
})

describe('nextAppointment', () => {
  it('is the soonest upcoming visit', () => {
    const list = [appt('later', at(2026, 3, 1)), appt('soon', at(2026, 1, 20))]
    expect(nextAppointment(list, now)?.id).toBe('soon')
  })

  it('is null when every visit is in the past', () => {
    expect(nextAppointment([appt('old', at(2025, 6, 1))], now)).toBeNull()
    expect(nextAppointment([], now)).toBeNull()
  })
})

describe('formatAppointmentTime', () => {
  const fmt = (d: Date) => formatAppointmentTime(d.toISOString(), now, 'en-US')

  it('says today, tomorrow or yesterday', () => {
    expect(fmt(at(2026, 1, 12, 15, 30))).toBe('Today, 3:30 PM')
    expect(fmt(at(2026, 1, 13, 9))).toBe('Tomorrow, 9:00 AM')
    expect(fmt(at(2026, 1, 11, 9))).toBe('Yesterday, 9:00 AM')
  })

  it('gives the date otherwise, with the year only if it differs', () => {
    expect(fmt(at(2026, 1, 16, 10, 15))).toBe('Fri, Jan 16, 10:15 AM')
    expect(fmt(at(2025, 12, 30, 10))).toBe('Tue, Dec 30, 2025, 10:00 AM')
  })

  it('is empty for a bad timestamp', () => {
    expect(formatAppointmentTime('nope', now)).toBe('')
  })
})

describe('the appointment form', () => {
  const valid = {
    petId: 'p1',
    date: '2026-01-16',
    time: '10:15',
    clinic: ' Northside  Vet ',
    reason: ' Annual checkup ',
    notes: ' Bring vaccine records\n',
  }

  it('starts tomorrow at 9 with the household clinic filled in', () => {
    expect(emptyAppointmentForm('p1', 'Northside Vet', now)).toEqual({
      petId: 'p1',
      date: '2026-01-13',
      time: '09:00',
      clinic: 'Northside Vet',
      reason: '',
      notes: '',
    })
  })

  it('accepts a valid visit, including one in the past', () => {
    expect(validateAppointmentForm(valid)).toEqual({})
    expect(validateAppointmentForm({ ...valid, date: '2025-03-01' })).toEqual(
      {},
    )
  })

  it('needs a pet, a date and a time', () => {
    const errors = validateAppointmentForm({
      ...valid,
      petId: '',
      date: '2026-02-30',
      time: '25:00',
    })
    expect(Object.keys(errors).sort()).toEqual(['date', 'petId', 'time'])
  })

  it('limits lengths', () => {
    const errors = validateAppointmentForm({
      ...valid,
      clinic: 'x'.repeat(81),
      reason: 'x'.repeat(121),
      notes: 'x'.repeat(501),
    })
    expect(Object.keys(errors).sort()).toEqual(['clinic', 'notes', 'reason'])
  })

  it('saves the local date and time, trimmed, with empty fields as null', () => {
    expect(toAppointmentFields(valid)).toEqual({
      starts_at: at(2026, 1, 16, 10, 15).toISOString(),
      clinic: 'Northside Vet',
      reason: 'Annual checkup',
      notes: 'Bring vaccine records',
    })
    expect(
      toAppointmentFields({ ...valid, clinic: '', reason: ' ', notes: '' }),
    ).toMatchObject({ clinic: null, reason: null, notes: null })
  })

  it('round-trips a saved visit back into the form', () => {
    const saved = {
      ...appt('a1', at(2026, 1, 16, 10, 15)),
      clinic: 'Northside Vet',
      reason: 'Annual checkup',
    }
    expect(appointmentToFormValues(saved)).toEqual({
      petId: 'p1',
      date: '2026-01-16',
      time: '10:15',
      clinic: 'Northside Vet',
      reason: 'Annual checkup',
      notes: '',
    })
  })
})

describe('appointmentTitle', () => {
  it('uses the reason, or "Vet visit"', () => {
    expect(appointmentTitle({ reason: 'Dental cleaning' })).toBe(
      'Dental cleaning',
    )
    expect(appointmentTitle({ reason: '  ' })).toBe('Vet visit')
    expect(appointmentTitle({ reason: null })).toBe('Vet visit')
  })
})
