import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { writeCache } from '../../lib/localCache.ts'
import { AuthContext, type AuthState } from '../auth/authContext.ts'
import type { Clinic } from '../clinic/clinic.ts'
import type { CurrentHousehold } from '../household/householdApi.ts'
import { HouseholdContext } from '../household/householdContext.ts'
import TriageResultPage from './TriageResultPage.tsx'
import EmergencyPage from './EmergencyPage.tsx'
import { pendingChecks } from './pendingChecks.ts'
import SymptomCheckPage from './SymptomCheckPage.tsx'
import type { TriageContext } from './triageContext.ts'

const never = () => new Promise<never>(() => {})

const net = vi.hoisted(() => ({
  getClinic: vi.fn(),
  listPets: vi.fn(),
  sendCheck: vi.fn(),
  loadTriageContext: vi.fn(),
}))

vi.mock('../clinic/clinicApi.ts', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getClinic: net.getClinic,
}))
vi.mock('../pets/petsApi.ts', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  listPets: net.listPets,
}))
vi.mock('./symptomChecksApi.ts', () => ({
  sendCheck: net.sendCheck,
  getSymptomCheck: async () => null,
}))
vi.mock('./triageContextApi.ts', () => ({
  loadTriageContext: net.loadTriageContext,
}))
vi.mock('../logs/logsApi.ts', () => ({
  listMemberNames: async () => new Map([['u1', 'Alice']]),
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

const clinic: Clinic = {
  vet_clinic_name: 'Northside Vet',
  vet_clinic_phone: '(206) 555-0142',
  vet_clinic_address: null,
}

const context: TriageContext = {
  pet: {
    name: 'Rex',
    species: 'dog',
    breed: 'Labrador',
    sex: 'male',
    neutered: true,
    age: '3 years',
    age_years: 3,
    weight_kg: 30,
  },
  medications: [],
  meals: null,
  weight: null,
  highlights: ['2 usual meals not logged in the last 3 days (4 of 6 logged)'],
}

function renderAt(path: string) {
  return render(
    <AuthContext.Provider value={auth}>
      <HouseholdContext.Provider value={household}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="health/check" element={<SymptomCheckPage />} />
            <Route path="health/check/emergency" element={<EmergencyPage />} />
            <Route path="health/check/result" element={<TriageResultPage />} />
          </Routes>
        </MemoryRouter>
      </HouseholdContext.Provider>
    </AuthContext.Provider>,
  )
}

async function openForm(path = '/health/check?pet=p1') {
  const user = userEvent.setup()
  renderAt(path)
  await user.click(screen.getByRole('button', { name: 'None of these' }))
  return user
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  net.getClinic.mockImplementation(never)
  net.listPets.mockImplementation(never)
  net.sendCheck.mockResolvedValue('saved')
  net.loadTriageContext.mockResolvedValue(context)
  writeCache('clinic:h1', clinic)
  writeCache('pets:h1', [
    { id: 'p1', name: 'Rex', species: 'dog' },
    { id: 'p2', name: 'Mia', species: 'cat' },
  ])
})

describe('step 2: the symptom form', () => {
  it('opens after the red flags, which can still be changed', async () => {
    const user = await openForm()

    expect(
      screen.getByRole('heading', { name: 'What’s different about Rex?' }),
    ).toBeInTheDocument()
    expect(screen.queryByLabelText(/Having or just had a seizure/)).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Change' }))
    expect(
      screen.getByLabelText(/Having or just had a seizure/),
    ).toBeInTheDocument()
  })

  it('asks which pet first when there are several', async () => {
    const user = userEvent.setup()
    renderAt('/health/check')
    await user.click(screen.getByRole('button', { name: 'None of these' }))

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Choose which pet first.',
    )
    await user.click(screen.getByRole('button', { name: 'Mia' }))
    await user.click(screen.getByRole('button', { name: 'None of these' }))
    expect(
      screen.getByRole('heading', { name: 'What’s different about Mia?' }),
    ).toBeInTheDocument()
  })

  it('says what is missing before giving advice', async () => {
    const user = await openForm()
    await user.click(screen.getByRole('button', { name: 'Get advice' }))

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Choose at least one thing that’s different, or describe it. Choose when it started.',
    )
    expect(
      screen.getByRole('heading', { name: /What’s different/ }),
    ).toBeInTheDocument()
  })

  it('uses big tap targets for every answer', async () => {
    await openForm()
    for (const radio of screen.getAllByRole('radio')) {
      expect(radio.closest('label')!.className).toMatch(/min-h-12/)
    }
    for (const box of screen.getAllByRole('checkbox')) {
      expect(box.closest('label')!.className).toMatch(/min-h-1[12]/)
    }
    expect(
      screen.getByRole('button', { name: 'Get advice' }).parentElement!
        .className,
    ).toMatch(/sticky bottom-0/)
  })
})

describe('follow-up questions', () => {
  it('asks only about what was chosen, and lets them be skipped', async () => {
    const user = await openForm()
    expect(screen.queryByText('A few more questions')).toBeNull()

    await user.click(screen.getByLabelText('Limping'))
    expect(screen.getByText(/A few more questions/)).toBeInTheDocument()
    expect(
      screen.getByRole('group', { name: 'Is it putting weight on the leg?' }),
    ).toBeInTheDocument()
    expect(screen.queryByText(/keeping water down/)).toBeNull()

    await user.click(screen.getByLabelText('Limping'))
    expect(screen.queryByText(/A few more questions/)).toBeNull()
  })

  it('treats “can’t stand” as an emergency', async () => {
    const user = await openForm()
    await user.click(screen.getByRole('radio', { name: 'Very low' }))
    await user.click(screen.getByRole('radio', { name: 'No, can’t stand' }))

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Something you chose can be an emergency.',
    )
    await user.click(screen.getByRole('button', { name: 'Get help now' }))
    expect(
      screen.getByRole('heading', { name: 'Get help now' }),
    ).toBeInTheDocument()
  })
})

describe('the guided triage result', () => {
  it('says to see a vet within 24 hours, why, and what to tell the vet', async () => {
    const user = await openForm()

    await user.click(screen.getByRole('radio', { name: 'Less' }))
    await user.click(screen.getByLabelText('Vomited more than once'))
    await user.click(screen.getByRole('radio', { name: '1–3 days' }))
    await user.click(screen.getByRole('radio', { name: 'Worse' }))
    await user.type(
      screen.getByLabelText(/Anything else to add/),
      'Ate a sock?',
    )
    await user.click(screen.getByRole('button', { name: 'Get advice' }))

    expect(
      screen.getByRole('heading', { name: 'See a vet within 24 hours' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText('It has been getting worse for a day or more.'),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /Call Northside Vet/ }),
    ).toHaveAttribute('href', 'tel:2065550142')
    expect(
      screen.getByRole('heading', {
        name: 'Common causes to ask your vet about',
      }),
    ).toBeInTheDocument()
    expect(screen.getByText(/Something stuck in the gut/)).toBeInTheDocument()
    for (const line of [
      'Rex, Labrador, 3 years',
      'Eating: less',
      'Vomited more than once',
      'Started 1–3 days ago',
      'Since then: worse',
      'Owner’s words: “Ate a sock?”',
      '2 usual meals not logged in the last 3 days (4 of 6 logged)',
    ]) {
      expect(screen.getByText(line)).toBeInTheDocument()
    }
    expect(
      screen.getByText('This isn’t a diagnosis. When in doubt, call your vet.'),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Check the emergency signs' }),
    ).toHaveAttribute('href', '/health/check?pet=p1')
  })

  it('says “watch closely”, still with the call button, only for reassuring answers', async () => {
    const user = await openForm()
    await user.click(screen.getByLabelText('Vomited once'))
    await user.click(
      within(
        screen.getByRole('group', { name: 'Is it keeping water down?' }),
      ).getByRole('radio', { name: 'Yes' }),
    )
    await user.click(screen.getByRole('radio', { name: 'Today' }))
    await user.click(screen.getByRole('radio', { name: 'Same' }))
    await user.click(screen.getByRole('button', { name: 'Get advice' }))

    expect(
      screen.getByRole('heading', { name: 'Watch closely at home' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/call your vet if anything below/i),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /Call Northside Vet/ }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Watch for' }),
    ).toBeInTheDocument()
  })

  it('saves the check with the rules’ answer, answers and context', async () => {
    const user = await openForm()
    await user.click(screen.getByLabelText('Limping'))
    await user.click(screen.getByRole('radio', { name: 'Not at all' }))
    await user.click(screen.getByRole('radio', { name: 'Today' }))
    await user.click(screen.getByRole('button', { name: 'Get advice' }))

    expect(
      await screen.findByText('Saved to Rex’s health history.'),
    ).toBeInTheDocument()
    expect(net.sendCheck).toHaveBeenCalledWith(
      expect.objectContaining({
        pet_id: 'p1',
        household_id: 'h1',
        urgency: 'vet_24h',
        red_flags: [],
        result: expect.objectContaining({
          urgency: 'vet_24h',
          reasons: [
            'Not putting any weight on a leg can mean a fracture or serious injury.',
          ],
        }),
        input: expect.objectContaining({
          answers: expect.objectContaining({
            symptoms: ['limping'],
            since: 'today',
            followUps: { limp_weight: 'none' },
          }),
          context,
        }),
      }),
    )
  })

  it('gives advice without waiting for the pet’s details', async () => {
    net.loadTriageContext.mockImplementation(never)
    net.sendCheck.mockResolvedValue('retry')
    const user = await openForm()
    await user.click(screen.getByRole('radio', { name: 'Not eating' }))
    await user.click(screen.getByRole('radio', { name: 'Under 1 hour' }))
    await user.click(screen.getByRole('button', { name: 'Get advice' }))

    expect(
      screen.getByRole('heading', { name: 'Call your vet for advice' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Eating: not eating')).toBeInTheDocument()
    expect(
      await screen.findByText(/Not saved yet: no connection/),
    ).toBeInTheDocument()
    expect(pendingChecks()[0].input).toMatchObject({ context: null })
  })
})

describe('red flags described in other words', () => {
  it('turns the button into "Get help now" and goes to the emergency screen', async () => {
    const user = await openForm()
    await user.click(screen.getByLabelText('Blood in the vomit'))

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Something you chose can be an emergency.',
    )
    // No need to answer anything else first.
    await user.click(screen.getByRole('button', { name: 'Get help now' }))

    expect(
      screen.getByRole('heading', { name: 'Get help now' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/Vomiting or diarrhea again and again, with blood/),
    ).toBeInTheDocument()
  })

  it('catches a blocked bladder described in step 2', async () => {
    const user = await openForm('/health/check?pet=p2')
    await user.click(
      screen.getByLabelText(/Straining to pee, little comes out/),
    )
    await user.click(screen.getByRole('button', { name: 'Get help now' }))

    expect(screen.getByText(/blocked bladder/)).toBeInTheDocument()
  })

  it('treats a cat straining to poop as a possible blocked bladder until pee is confirmed', async () => {
    const user = await openForm('/health/check?pet=p2')
    await user.click(screen.getByLabelText('Straining to poop'))
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Something you chose can be an emergency.',
    )

    await user.click(
      screen.getByRole('radio', { name: 'Yes, a normal amount' }),
    )
    expect(screen.queryByRole('alert')).toBeNull()

    await user.click(screen.getByRole('radio', { name: 'Only drops' }))
    await user.click(screen.getByRole('button', { name: 'Get help now' }))
    expect(screen.getByText(/blocked bladder/)).toBeInTheDocument()
  })

  it('doesn’t treat a dog straining to poop as an emergency', async () => {
    const user = await openForm('/health/check?pet=p1')
    await user.click(screen.getByLabelText('Straining to poop'))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByRole('button', { name: 'Get advice' })).toBeEnabled()
  })
})

describe('the advice page on its own', () => {
  it('still offers a call when the check can’t be found', async () => {
    renderAt('/health/check/result?check=unknown')
    expect(
      await screen.findByRole('heading', { name: 'Call your vet for advice' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/isn’t on this phone and couldn’t be loaded/),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /Call Northside Vet/ }),
    ).toBeInTheDocument()
    expect(net.sendCheck).not.toHaveBeenCalled()
  })
})
