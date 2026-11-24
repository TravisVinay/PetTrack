import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App.tsx'

type FakeSession = { user: { id: string; email: string } } | null
type Listener = (event: string, session: FakeSession) => void

// A stand-in for the Supabase client so tests never touch the network.
const fake = vi.hoisted(() => {
  const state: { session: FakeSession; listener: Listener | null } = {
    session: null,
    listener: null,
  }
  return {
    state,
    fetchCurrentHousehold: vi.fn(),
    createHousehold: vi.fn(),
    auth: {
      getSession: vi.fn(async () => ({
        data: { session: state.session },
        error: null,
      })),
      onAuthStateChange: vi.fn((listener: Listener) => {
        state.listener = listener
        return { data: { subscription: { unsubscribe: vi.fn() } } }
      }),
      signInWithPassword: vi.fn(),
      signUp: vi.fn(),
      signInWithOtp: vi.fn(),
      signOut: vi.fn(),
    },
  }
})

vi.mock('./lib/supabase.ts', () => ({ supabase: { auth: fake.auth } }))
vi.mock('./lib/env.ts', () => ({
  isSupabaseConfigured: false,
  supabaseUrl: '',
  supabaseAnonKey: '',
}))

vi.mock('./features/household/householdApi.ts', () => ({
  fetchCurrentHousehold: fake.fetchCurrentHousehold,
  createHousehold: fake.createHousehold,
}))

vi.mock('./features/household/useHouseholdChanges.ts', () => ({
  useHouseholdChanges: () => {},
}))
vi.mock('./features/logs/logsApi.ts', () => ({
  listLogsSince: vi.fn(async () => []),
  listLastLogs: vi.fn(async () => []),
  listMemberNames: vi.fn(async () => new Map()),
}))
vi.mock('./features/pets/petsApi.ts', () => ({
  listPets: vi.fn(async () => []),
}))

const alice: FakeSession = { user: { id: 'u1', email: 'alice@example.com' } }

const riveras = {
  household: { id: 'h1', name: 'The Riveras' },
  role: 'owner',
  displayName: 'Alice',
}

/** What Supabase does after a successful sign-in or sign-out. */
function emitAuthChange(session: FakeSession) {
  fake.state.session = session
  act(() => fake.state.listener?.('CHANGED', session))
}

function renderApp(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  fake.state.session = null
  fake.state.listener = null
  fake.fetchCurrentHousehold.mockResolvedValue(riveras)
})

describe('signed out', () => {
  it('sends visitors to the sign-in page', async () => {
    renderApp('/pets')

    expect(
      await screen.findByRole('heading', { name: 'Sign in' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  })

  it('signs in with email and password and lands on Today', async () => {
    fake.auth.signInWithPassword.mockImplementation(async () => {
      emitAuthChange(alice)
      return { data: { session: alice }, error: null }
    })
    renderApp('/sign-in')

    await userEvent.type(
      await screen.findByLabelText('Email'),
      'alice@example.com',
    )
    await userEvent.type(screen.getByLabelText('Password'), 'secret123')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(fake.auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'alice@example.com',
      password: 'secret123',
    })
    expect(
      await screen.findByRole('heading', { name: 'Today' }),
    ).toBeInTheDocument()
  })

  it('shows the error when sign-in fails', async () => {
    fake.auth.signInWithPassword.mockResolvedValue({
      data: { session: null },
      error: new Error('Invalid login credentials'),
    })
    renderApp('/sign-in')

    await userEvent.type(
      await screen.findByLabelText('Email'),
      'alice@example.com',
    )
    await userEvent.type(screen.getByLabelText('Password'), 'wrong-pass')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Invalid login credentials',
    )
  })

  it('creates an account and asks the user to confirm their email', async () => {
    fake.auth.signUp.mockResolvedValue({
      data: { user: {}, session: null },
      error: null,
    })
    renderApp('/sign-in')

    await userEvent.click(
      await screen.findByRole('button', { name: 'Create an account' }),
    )
    await userEvent.type(screen.getByLabelText('Email'), 'new@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'secret123')
    await userEvent.click(
      screen.getByRole('button', { name: 'Create account' }),
    )

    expect(fake.auth.signUp).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'new@example.com',
        password: 'secret123',
      }),
    )
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Check your email',
    )
  })

  it('emails a sign-in link', async () => {
    fake.auth.signInWithOtp.mockResolvedValue({ data: {}, error: null })
    renderApp('/sign-in')

    await userEvent.type(
      await screen.findByLabelText('Email'),
      'alice@example.com',
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Email me a sign-in link instead' }),
    )

    expect(fake.auth.signInWithOtp).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'alice@example.com' }),
    )
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Check your email for a sign-in link',
    )
  })
})

describe('signed in', () => {
  beforeEach(() => {
    fake.state.session = alice
  })

  it('shows the Today page and all four nav links', async () => {
    renderApp()

    expect(
      await screen.findByRole('heading', { name: 'Today' }),
    ).toBeInTheDocument()
    for (const name of ['Today', 'Pets', 'Health', 'Settings']) {
      expect(screen.getByRole('link', { name })).toBeInTheDocument()
    }
  })

  it('navigates when a nav link is tapped', async () => {
    renderApp()

    await userEvent.click(await screen.findByRole('link', { name: 'Pets' }))

    expect(screen.getByRole('heading', { name: 'Pets' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Pets' })).toHaveAttribute(
      'aria-current',
      'page',
    )
  })

  it('sends unknown URLs back to Today', async () => {
    renderApp('/nope')

    expect(
      await screen.findByRole('heading', { name: 'Today' }),
    ).toBeInTheDocument()
  })

  it('skips the sign-in page', async () => {
    renderApp('/sign-in')

    expect(
      await screen.findByRole('heading', { name: 'Today' }),
    ).toBeInTheDocument()
  })

  it('shows the household name in Settings', async () => {
    renderApp('/settings')

    expect(await screen.findByText('The Riveras')).toBeInTheDocument()
    expect(fake.fetchCurrentHousehold).toHaveBeenCalledWith('u1')
  })

  it('asks a user with no household to create one, then lands on Today', async () => {
    fake.fetchCurrentHousehold.mockResolvedValue(null)
    fake.createHousehold.mockResolvedValue(riveras)
    renderApp('/pets')

    expect(
      await screen.findByRole('heading', { name: 'Create your household' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()

    await userEvent.type(screen.getByLabelText('Household name'), 'The Riveras')
    await userEvent.type(screen.getByLabelText('Your name'), 'Alice')
    await userEvent.click(
      screen.getByRole('button', { name: 'Create household' }),
    )

    expect(fake.createHousehold).toHaveBeenCalledWith('The Riveras', 'Alice')
    expect(
      await screen.findByRole('heading', { name: 'Today' }),
    ).toBeInTheDocument()
  })

  it('does not submit an empty household form', async () => {
    fake.fetchCurrentHousehold.mockResolvedValue(null)
    renderApp()

    await userEvent.click(
      await screen.findByRole('button', { name: 'Create household' }),
    )

    expect(screen.getByText('Give your household a name.')).toBeInTheDocument()
    expect(fake.createHousehold).not.toHaveBeenCalled()
  })

  it('offers a retry when the household fails to load', async () => {
    fake.fetchCurrentHousehold.mockRejectedValueOnce(new Error('Network down'))
    renderApp()

    expect(await screen.findByRole('alert')).toHaveTextContent('Network down')
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))

    expect(
      await screen.findByRole('heading', { name: 'Today' }),
    ).toBeInTheDocument()
  })

  it('signs out from Settings and returns to sign-in', async () => {
    fake.auth.signOut.mockImplementation(async () => {
      emitAuthChange(null)
      return { error: null }
    })
    renderApp('/settings')

    expect(await screen.findByText(/alice@example\.com/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))

    expect(fake.auth.signOut).toHaveBeenCalled()
    expect(
      await screen.findByRole('heading', { name: 'Sign in' }),
    ).toBeInTheDocument()
  })
})
