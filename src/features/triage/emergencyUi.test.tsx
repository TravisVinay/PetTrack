import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { writeCache } from '../../lib/localCache.ts'
import type { Clinic } from '../clinic/clinic.ts'
import type { CurrentHousehold } from '../household/householdApi.ts'
import { HouseholdContext } from '../household/householdContext.ts'
import EmergencyPage from './EmergencyPage.tsx'
import { pendingChecks } from './pendingChecks.ts'
import SymptomCheckPage from './SymptomCheckPage.tsx'

/** A connection that never answers. */
const never = () => new Promise<never>(() => {})

const net = vi.hoisted(() => ({
  getClinic: vi.fn(),
  listPets: vi.fn(),
  sendCheck: vi.fn(),
}))

vi.mock('../clinic/clinicApi.ts', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getClinic: net.getClinic,
}))
vi.mock('../pets/petsApi.ts', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  listPets: net.listPets,
}))
vi.mock('./symptomChecksApi.ts', () => ({ sendCheck: net.sendCheck }))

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

const pets = [
  { id: 'p1', name: 'Rex', species: 'dog' },
  { id: 'p2', name: 'Mia', species: 'cat' },
]

function renderAt(path: string) {
  return render(
    <HouseholdContext.Provider value={household}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="health/check" element={<SymptomCheckPage />} />
          <Route path="health/check/emergency" element={<EmergencyPage />} />
        </Routes>
      </MemoryRouter>
    </HouseholdContext.Provider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  // A bad connection: loading never finishes, and saving fails (sendCheck
  // turns a request that hangs into 'retry' after a timeout).
  net.getClinic.mockImplementation(never)
  net.listPets.mockImplementation(never)
  net.sendCheck.mockResolvedValue('retry')
  // What this phone saved the last time it was online.
  writeCache('clinic:h1', clinic)
  writeCache('pets:h1', pets)
})

describe('with a bad connection', () => {
  it('goes from a ticked red flag to the emergency screen', async () => {
    const user = userEvent.setup()
    renderAt('/health/check?pet=p1')

    expect(
      screen.queryByRole('button', { name: 'Get help now' }),
    ).not.toBeInTheDocument()
    await user.click(screen.getByLabelText('Having or just had a seizure'))
    await user.click(screen.getByRole('button', { name: 'Get help now' }))

    expect(
      screen.getByRole('heading', { name: 'Get help now' }),
    ).toBeInTheDocument()
    expect(screen.getByText(/Rex needs to see a vet now/)).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Call Northside Vet · (206) 555-0142' }),
    ).toHaveAttribute('href', 'tel:2065550142')
    expect(
      screen.getByRole('link', { name: 'Find an emergency vet near you' }),
    ).toHaveAttribute('href', expect.stringContaining('emergency%20vet'))
    expect(screen.getByText(/Seizures need a vet/)).toBeInTheDocument()
    expect(
      screen.getByText('This isn’t a diagnosis. When in doubt, call your vet.'),
    ).toBeInTheDocument()
  })

  it('keeps the check on the phone to send later', async () => {
    const user = userEvent.setup()
    renderAt('/health/check?pet=p1')

    await user.click(screen.getByLabelText(/Trouble breathing/))
    await user.click(screen.getByRole('button', { name: 'Get help now' }))

    expect(
      await screen.findByText(/Not saved yet: no connection/),
    ).toBeInTheDocument()
    expect(pendingChecks()).toEqual([
      expect.objectContaining({
        pet_id: 'p1',
        household_id: 'h1',
        red_flags: ['breathing'],
        urgency: 'emergency',
        result: null,
      }),
    ])
  })

  it('points to emergency vets when no vet number was ever saved here', () => {
    localStorage.clear()
    renderAt('/health/check/emergency?check=c1&flags=collapse')

    expect(
      screen.getByText(/No vet phone number is saved on this phone/),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Find an emergency vet near you' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /^Call / })).toBeNull()
  })

  it('asks every question when no pets are saved on the phone', () => {
    localStorage.clear()
    renderAt('/health/check')
    expect(screen.getByLabelText(/Swollen or hard belly/)).toBeInTheDocument()
    expect(screen.getByLabelText(/Straining to pee/)).toBeInTheDocument()
  })
})

describe('the red-flag questions', () => {
  it('asks about bloat for dogs and urinary blockage for cats', async () => {
    const user = userEvent.setup()
    renderAt('/health/check?pet=p1')

    expect(screen.getByLabelText(/Swollen or hard belly/)).toBeInTheDocument()
    expect(screen.queryByLabelText(/Straining to pee/)).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Mia' }))
    expect(screen.getByLabelText(/Straining to pee/)).toBeInTheDocument()
    expect(screen.queryByLabelText(/Swollen or hard belly/)).toBeNull()
  })

  it('offers a call button before anything is ticked', () => {
    renderAt('/health/check')
    expect(
      screen.getByRole('link', { name: /Call Northside Vet/ }),
    ).toBeInTheDocument()
  })

  it('does not reassure when nothing is ticked', async () => {
    const user = userEvent.setup()
    renderAt('/health/check?pet=p1')
    await user.click(screen.getByRole('button', { name: 'None of these' }))

    const note = screen.getByRole('status')
    expect(note).toHaveTextContent('if you’re worried, call your vet')
    expect(note).toHaveTextContent(
      'This isn’t a diagnosis. When in doubt, call your vet.',
    )
  })
})

describe('poisoning', () => {
  it('shows both poison hotlines and what was eaten', async () => {
    const user = userEvent.setup()
    renderAt('/health/check?pet=p2')

    await user.click(screen.getByLabelText(/might be poisonous/))
    await user.click(screen.getByLabelText(/Lilies/))
    await user.click(screen.getByRole('button', { name: 'Get help now' }))

    const poison = screen
      .getByRole('heading', { name: 'Possible poisoning' })
      .closest('div')!
    expect(within(poison).getByText(/Lilies/)).toBeInTheDocument()
    expect(
      within(poison).getByRole('link', { name: /ASPCA Animal Poison Control/ }),
    ).toHaveAttribute('href', 'tel:+18884264435')
    expect(
      within(poison).getByRole('link', { name: /Pet Poison Helpline/ }),
    ).toHaveAttribute('href', 'tel:+18557647661')
  })

  it('does not show hotlines for other emergencies', () => {
    renderAt('/health/check/emergency?check=c1&pet=p1&flags=bleeding')
    expect(screen.queryByText('Possible poisoning')).toBeNull()
  })
})

describe('saving the check', () => {
  it('says when it was saved', async () => {
    net.sendCheck.mockResolvedValue('saved')
    renderAt('/health/check/emergency?check=c1&pet=p1&flags=seizure')

    expect(
      await screen.findByText('Saved to Rex’s health history.'),
    ).toBeInTheDocument()
    expect(net.sendCheck).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'c1', red_flags: ['seizure'] }),
    )
    await waitFor(() => expect(pendingChecks()).toEqual([]))
  })

  it('cannot save without a pet, but still shows the help', () => {
    renderAt('/health/check/emergency?check=c1&flags=seizure')
    expect(
      screen.getByText(/No pet was chosen, so this isn’t saved/),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /Call Northside Vet/ }),
    ).toBeInTheDocument()
    expect(net.sendCheck).not.toHaveBeenCalled()
  })
})
