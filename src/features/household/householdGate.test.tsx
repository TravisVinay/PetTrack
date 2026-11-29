import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { readCache, writeCache } from '../../lib/localCache.ts'
import { AuthContext, type AuthState } from '../auth/authContext.ts'
import type { CurrentHousehold } from './householdApi.ts'
import { useHousehold } from './householdContext.ts'
import HouseholdGate from './HouseholdGate.tsx'

const api = vi.hoisted(() => ({
  fetchCurrentHousehold: vi.fn(),
  createHousehold: vi.fn(),
}))
vi.mock('./householdApi.ts', () => api)

const auth = {
  loading: false,
  session: null,
  user: { id: 'u1', email: 'alice@example.com' },
  signOut: vi.fn(),
} as unknown as AuthState

const current = {
  household: { id: 'h1', name: 'The Riveras' },
  role: 'owner',
  displayName: 'Alice',
} as CurrentHousehold

function HouseholdName() {
  return <p>Household: {useHousehold().household.name}</p>
}

function renderGate() {
  return render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter>
        <Routes>
          <Route element={<HouseholdGate />}>
            <Route index element={<HouseholdName />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
})

describe('HouseholdGate', () => {
  it('remembers the household on this device once it loads', async () => {
    api.fetchCurrentHousehold.mockResolvedValue(current)
    renderGate()

    expect(
      await screen.findByText('Household: The Riveras'),
    ).toBeInTheDocument()
    expect(readCache('household:u1')).toEqual(current)
  })

  it('opens with the remembered household when the connection fails', async () => {
    writeCache('household:u1', current)
    api.fetchCurrentHousehold.mockRejectedValue(new Error('Failed to fetch'))
    renderGate()

    expect(
      await screen.findByText('Household: The Riveras'),
    ).toBeInTheDocument()
  })

  it('shows the error when nothing is remembered', async () => {
    api.fetchCurrentHousehold.mockRejectedValue(new Error('Failed to fetch'))
    renderGate()

    expect(
      await screen.findByText("Couldn't load your household"),
    ).toBeInTheDocument()
  })

  it('does not use another user’s remembered household', async () => {
    writeCache('household:someone-else', current)
    api.fetchCurrentHousehold.mockRejectedValue(new Error('Failed to fetch'))
    renderGate()

    expect(
      await screen.findByText("Couldn't load your household"),
    ).toBeInTheDocument()
  })

  it('forgets the household after leaving it', async () => {
    writeCache('household:u1', current)
    api.fetchCurrentHousehold.mockResolvedValue(null)
    renderGate()

    expect(
      await screen.findByRole('heading', { name: 'Create your household' }),
    ).toBeInTheDocument()
    expect(readCache('household:u1')).toBeNull()
  })
})
