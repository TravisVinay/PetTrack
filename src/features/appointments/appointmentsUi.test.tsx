import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Clinic } from '../clinic/clinic.ts'
import type { CurrentHousehold } from '../household/householdApi.ts'
import { HouseholdContext } from '../household/householdContext.ts'
import HealthPage from '../health/HealthPage.tsx'
import QuickLogProvider from '../logs/QuickLogProvider.tsx'
import type { Pet } from '../pets/petsApi.ts'
import type { Appointment } from './appointments.ts'
import AppointmentFormPage from './AppointmentFormPage.tsx'
import NextAppointment from './NextAppointment.tsx'
import { useAppointments } from './useAppointments.ts'

const db = vi.hoisted(() => ({
  appointments: [] as Appointment[],
  clinic: {
    vet_clinic_name: null,
    vet_clinic_phone: null,
    vet_clinic_address: null,
  } as Clinic,
}))

const api = vi.hoisted(() => ({
  listAppointments: vi.fn(),
  getAppointment: vi.fn(),
  createAppointment: vi.fn(),
  updateAppointment: vi.fn(),
  deleteAppointment: vi.fn(),
}))
vi.mock('./appointmentsApi.ts', () => api)

const clinicApi = vi.hoisted(() => ({
  getClinic: vi.fn(),
  updateClinic: vi.fn(),
}))
vi.mock('../clinic/clinicApi.ts', () => clinicApi)

const petsApi = vi.hoisted(() => ({ listPets: vi.fn() }))
vi.mock('../pets/petsApi.ts', () => petsApi)

vi.mock('../household/useHouseholdChanges.ts', () => ({
  useHouseholdChanges: () => {},
}))

const household = {
  household: { id: 'h1', name: 'The Riveras' },
  role: 'owner',
  displayName: 'Alice',
} as CurrentHousehold

const rex = { id: 'p1', name: 'Rex' } as Pet
const mia = { id: 'p2', name: 'Mia' } as Pet

const at = (y: number, mo: number, d: number, h = 0, mi = 0) =>
  new Date(y, mo - 1, d, h, mi)

function appt(overrides: Partial<Appointment>): Appointment {
  return {
    id: 'a1',
    household_id: 'h1',
    pet_id: 'p1',
    starts_at: at(2026, 1, 13, 15, 30).toISOString(),
    clinic: 'Northside Vet',
    reason: 'Annual checkup',
    notes: null,
    created_at: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

/** NextAppointment as the Today page uses it, with the shared load. */
function NextOnToday() {
  const appointments = useAppointments()
  return <NextAppointment pets={[rex, mia]} appointments={appointments} />
}

function renderAt(path: string) {
  return render(
    <HouseholdContext.Provider value={household}>
      <MemoryRouter initialEntries={[path]}>
        <QuickLogProvider>
          <Routes>
            <Route path="health" element={<HealthPage />} />
            <Route
              path="health/appointments/new"
              element={<AppointmentFormPage />}
            />
            <Route
              path="health/appointments/:appointmentId/edit"
              element={<AppointmentFormPage />}
            />
            <Route path="today" element={<NextOnToday />} />
          </Routes>
        </QuickLogProvider>
      </MemoryRouter>
    </HouseholdContext.Provider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers({ toFake: ['Date'] })
  // Monday 12 January 2026, noon local time.
  vi.setSystemTime(at(2026, 1, 12, 12))
  db.appointments = []
  db.clinic = {
    vet_clinic_name: null,
    vet_clinic_phone: null,
    vet_clinic_address: null,
  }
  api.listAppointments.mockImplementation(async () => db.appointments)
  api.getAppointment.mockImplementation(
    async (id: string) => db.appointments.find((a) => a.id === id) ?? null,
  )
  clinicApi.getClinic.mockImplementation(async () => db.clinic)
  clinicApi.updateClinic.mockImplementation(async (_id: string, c: Clinic) => {
    db.clinic = c
  })
  petsApi.listPets.mockResolvedValue([mia, rex])
})
afterEach(() => vi.useRealTimers())

describe('the Health page', () => {
  it('lists upcoming visits soonest first and past ones latest first', async () => {
    db.appointments = [
      appt({
        id: 'old',
        reason: 'Vaccines',
        starts_at: at(2025, 11, 3, 9).toISOString(),
      }),
      appt({
        id: 'feb',
        reason: 'Dental',
        pet_id: 'p2',
        starts_at: at(2026, 2, 3, 9).toISOString(),
      }),
      appt({
        id: 'jan5',
        reason: 'Limping',
        starts_at: at(2026, 1, 5, 10).toISOString(),
      }),
      appt({ id: 'soon' }),
    ]
    renderAt('/health')

    await screen.findByText('Annual checkup')
    const [upcoming, past] = screen.getAllByRole('list')
    expect(
      within(upcoming)
        .getAllByRole('link')
        .map((l) => l.textContent),
    ).toEqual([
      'Annual checkupRex · Northside VetTomorrow, 3:30 PM',
      'DentalMia · Northside VetTue, Feb 3, 9:00 AM',
    ])
    expect(
      within(past)
        .getAllByRole('link')
        .map((l) => l.querySelector('p')!.textContent),
    ).toEqual(['Limping', 'Vaccines'])
  })

  it('says when there are no upcoming visits', async () => {
    renderAt('/health')
    expect(
      await screen.findByText('No upcoming vet visits.'),
    ).toBeInTheDocument()
  })

  it('shows the clinic with a tap-to-call link and a maps link', async () => {
    db.clinic = {
      vet_clinic_name: 'Northside Vet',
      vet_clinic_phone: '(206) 555-0142',
      vet_clinic_address: '12 Main St, Seattle',
    }
    renderAt('/health')

    const call = await screen.findByRole('link', {
      name: 'Call Northside Vet · (206) 555-0142',
    })
    expect(call).toHaveAttribute('href', 'tel:2065550142')
    expect(
      screen.getByRole('link', { name: '12 Main St, Seattle' }),
    ).toHaveAttribute('href', expect.stringContaining('maps'))
  })

  it('saves the clinic, after checking the phone number', async () => {
    const user = userEvent.setup()
    renderAt('/health')

    await user.click(
      await screen.findByRole('button', { name: 'Add your vet clinic' }),
    )
    await user.type(screen.getByLabelText('Clinic name'), 'Northside Vet')
    await user.type(screen.getByLabelText('Phone'), 'ask Sam')
    await user.click(screen.getByRole('button', { name: 'Save clinic' }))

    expect(screen.getByText(/Enter a phone number/)).toBeInTheDocument()
    expect(clinicApi.updateClinic).not.toHaveBeenCalled()

    await user.clear(screen.getByLabelText('Phone'))
    await user.type(screen.getByLabelText('Phone'), '206-555-0142')
    await user.click(screen.getByRole('button', { name: 'Save clinic' }))

    expect(clinicApi.updateClinic).toHaveBeenCalledWith('h1', {
      vet_clinic_name: 'Northside Vet',
      vet_clinic_phone: '206-555-0142',
      vet_clinic_address: null,
    })
    expect(
      await screen.findByRole('link', { name: /Call Northside Vet/ }),
    ).toHaveAttribute('href', 'tel:2065550142')
  })
})

describe('the appointment form', () => {
  it('adds a visit for the chosen pet, with the clinic filled in', async () => {
    const user = userEvent.setup()
    db.clinic = { ...db.clinic, vet_clinic_name: 'Northside Vet' }
    renderAt('/health/appointments/new')

    const clinic = await screen.findByLabelText(/Clinic/)
    expect(clinic).toHaveValue('Northside Vet')
    expect(screen.getByLabelText('Date')).toHaveValue('2026-01-13')

    // Two pets, so one must be chosen.
    await user.click(screen.getByRole('button', { name: 'Add appointment' }))
    expect(screen.getByText(/Choose which pet/)).toBeInTheDocument()

    await user.selectOptions(screen.getByLabelText('Pet'), 'Mia')
    await user.type(screen.getByLabelText(/Reason/), 'Dental cleaning')
    await user.clear(screen.getByLabelText('Time'))
    await user.type(screen.getByLabelText('Time'), '10:15')
    await user.click(screen.getByRole('button', { name: 'Add appointment' }))

    expect(api.createAppointment).toHaveBeenCalledWith(
      { id: 'p2', householdId: 'h1' },
      {
        starts_at: at(2026, 1, 13, 10, 15).toISOString(),
        clinic: 'Northside Vet',
        reason: 'Dental cleaning',
        notes: null,
      },
    )
    expect(
      await screen.findByRole('heading', { name: 'Health' }),
    ).toBeInTheDocument()
  })

  it('picks the pet from the link', async () => {
    renderAt('/health/appointments/new?pet=p1')
    expect(await screen.findByLabelText('Pet')).toHaveValue('p1')
  })

  it('edits a visit (the pet stays fixed)', async () => {
    const user = userEvent.setup()
    db.appointments = [appt({})]
    renderAt('/health/appointments/a1/edit')

    expect(await screen.findByLabelText(/Reason/)).toHaveValue('Annual checkup')
    expect(screen.getByText('Rex')).toBeInTheDocument()
    expect(screen.queryByLabelText('Pet')).not.toBeInTheDocument()

    await user.type(screen.getByLabelText(/Notes/), 'Bring records')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(api.updateAppointment).toHaveBeenCalledWith(
      'a1',
      expect.objectContaining({
        starts_at: at(2026, 1, 13, 15, 30).toISOString(),
        notes: 'Bring records',
      }),
    )
  })

  it('deletes a visit after confirming', async () => {
    const user = userEvent.setup()
    db.appointments = [appt({})]
    renderAt('/health/appointments/a1/edit')

    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    expect(api.deleteAppointment).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Yes, delete' }))

    expect(api.deleteAppointment).toHaveBeenCalledWith('a1')
  })

  it('says so when the visit no longer exists', async () => {
    renderAt('/health/appointments/gone/edit')
    expect(
      await screen.findByText(/doesn’t exist or has been removed/),
    ).toBeInTheDocument()
  })
})

describe('the next vet visit on Today', () => {
  it('shows the soonest upcoming visit and a call button', async () => {
    db.appointments = [
      appt({
        id: 'later',
        reason: 'Dental',
        starts_at: at(2026, 3, 1, 9).toISOString(),
      }),
      appt({
        id: 'past',
        reason: 'Vaccines',
        starts_at: at(2026, 1, 2, 9).toISOString(),
      }),
      appt({}),
    ]
    db.clinic = {
      vet_clinic_name: 'Northside Vet',
      vet_clinic_phone: '206 555 0142',
      vet_clinic_address: null,
    }
    renderAt('/today')

    expect(await screen.findByText('Rex · Annual checkup')).toBeInTheDocument()
    expect(screen.getByText(/Tomorrow, 3:30 PM/)).toBeInTheDocument()
    expect(screen.queryByText(/Dental|Vaccines/)).not.toBeInTheDocument()
    expect(
      await screen.findByRole('link', { name: /Call Northside Vet/ }),
    ).toHaveAttribute('href', 'tel:2065550142')
  })
})
