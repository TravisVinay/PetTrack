import type { Tables, TablesInsert } from '../../lib/database.types.ts'
import { parseDateOnly, toDateOnly } from '../pets/petAge.ts'

export type Appointment = Tables<'appointments'>

export type AppointmentFields = Pick<
  TablesInsert<'appointments'>,
  'starts_at' | 'clinic' | 'reason' | 'notes'
>

export const REASON_MAX = 120
export const CLINIC_MAX = 80
export const APPOINTMENT_NOTES_MAX = 500

/**
 * A visit stays under "Upcoming" (and on Today) until this long after it
 * starts, so it doesn't vanish while you're in the waiting room.
 */
export const VISIT_LENGTH_MS = 2 * 60 * 60 * 1000

/** Upcoming soonest first; past most recent first. */
export function splitAppointments<A extends Pick<Appointment, 'starts_at'>>(
  appointments: readonly A[],
  now: Date,
): { upcoming: A[]; past: A[] } {
  const time = (a: A) => new Date(a.starts_at).getTime()
  const cutoff = now.getTime() - VISIT_LENGTH_MS
  const upcoming = appointments
    .filter((a) => time(a) >= cutoff)
    .sort((a, b) => time(a) - time(b))
  const past = appointments
    .filter((a) => time(a) < cutoff)
    .sort((a, b) => time(b) - time(a))
  return { upcoming, past }
}

/** The next visit, or null. */
export function nextAppointment<A extends Pick<Appointment, 'starts_at'>>(
  appointments: readonly A[],
  now: Date,
): A | null {
  return splitAppointments(appointments, now).upcoming[0] ?? null
}

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

/**
 * When a visit is, in words: "Today, 3:30 PM", "Tomorrow, 9:00 AM",
 * "Fri, Jan 16, 10:15 AM", or with the year if it isn't this year.
 */
export function formatAppointmentTime(
  startsAt: string,
  now: Date,
  locale?: string,
): string {
  const at = new Date(startsAt)
  if (Number.isNaN(at.getTime())) return ''
  const time = at.toLocaleTimeString(locale, {
    hour: 'numeric',
    minute: '2-digit',
  })
  const days = Math.round(
    (startOfDay(at).getTime() - startOfDay(now).getTime()) / 86_400_000,
  )
  if (days === 0) return `Today, ${time}`
  if (days === 1) return `Tomorrow, ${time}`
  if (days === -1) return `Yesterday, ${time}`
  const date = at.toLocaleDateString(locale, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: at.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  })
  return `${date}, ${time}`
}

export type AppointmentFormValues = {
  petId: string
  /** 'YYYY-MM-DD' */
  date: string
  /** 'HH:MM' */
  time: string
  clinic: string
  reason: string
  notes: string
}

export type AppointmentFormErrors = Partial<
  Record<keyof AppointmentFormValues, string>
>

export function emptyAppointmentForm(
  petId: string,
  clinic: string | null,
  now: Date,
): AppointmentFormValues {
  const tomorrow = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
  )
  return {
    petId,
    date: toDateOnly(tomorrow),
    time: '09:00',
    clinic: clinic ?? '',
    reason: '',
    notes: '',
  }
}

function pad(n: number) {
  return String(n).padStart(2, '0')
}

export function appointmentToFormValues(
  appointment: Appointment,
): AppointmentFormValues {
  const at = new Date(appointment.starts_at)
  return {
    petId: appointment.pet_id,
    date: toDateOnly(at),
    time: `${pad(at.getHours())}:${pad(at.getMinutes())}`,
    clinic: appointment.clinic ?? '',
    reason: appointment.reason ?? '',
    notes: appointment.notes ?? '',
  }
}

function parseTime(value: string): [number, number] | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value)
  if (!match) return null
  const [h, m] = [Number(match[1]), Number(match[2])]
  return h <= 23 && m <= 59 ? [h, m] : null
}

export function validateAppointmentForm(
  values: AppointmentFormValues,
): AppointmentFormErrors {
  const errors: AppointmentFormErrors = {}
  if (!values.petId) errors.petId = 'Choose which pet the visit is for.'
  if (!parseDateOnly(values.date)) errors.date = 'Choose the date.'
  if (!parseTime(values.time)) errors.time = 'Choose the time.'
  if (values.clinic.trim().length > CLINIC_MAX)
    errors.clinic = `Keep it under ${CLINIC_MAX} characters.`
  if (values.reason.trim().length > REASON_MAX)
    errors.reason = `Keep it under ${REASON_MAX} characters.`
  if (values.notes.trim().length > APPOINTMENT_NOTES_MAX)
    errors.notes = `Keep it under ${APPOINTMENT_NOTES_MAX} characters.`
  return errors
}

/** Form values (already validated) to what the database stores. */
export function toAppointmentFields(
  values: AppointmentFormValues,
): AppointmentFields {
  const day = parseDateOnly(values.date)!
  const [h, m] = parseTime(values.time)!
  const startsAt = new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
    h,
    m,
  )
  const clean = (s: string) => s.trim().replace(/\s+/g, ' ') || null
  return {
    starts_at: startsAt.toISOString(),
    clinic: clean(values.clinic),
    reason: clean(values.reason),
    notes: values.notes.trim() || null,
  }
}

/** What a visit is called in lists: its reason, or else "Vet visit". */
export function appointmentTitle(appointment: Pick<Appointment, 'reason'>) {
  return appointment.reason?.trim() || 'Vet visit'
}
