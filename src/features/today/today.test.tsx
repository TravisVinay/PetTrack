import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext, type AuthState } from '../auth/authContext.ts'
import type { CurrentHousehold } from '../household/householdApi.ts'
import { HouseholdContext } from '../household/householdContext.ts'
import type { CareLog, LastLog } from '../logs/logsApi.ts'
import QuickLogProvider from '../logs/QuickLogProvider.tsx'
import type { Pet } from '../pets/petsApi.ts'
import TodayPage from './TodayPage.tsx'

const db = vi.hoisted(() => ({
  logs: [] as CareLog[],
  last: [] as LastLog[],
  nextId: 1,
}))

const logsApi = vi.hoisted(() => ({
  createLog: vi.fn(),
  deleteLog: vi.fn(),
  updateLogNote: vi.fn(),
  listLogsSince: vi.fn(),
  listLastLogs: vi.fn(),
  listMemberNames: vi.fn(),
}))
const petsApi = vi.hoisted(() => ({ listPets: vi.fn() }))

vi.mock('../logs/logsApi.ts', () => logsApi)
vi.mock('../pets/petsApi.ts', () => petsApi)
vi.mock('../medications/medicationsApi.ts', () => ({
  listHouseholdMedications: async () => [],
}))
vi.mock('../appointments/appointmentsApi.ts', () => ({
  listAppointments: async () => [],
}))
vi.mock('../clinic/clinicApi.ts', () => ({
  getClinic: async () => ({
    vet_clinic_name: null,
    vet_clinic_phone: null,
    vet_clinic_address: null,
  }),
}))
vi.mock('../household/useHouseholdChanges.ts', () => ({
  useHouseholdChanges: () => {},
}))

const auth = {
  loading: false,
  session: null,
  user: { id: 'u1', email: 'alice@example.com' },
  signOut: vi.fn(),
} as unknown as AuthState

const household = {
  household: { id: 'h1', name: 'The Riveras' },
  role: 'owner',
  displayName: 'Alice',
} as CurrentHousehold

function pet(overrides: Partial<Pet>): Pet {
  return {
    id: 'p1',
    household_id: 'h1',
    name: 'Rex',
    species: 'dog',
    breed: null,
    sex: 'unknown',
    neutered: null,
    birthday: null,
    weight_kg: null,
    photo_path: null,
    notes: null,
    feedings: ['Breakfast', 'Dinner'],
    quick_logs: ['walked', 'bath'],
    created_at: '2026-01-01T00:00:00Z',
    photoUrl: null,
    ...overrides,
  }
}

function makeLog(overrides: Partial<CareLog>): CareLog {
  return {
    id: `log${db.nextId++}`,
    household_id: 'h1',
    pet_id: 'p1',
    type: 'fed',
    label: null,
    logged_by: 'u1',
    logged_at: new Date().toISOString(),
    note: null,
    ...overrides,
  }
}

function daysAgo(days: number) {
  const date = new Date()
  date.setDate(date.getDate() - days)
  date.setHours(12, 0, 0, 0)
  return date.toISOString()
}

const rex = pet({})
const mia = pet({
  id: 'p2',
  name: 'Mia',
  species: 'cat',
  feedings: ['Breakfast', 'Dinner', 'Has kibble'],
  quick_logs: ['bath'],
})

function renderToday() {
  return render(
    <AuthContext.Provider value={auth}>
      <HouseholdContext.Provider value={household}>
        <MemoryRouter>
          <QuickLogProvider>
            <TodayPage />
          </QuickLogProvider>
        </MemoryRouter>
      </HouseholdContext.Provider>
    </AuthContext.Provider>,
  )
}

function card(petName: string) {
  return screen.getByRole('link', { name: new RegExp(petName) }).closest('li')!
}

beforeEach(() => {
  vi.clearAllMocks()
  db.logs = []
  db.last = []
  db.nextId = 1
  petsApi.listPets.mockResolvedValue([mia, rex])
  logsApi.listLogsSince.mockImplementation(async () => db.logs)
  logsApi.listLastLogs.mockImplementation(async () => db.last)
  logsApi.listMemberNames.mockResolvedValue(
    new Map([
      ['u1', 'Alice'],
      ['u2', 'Sam'],
    ]),
  )
  logsApi.createLog.mockImplementation(
    async (p: { id: string }, type: string, label: string | null = null) => {
      const log = makeLog({ pet_id: p.id, type, label })
      db.logs = [log, ...db.logs]
      return log
    },
  )
})

describe('Today', () => {
  it('sums up how many feedings are done across all pets', async () => {
    db.logs = [
      makeLog({ label: 'Breakfast', logged_by: 'u2' }),
      makeLog({ pet_id: 'p2', label: 'Has kibble' }),
    ]
    renderToday()

    expect(
      await screen.findByText('2 of 5 feedings done today'),
    ).toBeInTheDocument()
  })

  it('shows per pet what is done, by whom, and what is left', async () => {
    db.logs = [makeLog({ label: 'Breakfast', logged_by: 'u2' })]
    renderToday()
    await screen.findByText('1 of 5 feedings done today')

    const rexCard = within(card('Rex'))
    expect(
      rexCard.getByRole('button', { name: /Breakfast.*Sam/ }),
    ).toHaveAttribute('aria-pressed', 'true')
    expect(rexCard.getByRole('button', { name: 'Dinner' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    expect(rexCard.getByText('1 left')).toBeInTheDocument()
    expect(within(card('Mia')).getByText('3 left')).toBeInTheDocument()
  })

  it('says when everything is done', async () => {
    petsApi.listPets.mockResolvedValue([rex])
    db.logs = [makeLog({ label: 'Breakfast' }), makeLog({ label: 'Dinner' })]
    renderToday()

    expect(
      await screen.findByText('All feedings done for today'),
    ).toBeInTheDocument()
    expect(within(card('Rex')).getByText('All fed')).toBeInTheDocument()
  })

  it('shows how long ago a bath or walk last happened', async () => {
    db.last = [
      { pet_id: 'p1', type: 'bath', logged_at: daysAgo(12) },
      { pet_id: 'p1', type: 'walked', logged_at: daysAgo(1) },
    ]
    renderToday()
    await screen.findByText('0 of 5 feedings done today')

    const rexCard = within(card('Rex'))
    expect(
      await rexCard.findByRole('button', { name: /Bath.*12 days ago/ }),
    ).toBeInTheDocument()
    expect(
      rexCard.getByRole('button', { name: /Walked.*Yesterday/ }),
    ).toBeInTheDocument()
    expect(
      within(card('Mia')).getByRole('button', { name: /Bath.*Not yet/ }),
    ).toBeInTheDocument()
  })

  it('updates the summary right after checking something off', async () => {
    renderToday()
    await screen.findByText('0 of 5 feedings done today')

    await userEvent.click(
      within(card('Rex')).getByRole('button', { name: 'Dinner' }),
    )

    expect(
      await screen.findByText('1 of 5 feedings done today'),
    ).toBeInTheDocument()
    expect(within(card('Rex')).getByText('1 left')).toBeInTheDocument()
  })

  it('has sections for medications and the next vet visit', async () => {
    renderToday()

    expect(
      await screen.findByRole('heading', { name: 'Medications' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Next vet visit' }),
    ).toBeInTheDocument()
    expect(
      await screen.findByText(/No upcoming vet visits/),
    ).toBeInTheDocument()
  })

  it('leaves out the summary when no pet has a feeding schedule', async () => {
    petsApi.listPets.mockResolvedValue([pet({ feedings: [] })])
    renderToday()

    expect(
      await screen.findByRole('button', { name: /Fed/ }),
    ).toBeInTheDocument()
    expect(screen.queryByText(/feedings done/)).not.toBeInTheDocument()
    expect(screen.queryByText(/left$/)).not.toBeInTheDocument()
  })

  it('invites the user to add a pet when there are none', async () => {
    petsApi.listPets.mockResolvedValue([])
    renderToday()

    expect(
      await screen.findByText('Add a pet to start logging care.'),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: 'Medications' }),
    ).not.toBeInTheDocument()
  })
})
