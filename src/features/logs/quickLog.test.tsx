import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext, type AuthState } from '../auth/authContext.ts'
import type { CurrentHousehold } from '../household/householdApi.ts'
import { HouseholdContext } from '../household/householdContext.ts'
import { UNDO_MS } from './careLogs.ts'
import type { CareLog } from './logsApi.ts'
import PetCareControls, { type CarePet } from './PetCareControls.tsx'
import QuickLogProvider from './QuickLogProvider.tsx'
import RecentActivity from './RecentActivity.tsx'
import { useMemberName, useTodaysLogs } from './useCareData.ts'

/** A tiny in-memory stand-in for the care_logs table. */
const db = vi.hoisted(() => ({ logs: [] as CareLog[], nextId: 1 }))

const api = vi.hoisted(() => ({
  createLog: vi.fn(),
  deleteLog: vi.fn(),
  updateLogNote: vi.fn(),
  listRecentLogs: vi.fn(),
  listLogsSince: vi.fn(),
  listMemberNames: vi.fn(),
}))

vi.mock('./logsApi.ts', () => api)

/** Stands in for the live channel: `live.notify()` = another member changed something. */
const live = vi.hoisted(() => ({ notify: () => {} }))
vi.mock('../household/useHouseholdChanges.ts', () => ({
  useHouseholdChanges: (_householdId: string, onChange: () => void) => {
    live.notify = onChange
  },
}))

const rex: CarePet = {
  id: 'p1',
  household_id: 'h1',
  name: 'Rex',
  feedings: ['Breakfast', 'Dinner', 'Has kibble'],
  quick_logs: ['walked', 'bath', 'groomed'],
}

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

/** What the Today page and the pet page do: load the data, show the controls. */
function Harness({ pet }: { pet: CarePet }) {
  const today = useTodaysLogs()
  const nameOf = useMemberName()
  return (
    <>
      <PetCareControls
        pet={pet}
        todaysLogs={today.status === 'ready' ? today.data : null}
        nameOf={nameOf}
      />
      <RecentActivity petId={pet.id} nameOf={nameOf} />
    </>
  )
}

function renderCare(pet: CarePet = rex) {
  return render(
    <AuthContext.Provider value={auth}>
      <HouseholdContext.Provider value={household}>
        <MemoryRouter>
          <QuickLogProvider>
            <Harness pet={pet} />
          </QuickLogProvider>
        </MemoryRouter>
      </HouseholdContext.Provider>
    </AuthContext.Provider>,
  )
}

function item(name: string | RegExp) {
  return screen.getByRole('button', { name })
}

beforeEach(() => {
  vi.clearAllMocks()
  db.logs = []
  db.nextId = 1
  api.createLog.mockImplementation(
    async (_pet, type: string, label: string | null = null) => {
      const log = makeLog({ type, label })
      db.logs = [log, ...db.logs]
      return log
    },
  )
  api.deleteLog.mockImplementation(async (id: string) => {
    db.logs = db.logs.filter((log) => log.id !== id)
  })
  api.updateLogNote.mockImplementation(async (id: string, note: string) => {
    db.logs = db.logs.map((log) => (log.id === id ? { ...log, note } : log))
  })
  api.listRecentLogs.mockImplementation(async () => db.logs)
  api.listLogsSince.mockImplementation(async () => db.logs)
  api.listMemberNames.mockResolvedValue(
    new Map([
      ['u1', 'Alice'],
      ['u2', 'Bob'],
    ]),
  )
})

afterEach(() => {
  vi.useRealTimers()
})

describe('feeding checklist', () => {
  it('shows every item on the schedule as not done', async () => {
    renderCare()

    for (const name of ['Breakfast', 'Dinner', 'Has kibble']) {
      expect(await screen.findByRole('button', { name })).toHaveAttribute(
        'aria-pressed',
        'false',
      )
    }
    expect(
      screen.queryByRole('button', { name: 'Fed' }),
    ).not.toBeInTheDocument()
  })

  it('checks an item off with one tap, showing who and when', async () => {
    renderCare()
    await screen.findByText(/Nothing logged yet/)

    await userEvent.click(item('Breakfast'))

    expect(api.createLog).toHaveBeenCalledWith(rex, 'fed', 'Breakfast')
    expect(
      await screen.findByText('Rex: Breakfast checked off'),
    ).toBeInTheDocument()

    const checked = await screen.findByRole('button', {
      name: /Breakfast.*Alice/,
    })
    expect(checked).toHaveAttribute('aria-pressed', 'true')
    expect(item('Dinner')).toHaveAttribute('aria-pressed', 'false')

    const entry = (await screen.findByText('by Alice')).closest('li')!
    expect(within(entry).getByText('Breakfast')).toBeInTheDocument()
    expect(within(entry).getByText('Just now')).toBeInTheDocument()
  })

  it('lets several items be checked off in a day', async () => {
    renderCare()
    await screen.findByText(/Nothing logged yet/)

    await userEvent.click(item('Breakfast'))
    await screen.findByRole('button', { name: /Breakfast.*Alice/ })
    await userEvent.click(item('Has kibble'))
    await screen.findByRole('button', { name: /Has kibble.*Alice/ })

    expect(item(/Breakfast/)).toHaveAttribute('aria-pressed', 'true')
    expect(item(/Has kibble/)).toHaveAttribute('aria-pressed', 'true')
    expect(item('Dinner')).toHaveAttribute('aria-pressed', 'false')
  })

  it('shows items a housemate already checked off, with their name', async () => {
    db.logs = [makeLog({ label: 'Breakfast', logged_by: 'u2' })]
    renderCare()

    expect(
      await screen.findByRole('button', { name: /Breakfast.*Bob/ }),
    ).toHaveAttribute('aria-pressed', 'true')
  })

  it('unchecks an item when it is tapped again', async () => {
    db.logs = [makeLog({ label: 'Breakfast' })]
    renderCare()

    await userEvent.click(
      await screen.findByRole('button', { name: /Breakfast.*Alice/ }),
    )

    expect(api.deleteLog).toHaveBeenCalledWith('log1')
    expect(
      await screen.findByText('Rex: Breakfast unchecked'),
    ).toBeInTheDocument()
    expect(
      await screen.findByRole('button', { name: 'Breakfast' }),
    ).toHaveAttribute('aria-pressed', 'false')
  })

  it('undoes a check from the Undo bar', async () => {
    renderCare()
    await screen.findByText(/Nothing logged yet/)
    await userEvent.click(item('Dinner'))
    await screen.findByRole('button', { name: /Dinner.*Alice/ })

    await userEvent.click(item('Undo'))

    expect(api.deleteLog).toHaveBeenCalledWith('log1')
    expect(await screen.findByText('Undone')).toBeInTheDocument()
    expect(
      await screen.findByRole('button', { name: 'Dinner' }),
    ).toHaveAttribute('aria-pressed', 'false')
  })
})

describe('other buttons', () => {
  it('shows only the buttons switched on for the pet', async () => {
    renderCare({ ...rex, name: 'Mia', quick_logs: ['bath'] })

    expect(
      await screen.findByRole('button', { name: 'Bath' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Walked' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Groomed' }),
    ).not.toBeInTheDocument()
  })

  it('shows a plain Fed button for a pet with no feeding schedule', async () => {
    const pet = { ...rex, feedings: [], quick_logs: [] }
    renderCare(pet)

    await userEvent.click(await screen.findByRole('button', { name: 'Fed' }))

    expect(api.createLog).toHaveBeenCalledWith(pet, 'fed', null)
    expect(await screen.findByText('Fed Rex')).toBeInTheDocument()
  })

  it('logs a walk and marks the button as done today', async () => {
    renderCare()
    await screen.findByText(/Nothing logged yet/)

    await userEvent.click(item('Walked'))

    expect(api.createLog).toHaveBeenCalledWith(rex, 'walked', null)
    expect(await screen.findByText('Walked Rex')).toBeInTheDocument()
    expect(
      await screen.findByRole('button', { name: /Walked.*✓/ }),
    ).toBeInTheDocument()
  })
})

describe('undo bar', () => {
  it('hides after a few seconds and keeps the log', async () => {
    vi.useFakeTimers()
    renderCare()
    await act(() => vi.advanceTimersByTimeAsync(50))

    fireEvent.click(item('Walked'))
    await act(() => vi.advanceTimersByTimeAsync(100))
    expect(item('Undo')).toBeInTheDocument()

    await act(() => vi.advanceTimersByTimeAsync(UNDO_MS - 200))
    expect(item('Undo')).toBeInTheDocument()

    await act(() => vi.advanceTimersByTimeAsync(300))
    expect(
      screen.queryByRole('button', { name: 'Undo' }),
    ).not.toBeInTheDocument()
    expect(api.deleteLog).not.toHaveBeenCalled()
    expect(screen.getByText('by Alice')).toBeInTheDocument()
  })

  it('adds an optional note, and waits while it is being written', async () => {
    vi.useFakeTimers()
    renderCare()
    await act(() => vi.advanceTimersByTimeAsync(50))

    fireEvent.click(item('Walked'))
    await act(() => vi.advanceTimersByTimeAsync(100))
    fireEvent.click(item('Add note'))

    // Well past the usual time: the note form must still be there.
    await act(() => vi.advanceTimersByTimeAsync(UNDO_MS * 3))
    const input = screen.getByLabelText(/Note for/)
    fireEvent.change(input, { target: { value: 'Long walk in the park' } })
    fireEvent.click(item('Save note'))
    await act(() => vi.advanceTimersByTimeAsync(100))

    expect(api.updateLogNote).toHaveBeenCalledWith(
      'log1',
      'Long walk in the park',
    )
    expect(screen.getByText('Long walk in the park')).toBeInTheDocument()
  })

  it('says so when saving fails, and logs nothing', async () => {
    api.createLog.mockRejectedValue(new Error('Network down'))
    renderCare()
    await screen.findByText(/Nothing logged yet/)

    await userEvent.click(item('Breakfast'))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't save that. Network down",
    )
    expect(
      screen.queryByRole('button', { name: 'Undo' }),
    ).not.toBeInTheDocument()
    expect(item('Breakfast')).toHaveAttribute('aria-pressed', 'false')
  })
})

describe('recent activity', () => {
  it("shows other members' names and notes", async () => {
    db.logs = [
      makeLog({ type: 'walked', logged_by: 'u2', note: 'Around the block' }),
      makeLog({ type: 'groomed', logged_by: 'gone' }),
    ]
    renderCare()

    const walk = (await screen.findByText('by Bob')).closest('li')!
    expect(within(walk).getByText('Walked')).toBeInTheDocument()
    expect(screen.getByText('Around the block')).toBeInTheDocument()
    expect(screen.getByText('by Someone')).toBeInTheDocument()
  })
})

describe('live sync', () => {
  it("shows a housemate's log and its undo without refreshing", async () => {
    renderCare()
    expect(
      await screen.findByRole('button', { name: 'Dinner' }),
    ).toHaveAttribute('aria-pressed', 'false')

    // Bob checks off Dinner on his phone.
    db.logs = [makeLog({ label: 'Dinner', logged_by: 'u2' })]
    act(() => live.notify())

    expect(
      await screen.findByRole('button', { name: /Dinner.*Bob/ }),
    ).toHaveAttribute('aria-pressed', 'true')
    // Listed once in recent activity, not duplicated.
    const activity = await screen.findByText('by Bob')
    expect(activity.closest('ul')!.querySelectorAll('li')).toHaveLength(1)

    // Bob undoes it.
    db.logs = []
    act(() => live.notify())
    expect(
      await screen.findByRole('button', { name: 'Dinner' }),
    ).toHaveAttribute('aria-pressed', 'false')
    await vi.waitFor(() =>
      expect(screen.queryByText('by Bob')).not.toBeInTheDocument(),
    )
  })
})
