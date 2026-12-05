import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext, type AuthState } from '../auth/authContext.ts'
import type { CurrentHousehold } from '../household/householdApi.ts'
import { HouseholdContext } from '../household/householdContext.ts'
import QuickLogProvider from '../logs/QuickLogProvider.tsx'
import type { Medication } from './medicationForm.ts'
import type { GivenDose } from './medicationsApi.ts'
import TodayMedications from './TodayMedications.tsx'
import { useHouseholdMedications } from './useHouseholdMedications.ts'

const db = vi.hoisted(() => ({
  meds: [] as Medication[],
  doses: [] as GivenDose[],
  nextId: 1,
}))

const api = vi.hoisted(() => ({
  listHouseholdMedications: vi.fn(),
  giveDose: vi.fn(),
  deleteDose: vi.fn(),
}))
vi.mock('./medicationsApi.ts', () => api)

const logsApi = vi.hoisted(() => ({ listMemberNames: vi.fn() }))
vi.mock('../logs/logsApi.ts', () => logsApi)

/** Stands in for the live channel: `live.notify()` = another member changed something. */
const live = vi.hoisted(() => ({ notify: () => {} }))
vi.mock('../household/useHouseholdChanges.ts', () => ({
  useHouseholdChanges: (_householdId: string, onChange: () => void) => {
    live.notify = onChange
  },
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

const pets = [
  { id: 'p1', name: 'Rex' },
  { id: 'p2', name: 'Mia' },
]

function med(overrides: Partial<Medication>): Medication {
  return {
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
    ...overrides,
  }
}

function addDose(medicationId: string, givenAt: Date, givenBy = 'u1') {
  const dose: GivenDose = {
    id: `d${db.nextId++}`,
    medication_id: medicationId,
    given_at: givenAt.toISOString(),
    given_by: givenBy,
  }
  db.doses = [...db.doses, dose]
  return dose
}

/** TodayMedications as the Today page uses it, with the shared load. */
function MedsOnToday() {
  const meds = useHouseholdMedications()
  return <TodayMedications pets={pets} meds={meds} />
}

function renderToday() {
  return render(
    <AuthContext.Provider value={auth}>
      <HouseholdContext.Provider value={household}>
        <MemoryRouter>
          <QuickLogProvider>
            <MedsOnToday />
          </QuickLogProvider>
        </MemoryRouter>
      </HouseholdContext.Provider>
    </AuthContext.Provider>,
  )
}

function medCard(name: RegExp) {
  return within(screen.getByRole('link', { name }).closest('li')!)
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers({ toFake: ['Date'] })
  // Monday 12 January 2026, 9 AM local time.
  vi.setSystemTime(new Date(2026, 0, 12, 9))
  db.meds = [med({})]
  db.doses = []
  db.nextId = 1
  api.listHouseholdMedications.mockImplementation(async () =>
    db.meds.map((m) => ({
      ...m,
      doses: db.doses.filter((d) => d.medication_id === m.id),
    })),
  )
  api.giveDose.mockImplementation(async (m: { id: string }) =>
    addDose(m.id, new Date()),
  )
  api.deleteDose.mockImplementation(async (id: string) => {
    db.doses = db.doses.filter((d) => d.id !== id)
  })
  logsApi.listMemberNames.mockResolvedValue(
    new Map([
      ['u1', 'Alice'],
      ['u2', 'Sam'],
    ]),
  )
})
afterEach(() => vi.useRealTimers())

describe('medications on Today', () => {
  it('lists today’s doses and highlights the overdue one', async () => {
    renderToday()

    await screen.findByRole('link', { name: /Rex · Apoquel/ })
    const card = medCard(/Rex · Apoquel/)
    expect(card.getByText('Overdue')).toBeInTheDocument()
    expect(card.getByText('Later')).toBeInTheDocument()
    expect(
      card.getByRole('button', {
        name: "Mark Rex's Apoquel 8:00 AM dose given",
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /Rex · Apoquel/ }).closest('li'),
    ).toHaveClass('bg-amber-50')
  })

  it('shows who gave a dose and when', async () => {
    addDose('m1', new Date(2026, 0, 12, 8, 5), 'u2')
    renderToday()

    const card = await screen.findByRole('link', { name: /Rex · Apoquel/ })
    const item = within(card.closest('li')!)
    expect(item.getByText(/Given by Sam at 8:05/)).toBeInTheDocument()
    expect(item.getByText('Due')).toBeInTheDocument()
    expect(
      item.getByRole('button', { name: /8:00 PM dose given/ }),
    ).toBeInTheDocument()
  })

  it('marks a dose given, then can undo it', async () => {
    const user = userEvent.setup()
    renderToday()

    await user.click(
      await screen.findByRole('button', { name: /8:00 AM dose given/ }),
    )

    expect(api.giveDose).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'm1', household_id: 'h1' }),
    )
    expect(
      await screen.findByText('Rex: Apoquel 8:00 AM dose given'),
    ).toBeInTheDocument()
    expect(
      await screen.findByText(/Given by Alice at 9:00/),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /8:00 PM dose given/ }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Undo' }))

    expect(api.deleteDose).toHaveBeenCalledWith('d1')
    expect(await screen.findByText('Overdue')).toBeInTheDocument()
  })

  it('shows a dose a housemate just gave without refreshing', async () => {
    renderToday()
    await screen.findByText('Overdue')

    addDose('m1', new Date(2026, 0, 12, 9), 'u2')
    act(() => live.notify())

    expect(await screen.findByText(/Given by Sam at 9:00/)).toBeInTheDocument()
    expect(screen.queryByText('Overdue')).not.toBeInTheDocument()
  })

  it('leaves out meds with nothing due today', async () => {
    db.meds = [
      med({}),
      med({
        id: 'm2',
        pet_id: 'p2',
        name: 'Heartgard',
        frequency: 'weekly',
        times_of_day: ['09:00:00'],
        start_date: '2026-01-07', // Wednesdays
      }),
    ]
    // Last Wednesday's dose was given, so the next one is this Wednesday.
    addDose('m2', new Date(2026, 0, 7, 9))
    renderToday()

    await screen.findByRole('link', { name: /Rex · Apoquel/ })
    expect(screen.queryByText(/Heartgard/)).not.toBeInTheDocument()
  })

  it('says when no doses are due today', async () => {
    db.meds = []
    renderToday()

    expect(await screen.findByText(/No doses due today/)).toBeInTheDocument()
  })

  it('says so when saving a dose fails', async () => {
    const user = userEvent.setup()
    api.giveDose.mockRejectedValue(new Error('Network down'))
    renderToday()

    await user.click(
      await screen.findByRole('button', { name: /8:00 AM dose given/ }),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't save that. Network down",
    )
    expect(screen.getByText('Overdue')).toBeInTheDocument()
  })
})
