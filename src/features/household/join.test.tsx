import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext, type AuthState } from '../auth/authContext.ts'
import RequireAuth from '../auth/RequireAuth.tsx'
import SignInPage from '../auth/SignInPage.tsx'
import InvitesSection from '../settings/InvitesSection.tsx'
import MembersSection from '../settings/MembersSection.tsx'
import type { CurrentHousehold } from './householdApi.ts'
import { HouseholdContext } from './householdContext.ts'
import JoinHouseholdPage from './JoinHouseholdPage.tsx'

const api = vi.hoisted(() => ({
  listMembers: vi.fn(),
  removeMember: vi.fn(),
  listInvites: vi.fn(),
  createInvite: vi.fn(),
  revokeInvite: vi.fn(),
  getInvitePreview: vi.fn(),
  joinHousehold: vi.fn(),
}))
vi.mock('./invitesApi.ts', () => api)

const supabaseAuth = vi.hoisted(() => ({
  signInWithOtp: vi.fn(async () => ({ error: null })),
  signInWithPassword: vi.fn(),
  signUp: vi.fn(),
}))
vi.mock('../../lib/supabase.ts', () => ({
  supabase: { auth: supabaseAuth },
}))

const signedIn = {
  loading: false,
  session: { access_token: 't' },
  user: { id: 'u1', email: 'dee@example.com' },
  signOut: vi.fn(),
} as unknown as AuthState

const signedOut = {
  loading: false,
  session: null,
  user: null,
  signOut: vi.fn(),
} as unknown as AuthState

function Home() {
  return <p>Home page</p>
}

function ShowPath() {
  const location = useLocation()
  return <p data-testid="path">{location.pathname}</p>
}

function renderJoin(auth: AuthState = signedIn, path = '/join/CODE123') {
  return render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="sign-in" element={<SignInPage />} />
          <Route element={<RequireAuth />}>
            <Route path="join/:code" element={<JoinHouseholdPage />} />
            <Route path="/" element={<Home />} />
          </Route>
        </Routes>
        <ShowPath />
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}

const preview = {
  householdName: 'The Olives',
  invitedBy: 'Olive',
  expiresAt: new Date(Date.now() + 3 * 86_400_000 + 60_000).toISOString(),
  status: 'valid',
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('joining with an invite link', () => {
  it('shows the household and who invited you, then joins', async () => {
    api.getInvitePreview.mockResolvedValue(preview)
    api.joinHousehold.mockResolvedValue({ id: 'h1', name: 'The Olives' })
    renderJoin()

    expect(
      await screen.findByRole('heading', { name: 'Join The Olives' }),
    ).toBeInTheDocument()
    expect(screen.getByText(/Olive invited you/)).toBeInTheDocument()
    expect(screen.getByText('Expires in 3 days.')).toBeInTheDocument()
    expect(api.getInvitePreview).toHaveBeenCalledWith('CODE123')

    await userEvent.type(screen.getByLabelText('Your name'), '  Dee ')
    await userEvent.click(
      screen.getByRole('button', { name: 'Join household' }),
    )

    expect(await screen.findByText('Home page')).toBeInTheDocument()
    expect(api.joinHousehold).toHaveBeenCalledWith('CODE123', '  Dee ')
  })

  it('asks for a name before joining', async () => {
    api.getInvitePreview.mockResolvedValue(preview)
    renderJoin()

    await userEvent.click(
      await screen.findByRole('button', { name: 'Join household' }),
    )
    expect(
      screen.getByText('Enter the name others will see.'),
    ).toBeInTheDocument()
    expect(api.joinHousehold).not.toHaveBeenCalled()
  })

  it('shows the reason when joining fails', async () => {
    api.getInvitePreview.mockResolvedValue(preview)
    api.joinHousehold.mockRejectedValue({
      message:
        'You’re already in a household. Leave it in Settings before joining another.',
    })
    renderJoin()

    await userEvent.type(await screen.findByLabelText('Your name'), 'Sam')
    await userEvent.click(
      screen.getByRole('button', { name: 'Join household' }),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'already in a household',
    )
    expect(screen.getByTestId('path')).toHaveTextContent('/join/CODE123')
  })

  it.each([
    ['expired', /expired/],
    ['used_up', /already been used/],
  ])('explains a %s link and offers no join form', async (status, message) => {
    api.getInvitePreview.mockResolvedValue({ ...preview, status })
    renderJoin()

    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(
      screen.queryByRole('button', { name: 'Join household' }),
    ).not.toBeInTheDocument()
  })

  it('explains an unknown link', async () => {
    api.getInvitePreview.mockResolvedValue(null)
    renderJoin()
    expect(await screen.findByRole('alert')).toHaveTextContent(/isn’t valid/)
  })

  it('tells existing members they are already in', async () => {
    api.getInvitePreview.mockResolvedValue({
      ...preview,
      status: 'already_member',
    })
    renderJoin()
    expect(
      await screen.findByRole('heading', { name: 'You’re already in' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to PetTrack' })).toBeVisible()
  })

  it('sends signed-out visitors to sign in, and the email link back to the invite', async () => {
    renderJoin(signedOut)

    expect(screen.getByTestId('path')).toHaveTextContent('/sign-in')
    expect(screen.getByText(/You’ve been invited/)).toBeInTheDocument()

    await userEvent.type(screen.getByLabelText('Email'), 'dee@example.com')
    await userEvent.click(
      screen.getByRole('button', { name: /email me a sign-in link/i }),
    )
    expect(supabaseAuth.signInWithOtp).toHaveBeenCalledWith({
      email: 'dee@example.com',
      options: { emailRedirectTo: `${window.location.origin}/join/CODE123` },
    })
    expect(api.getInvitePreview).not.toHaveBeenCalled()
  })

  it('sends plain sign-ins to the home page', () => {
    renderJoin(signedOut, '/')
    expect(screen.getByTestId('path')).toHaveTextContent('/sign-in')
    expect(screen.queryByText(/You’ve been invited/)).not.toBeInTheDocument()
  })
})

// ---------------------------------------------------------------------------
// Settings: members and invites
// ---------------------------------------------------------------------------

const owner = {
  household: { id: 'h1', name: 'The Olives' },
  role: 'owner',
  displayName: 'Olive',
} as CurrentHousehold

const members = [
  { userId: 'u1', displayName: 'Olive', role: 'owner', joinedAt: '' },
  { userId: 'u2', displayName: 'Dee', role: 'member', joinedAt: '' },
]

function renderSettings(current: CurrentHousehold, userId = 'u1') {
  const auth = { ...signedIn, user: { id: userId } } as unknown as AuthState
  return render(
    <AuthContext.Provider value={auth}>
      <HouseholdContext.Provider value={current}>
        <MembersSection />
        <InvitesSection />
      </HouseholdContext.Provider>
    </AuthContext.Provider>,
  )
}

describe('members in Settings', () => {
  beforeEach(() => {
    api.listMembers.mockResolvedValue(members)
    api.listInvites.mockResolvedValue([])
    vi.spyOn(window, 'confirm').mockReturnValue(true)
  })
  afterEach(() => vi.restoreAllMocks())

  it('lists everyone and lets the owner remove others', async () => {
    api.removeMember.mockResolvedValue(undefined)
    renderSettings(owner)

    const list = await screen.findByRole('list')
    expect(within(list).getByText('Olive')).toBeInTheDocument()
    expect(within(list).getByText('(you)')).toBeInTheDocument()
    expect(within(list).getByText('Owner')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Leave household' }),
    ).not.toBeInTheDocument()

    api.listMembers.mockResolvedValue([members[0]])
    await userEvent.click(screen.getByRole('button', { name: 'Remove Dee' }))

    expect(window.confirm).toHaveBeenCalled()
    expect(api.removeMember).toHaveBeenCalledWith('h1', 'u2')
    expect(await screen.findByText('Olive')).toBeInTheDocument()
    expect(screen.queryByText('Dee')).not.toBeInTheDocument()
  })

  it('does nothing if the owner cancels', async () => {
    vi.mocked(window.confirm).mockReturnValue(false)
    renderSettings(owner)
    await userEvent.click(
      await screen.findByRole('button', { name: 'Remove Dee' }),
    )
    expect(api.removeMember).not.toHaveBeenCalled()
  })

  it('lets a member leave but not remove others or invite', async () => {
    renderSettings({ ...owner, role: 'member', displayName: 'Dee' }, 'u2')

    expect(
      await screen.findByRole('button', { name: 'Leave household' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /Remove/ }),
    ).not.toBeInTheDocument()
    expect(screen.queryByText('Invite people')).not.toBeInTheDocument()
    expect(
      screen.getByText('Only the owner can invite or remove people.'),
    ).toBeInTheDocument()
    expect(api.listInvites).not.toHaveBeenCalled()
  })
})

describe('invite links in Settings', () => {
  const now = Date.now()
  const invite = {
    id: 'i1',
    code: 'AbC123-_xyz9',
    created_at: new Date(now).toISOString(),
    expires_at: new Date(now + 7 * 86_400_000 - 60_000).toISOString(),
    max_uses: 1,
    use_count: 0,
  }

  beforeEach(() => {
    api.listMembers.mockResolvedValue(members)
    vi.spyOn(window, 'confirm').mockReturnValue(true)
  })
  afterEach(() => vi.restoreAllMocks())

  it('creates a single-use link and shows it to copy', async () => {
    api.listInvites.mockResolvedValueOnce([]).mockResolvedValue([invite])
    api.createInvite.mockResolvedValue(invite)
    renderSettings(owner)

    await userEvent.click(
      await screen.findByRole('button', { name: 'Create invite link' }),
    )

    expect(api.createInvite).toHaveBeenCalledWith('h1', {
      singleUse: true,
      validDays: 7,
    })
    expect(await screen.findByTestId('invite-url')).toHaveTextContent(
      `${window.location.origin}/join/AbC123-_xyz9`,
    )
    expect(await screen.findByText('Active links')).toBeInTheDocument()
    expect(screen.getByText('Expires in 6 days')).toBeInTheDocument()

    const writeText = vi.fn(async () => {})
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    })
    await userEvent.click(screen.getByRole('button', { name: 'Copy link' }))
    expect(writeText).toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Copied' })).toBeInTheDocument()
    expect(screen.getByText('Link copied')).toBeInTheDocument()
  })

  it('offers a retry when the links fail to load', async () => {
    api.listInvites
      .mockRejectedValueOnce(new Error('Network down'))
      .mockResolvedValue([invite])
    renderSettings(owner)

    expect(await screen.findByText(/Network down/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Active links')).toBeInTheDocument()
  })

  it('can make a link for several people', async () => {
    api.listInvites.mockResolvedValue([])
    api.createInvite.mockResolvedValue({ ...invite, max_uses: null })
    renderSettings(owner)

    await userEvent.click(await screen.findByLabelText('Several people'))
    await userEvent.click(
      screen.getByRole('button', { name: 'Create invite link' }),
    )
    expect(api.createInvite).toHaveBeenCalledWith('h1', {
      singleUse: false,
      validDays: 7,
    })
    expect(await screen.findByText(/several people/)).toBeInTheDocument()
  })

  it('hides used-up and expired links and revokes active ones', async () => {
    api.listInvites.mockResolvedValue([
      invite,
      { ...invite, id: 'i2', use_count: 1 },
      { ...invite, id: 'i3', expires_at: new Date(now - 1000).toISOString() },
    ])
    api.revokeInvite.mockResolvedValue(undefined)
    renderSettings(owner)

    const revoke = await screen.findAllByRole('button', { name: 'Revoke' })
    expect(revoke).toHaveLength(1)

    api.listInvites.mockResolvedValue([])
    await userEvent.click(revoke[0])
    expect(api.revokeInvite).toHaveBeenCalledWith('i1')
    await vi.waitFor(() =>
      expect(screen.queryByText('Active links')).not.toBeInTheDocument(),
    )
  })
})
