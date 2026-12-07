/**
 * Reminders for the top of Today: doses owed now or soon, vet visits today
 * or tomorrow, and pets that haven't had a bath in a while. A plain function
 * of data the Today page already loads, so it can be tested.
 */

import {
  appointmentTitle,
  formatAppointmentTime,
  type Appointment,
} from '../appointments/appointments.ts'
import { startOfDay } from '../logs/careRoutine.ts'
import { formatTime, todaysDoses, type Dose } from '../medications/schedule.ts'
import type { MedicationSchedule } from '../medications/schedule.ts'

/** Doses due within this long show as "due soon". */
export const DOSE_SOON_MS = 60 * 60_000
/** "No bath in N days" from this many days, for pets with Bath in their routine. */
export const BATH_DAYS = 30

const DAY_MS = 86_400_000

export type ReminderKind = 'dose' | 'appointment' | 'bath'

export type Reminder = {
  id: string
  kind: ReminderKind
  /** 'now' needs doing now (overdue dose, visit today); 'soon' is a heads-up. */
  level: 'now' | 'soon'
  text: string
  /** Where tapping it goes. */
  to: string
  /** When the dose or visit is due; null for "no bath in N days". */
  at: Date | null
}

type PetInfo = { id: string; name: string; quick_logs: readonly string[] }
type Med = MedicationSchedule & {
  id: string
  pet_id: string
  name: string
  doses: readonly Dose[]
}
type Visit = Pick<Appointment, 'id' | 'pet_id' | 'starts_at' | 'reason'>
type LastLog = { pet_id: string; type: string; logged_at: string }

export type ReminderInput = {
  pets: readonly PetInfo[]
  /** Null while loading or if it failed: those reminders are left out. */
  medications: readonly Med[] | null
  appointments: readonly Visit[] | null
  lastLogs: readonly LastLog[] | null
  now: Date
}

function doseReminders(
  meds: readonly Med[],
  petName: (id: string) => string | null,
  now: Date,
): Reminder[] {
  const out: Reminder[] = []
  for (const med of meds) {
    const pet = petName(med.pet_id)
    if (pet === null) continue
    for (const slot of todaysDoses(med, med.doses, now)) {
      const time = formatTime(slot.at)
      const id = `dose:${med.id}:${slot.at.toISOString()}`
      if (slot.status === 'overdue')
        out.push({
          id,
          kind: 'dose',
          level: 'now',
          text: `${pet}: ${med.name} was due at ${time}`,
          to: '#today-meds',
          at: slot.at,
        })
      else if (
        slot.status === 'next' &&
        slot.at.getTime() - now.getTime() <= DOSE_SOON_MS
      )
        out.push({
          id,
          kind: 'dose',
          level: 'soon',
          text: `${pet}: ${med.name} due at ${time}`,
          to: '#today-meds',
          at: slot.at,
        })
    }
  }
  return out
}

function appointmentReminders(
  visits: readonly Visit[],
  petName: (id: string) => string | null,
  now: Date,
): Reminder[] {
  const today = startOfDay(now).getTime()
  return visits
    .filter((v) => {
      const at = new Date(v.starts_at).getTime()
      // From now until the end of tomorrow.
      return at >= now.getTime() && at < today + 2 * DAY_MS
    })
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
    .flatMap((v): Reminder[] => {
      const pet = petName(v.pet_id)
      if (pet === null) return []
      const isToday = new Date(v.starts_at).getTime() < today + DAY_MS
      const reason = v.reason?.trim() ? ` (${appointmentTitle(v)})` : ''
      return [
        {
          id: `appointment:${v.id}`,
          kind: 'appointment',
          level: isToday ? 'now' : 'soon',
          text: `${formatAppointmentTime(v.starts_at, now)}: ${pet}’s vet visit${reason}`,
          to: `/health/appointments/${v.id}/edit`,
          at: new Date(v.starts_at),
        },
      ]
    })
}

function bathReminders(
  pets: readonly PetInfo[],
  lastLogs: readonly LastLog[],
  now: Date,
): Reminder[] {
  return pets.flatMap((pet): Reminder[] => {
    if (!pet.quick_logs.includes('bath')) return []
    const last = lastLogs.find((l) => l.pet_id === pet.id && l.type === 'bath')
    // Never logged: nothing to measure from, so don't nag.
    if (!last) return []
    const days = Math.floor(
      (startOfDay(now).getTime() -
        startOfDay(new Date(last.logged_at)).getTime()) /
        DAY_MS,
    )
    if (days < BATH_DAYS) return []
    return [
      {
        id: `bath:${pet.id}`,
        kind: 'bath',
        level: 'soon',
        text: `${pet.name}: no bath in ${days} days`,
        to: `/pets/${pet.id}`,
        at: null,
      },
    ]
  })
}

const ORDER: Record<ReminderKind, number> = { dose: 0, appointment: 1, bath: 2 }

/** All reminders, things to do now first, then by kind. */
export function reminders(input: ReminderInput): Reminder[] {
  const names = new Map(input.pets.map((p) => [p.id, p.name]))
  const petName = (id: string) => names.get(id) ?? null
  const all = [
    ...(input.medications
      ? doseReminders(input.medications, petName, input.now)
      : []),
    ...(input.appointments
      ? appointmentReminders(input.appointments, petName, input.now)
      : []),
    ...(input.lastLogs
      ? bathReminders(input.pets, input.lastLogs, input.now)
      : []),
  ]
  // Stable sort keeps time order within each group.
  return all.sort(
    (a, b) =>
      Number(b.level === 'now') - Number(a.level === 'now') ||
      ORDER[a.kind] - ORDER[b.kind],
  )
}
