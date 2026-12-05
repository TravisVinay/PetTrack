import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext, type AuthState } from '../auth/authContext.ts'
import type { CurrentHousehold } from '../household/householdApi.ts'
import { HouseholdContext } from '../household/householdContext.ts'
import CareHistoryPage from './CareHistoryPage.tsx'
import { HISTORY_PAGE } from './history.ts'
import type { CareLog } from './logsApi.ts'
import QuickLogProvider from './QuickLogProvider.tsx'

const api = vi.hoisted(() => ({
  listPetHistory: vi.fn(),
  listMemberNames: vi.fn(),
  createLog: vi.fn(),
  deleteLog: vi.fn(),
  updateLogNote: vi.fn(),
}))
vi.mock('./logsApi.ts', () => api)
const petsApi = vi.hoisted(() => ({ getPet: vi.fn() }))
vi.mock('../pets/petsApi.ts', () => petsApi)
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

const rex = {
  id: 'p1',
  household_id: 'h1',
  name: 'Rex',
  quick_logs: ['walked', 'bath'],
}

let nextId = 1
function log(type: string, at: Date, extra: Partial<CareLog> = {}): CareLog {
  return {
    id: `l${nextId++}`,
    household_id: 'h1',
    pet_id: 'p1',
    type,
    label: null,
    logged_by: 'u2',
    logged_at: at.toISOString(),
    note: null,
    ...extra,
  }
}

function Search() {
  return <p data-testid="search">{useLocation().search}</p>
}

function renderHistory(path = '/pets/p1/history') {
  return render(
    <AuthContext.Provider value={auth}>
      <HouseholdContext.Provider value={household}>
        <MemoryRouter initialEntries={[path]}>
          <QuickLogProvider>
            <Routes>
              <Route
                path="pets/:petId/history"
                element={
                  <>
                    <CareHistoryPage />
                    <Search />
                  </>
                }
              />
            </Routes>
          </QuickLogProvider>
        </MemoryRouter>
      </HouseholdContext.Provider>
    </AuthContext.Provider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers({ toFake: ['Date'] })
  // Saturday 5 December 2026, 10 AM local time.
  vi.setSystemTime(new Date(2026, 11, 5, 10))
  petsApi.getPet.mockResolvedValue(rex)
  api.listMemberNames.mockResolvedValue(new Map([['u2', 'Sam']]))
  api.listPetHistory.mockResolvedValue({
    logs: [
      log('fed', new Date(2026, 11, 5, 8), { label: 'Breakfast' }),
      log('walked', new Date(2026, 11, 4, 18), { note: 'Long one' }),
      log('bath', new Date(2026, 11, 1, 9)),
    ],
    more: false,
  })
})
afterEach(() => vi.useRealTimers())

describe('care history', () => {
  it('lists the last 30 days by day, with who and any note', async () => {
    renderHistory()

    expect(
      await screen.findByRole('heading', { name: 'Rex’s care history' }),
    ).toBeInTheDocument()
    const today = within(await screen.findByRole('region', { name: 'Today' }))
    expect(api.listPetHistory).toHaveBeenCalledWith('p1', {
      type: null,
      since: new Date(2026, 10, 6).toISOString(),
      limit: HISTORY_PAGE,
    })
    expect(today.getByText('Breakfast')).toBeInTheDocument()
    expect(await today.findByText(/by Sam/)).toBeInTheDocument()
    const yesterday = within(screen.getByRole('region', { name: 'Yesterday' }))
    expect(yesterday.getByText('Walked')).toBeInTheDocument()
    expect(yesterday.getByText('Long one')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: /Dec 1/ })).toBeInTheDocument()
  })

  it('filters by type and period, keeping the choice in the link', async () => {
    renderHistory()
    await screen.findByRole('heading', { name: 'Rex’s care history' })

    // Only the pet's routine is offered.
    const types = within(screen.getByRole('group', { name: 'Type of care' }))
    expect(types.getAllByRole('button').map((b) => b.textContent)).toEqual([
      'All',
      'Fed',
      'Walked',
      'Bath',
    ])

    await userEvent.click(types.getByRole('button', { name: 'Bath' }))
    await userEvent.click(
      within(screen.getByRole('group', { name: 'Period' })).getByRole(
        'button',
        { name: '7 days' },
      ),
    )

    expect(api.listPetHistory).toHaveBeenLastCalledWith('p1', {
      type: 'bath',
      since: new Date(2026, 10, 29).toISOString(),
      limit: HISTORY_PAGE,
    })
    expect(screen.getByTestId('search')).toHaveTextContent(
      '?type=bath&period=7d',
    )
    expect(types.getByRole('button', { name: 'Bath' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('opens with the filters from the link', async () => {
    renderHistory('/pets/p1/history?type=walked&period=all')
    await screen.findByText('Breakfast')
    expect(api.listPetHistory).toHaveBeenCalledWith('p1', {
      type: 'walked',
      since: null,
      limit: HISTORY_PAGE,
    })
  })

  it('says when nothing matches', async () => {
    api.listPetHistory.mockResolvedValue({ logs: [], more: false })
    renderHistory('/pets/p1/history?type=bath&period=7d')
    expect(
      await screen.findByText('No “Bath” in the last 7 days.'),
    ).toBeInTheDocument()
  })

  it('shows more when there are older logs', async () => {
    api.listPetHistory.mockResolvedValue({
      logs: [log('fed', new Date(2026, 11, 5, 8))],
      more: true,
    })
    renderHistory()
    await userEvent.click(
      await screen.findByRole('button', { name: 'Show more' }),
    )
    expect(api.listPetHistory).toHaveBeenLastCalledWith(
      'p1',
      expect.objectContaining({ limit: HISTORY_PAGE * 2 }),
    )
  })

  it('handles a missing pet and a failed load', async () => {
    petsApi.getPet.mockResolvedValue(null)
    const { unmount } = renderHistory()
    expect(
      await screen.findByText(/doesn't exist or has been removed/),
    ).toBeInTheDocument()
    unmount()

    petsApi.getPet.mockResolvedValue(rex)
    api.listPetHistory.mockRejectedValueOnce(new Error('Network down'))
    renderHistory()
    expect(await screen.findByText(/Network down/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Breakfast')).toBeInTheDocument()
  })
})
