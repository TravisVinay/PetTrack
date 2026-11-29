import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { writeCache } from '../../lib/localCache.ts'
import { AuthContext, type AuthState } from '../auth/authContext.ts'
import type { CurrentHousehold } from '../household/householdApi.ts'
import { HouseholdContext } from '../household/householdContext.ts'
import CheckHistory from './CheckHistory.tsx'
import type { SavedCheck } from './checkHistory.ts'
import { emergencyCheck } from './emergency.ts'
import { queueCheck } from './pendingChecks.ts'
import { checkRedFlags } from './redFlags.ts'
import { triageCheck } from './symptomCheck.ts'
import { emptyAnswers, type SymptomAnswers } from './symptoms.ts'
import { triage } from './triageRules.ts'
import TriageResultPage from './TriageResultPage.tsx'

const net = vi.hoisted(() => ({
  listSymptomChecks: vi.fn(),
  getSymptomCheck: vi.fn(),
  sendCheck: vi.fn(),
}))
vi.mock('./symptomChecksApi.ts', () => net)
vi.mock('../clinic/clinicApi.ts', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getClinic: () => new Promise(() => {}),
}))
vi.mock('../logs/logsApi.ts', () => ({
  listMemberNames: async () =>
    new Map([
      ['u1', 'Alice'],
      ['u2', 'Sam'],
    ]),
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

// Uuid-shaped ids, like real checks.
const ID = {
  limp: '00000000-0000-4000-8000-000000000001',
  seizure: '00000000-0000-4000-8000-000000000002',
  itch: '00000000-0000-4000-8000-000000000003',
  waiting: '00000000-0000-4000-8000-000000000004',
}

function triaged(
  id: string,
  at: Date,
  overrides: Partial<SymptomAnswers>,
): SavedCheck {
  const answers = { ...emptyAnswers(), since: 'today' as const, ...overrides }
  return {
    ...triageCheck({
      id,
      petId: 'p1',
      householdId: 'h1',
      answers,
      context: null,
      result: triage({ answers, context: null, species: 'dog' }),
      now: at,
    }),
    created_by: 'u2',
  }
}

const limp = triaged(ID.limp, new Date(2026, 0, 12, 9), {
  symptoms: ['limping'],
  followUps: { limp_weight: 'none' },
})
const itch = triaged(ID.itch, new Date(2025, 11, 3, 18), {
  symptoms: ['itching'],
})
const seizure: SavedCheck = {
  ...emergencyCheck({
    id: ID.seizure,
    petId: 'p1',
    householdId: 'h1',
    result: checkRedFlags({ flags: ['seizure'], toxins: ['grapes'] }),
    now: new Date(2026, 0, 10, 21),
  }),
  created_by: 'u1',
}

function renderAt(path: string) {
  return render(
    <AuthContext.Provider value={auth}>
      <HouseholdContext.Provider value={household}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="pets/:petId" element={<CheckHistory petId="p1" />} />
            <Route path="health/check/result" element={<TriageResultPage />} />
          </Routes>
        </MemoryRouter>
      </HouseholdContext.Provider>
    </AuthContext.Provider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 0, 12, 12))
  localStorage.clear()
  writeCache('pets:h1', [{ id: 'p1', name: 'Rex', species: 'dog' }])
  writeCache('clinic:h1', {
    vet_clinic_name: 'Northside Vet',
    vet_clinic_phone: '(206) 555-0142',
    vet_clinic_address: null,
  })
  net.listSymptomChecks.mockResolvedValue([limp, seizure, itch])
  net.getSymptomCheck.mockImplementation(
    async (id: string) =>
      [limp, seizure, itch].find((c) => c.id === id) ?? null,
  )
  net.sendCheck.mockResolvedValue('retry')
})
afterEach(() => vi.useRealTimers())

describe('the pet’s health check history', () => {
  it('lists checks newest first with an urgency badge, summary and time', async () => {
    renderAt('/pets/p1')

    const rows = (await screen.findAllByRole('link')).map((l) => l.textContent)
    expect(rows).toEqual([
      'Vet within 24 hLimpingToday, 9:00 AM',
      'EmergencyHaving or just had a seizure, Ate or licked something that might be poisonous' +
        'Jan 10, 9:00 PM',
      'Watch at homeItching or licking a lotDec 3, 2025, 6:00 PM',
    ])
  })

  it('includes checks still waiting on this phone', async () => {
    queueCheck(
      triaged(ID.waiting, new Date(2026, 0, 12, 11, 30), {
        symptoms: ['coughing'],
      }),
    )
    renderAt('/pets/p1')

    const first = (await screen.findAllByRole('link'))[0]
    expect(first).toHaveTextContent('Coughing')
    expect(first).toHaveTextContent('Not synced yet')
  })

  it('says when there are none', async () => {
    net.listSymptomChecks.mockResolvedValue([])
    renderAt('/pets/p1')
    expect(await screen.findByText(/No health checks yet/)).toBeInTheDocument()
  })

  it('opens a past check', async () => {
    const user = userEvent.setup()
    renderAt('/pets/p1')
    await user.click(await screen.findByRole('link', { name: /Limping/ }))

    expect(
      await screen.findByRole('heading', { name: 'See a vet within 24 hours' }),
    ).toBeInTheDocument()
    expect(net.getSymptomCheck).toHaveBeenCalledWith(ID.limp)
  })
})

describe('a past check', () => {
  it('shows the result, when and by whom, and is not sent again', async () => {
    renderAt(`/health/check/result?check=${ID.limp}`)

    expect(
      await screen.findByRole('heading', { name: 'See a vet within 24 hours' }),
    ).toBeInTheDocument()
    expect(
      await screen.findByText('Checked today, 9:00 AM by Sam'),
    ).toBeInTheDocument()
    expect(screen.getByText(/fracture or serious injury/)).toBeInTheDocument()
    expect(
      screen.getByText('This isn’t a diagnosis. When in doubt, call your vet.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '← Back to Rex' })).toHaveAttribute(
      'href',
      '/pets/p1',
    )
    expect(net.sendCheck).not.toHaveBeenCalled()
  })

  it('shows a past emergency read-only, with its signs and the poison hotlines', async () => {
    renderAt(`/health/check/result?check=${ID.seizure}`)

    expect(
      await screen.findByRole('heading', { name: 'Emergency signs', level: 1 }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Get help now' })).toBeNull()
    expect(screen.getByText(/Seizures need a vet/)).toBeInTheDocument()
    const poison = screen
      .getByRole('heading', { name: 'Possible poisoning' })
      .closest('div')!
    expect(within(poison).getByText('Grapes or raisins')).toBeInTheDocument()
    expect(within(poison).getByRole('link', { name: /ASPCA/ })).toHaveAttribute(
      'href',
      'tel:+18884264435',
    )
  })
})

describe('sharing with the vet', () => {
  it('opens the share sheet with the vet summary', async () => {
    const user = userEvent.setup()
    const share = vi.fn(async () => {})
    Object.defineProperty(navigator, 'share', {
      value: share,
      configurable: true,
    })
    renderAt(`/health/check/result?check=${ID.limp}`)

    await user.click(
      await screen.findByRole('button', { name: 'Share with your vet' }),
    )
    expect(share).toHaveBeenCalledWith({
      title: 'Rex: symptom check',
      text: expect.stringContaining('Limping'),
    })
    Reflect.deleteProperty(navigator, 'share')
  })

  it('copies the summary where sharing isn’t available', async () => {
    const user = userEvent.setup()
    const writeText = vi
      .spyOn(navigator.clipboard, 'writeText')
      .mockResolvedValue()
    renderAt(`/health/check/result?check=${ID.seizure}`)

    await user.click(
      await screen.findByRole('button', { name: 'Share with your vet' }),
    )
    expect(writeText).toHaveBeenCalledWith(
      expect.stringMatching(
        /^Rex\. Emergency signs: Having or just had a seizure/,
      ),
    )
    expect(
      screen.getByText('Copied. Paste it into a message to your vet.'),
    ).toBeInTheDocument()
  })
})
