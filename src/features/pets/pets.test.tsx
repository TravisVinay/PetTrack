import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext, type AuthState } from '../auth/authContext.ts'
import { HouseholdContext } from '../household/householdContext.ts'
import QuickLogProvider from '../logs/QuickLogProvider.tsx'
import type { CurrentHousehold } from '../household/householdApi.ts'
import PetDetailPage from './PetDetailPage.tsx'
import PetFormPage from './PetFormPage.tsx'
import PetsPage from './PetsPage.tsx'
import type { Pet } from './petsApi.ts'

const api = vi.hoisted(() => ({
  listPets: vi.fn(),
  getPet: vi.fn(),
  createPet: vi.fn(),
  updatePet: vi.fn(),
  deletePet: vi.fn(),
}))

vi.mock('./petsApi.ts', () => api)
vi.mock('../household/useHouseholdChanges.ts', () => ({
  useHouseholdChanges: () => {},
}))
vi.mock('../medications/medicationsApi.ts', () => ({
  listMedications: vi.fn(async () => []),
}))
vi.mock('../weights/weightsApi.ts', () => ({
  listWeights: vi.fn(async () => []),
}))
vi.mock('../photos/photosApi.ts', () => ({
  listPhotos: vi.fn(async () => []),
}))
vi.mock('../triage/symptomChecksApi.ts', () => ({
  listSymptomChecks: vi.fn(async () => []),
}))
vi.mock('../logs/logsApi.ts', () => ({
  listRecentLogs: vi.fn(async () => []),
  listLogsSince: vi.fn(async () => []),
  listLastLogs: vi.fn(async () => []),
  listMemberNames: vi.fn(async () => new Map()),
}))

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

const rex: Pet = {
  id: 'p1',
  household_id: 'h1',
  name: 'Rex',
  species: 'dog',
  breed: 'Beagle',
  sex: 'male',
  neutered: true,
  birthday: '2020-01-15',
  weight_kg: 12.5,
  photo_path: null,
  notes: 'Allergic to chicken',
  feedings: ['Breakfast', 'Dinner'],
  quick_logs: ['walked', 'bath', 'groomed'],
  created_at: '2026-01-01T00:00:00Z',
  photoUrl: null,
}

const mia: Pet = {
  ...rex,
  id: 'p2',
  name: 'Mia',
  species: 'cat',
  breed: null,
  sex: 'unknown',
  neutered: null,
  birthday: null,
  weight_kg: null,
  notes: null,
  photo_path: 'h1/p2/1.jpg',
  photoUrl: 'https://example.test/mia.jpg',
}

function renderAt(path: string) {
  return render(
    <AuthContext.Provider value={auth}>
      <HouseholdContext.Provider value={current}>
        <MemoryRouter initialEntries={[path]}>
          <QuickLogProvider>
            <Routes>
              <Route path="pets" element={<PetsPage />} />
              <Route path="pets/new" element={<PetFormPage />} />
              <Route path="pets/:petId" element={<PetDetailPage />} />
              <Route path="pets/:petId/edit" element={<PetFormPage />} />
            </Routes>
          </QuickLogProvider>
        </MemoryRouter>
      </HouseholdContext.Provider>
    </AuthContext.Provider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  api.listPets.mockResolvedValue([mia, rex])
  api.getPet.mockImplementation(async (id: string) =>
    id === 'p1' ? rex : id === 'p2' ? mia : null,
  )
})

describe('pets list', () => {
  it('shows a card per pet with photo or placeholder', async () => {
    renderAt('/pets')

    const rexCard = await screen.findByRole('link', { name: /Rex/ })
    expect(rexCard).toHaveAttribute('href', '/pets/p1')
    expect(within(rexCard).getByText(/Beagle/)).toBeInTheDocument()
    expect(
      within(rexCard).getByRole('img', { name: 'No photo of Rex yet' }),
    ).toBeInTheDocument()

    const miaCard = screen.getByRole('link', { name: /Mia/ })
    expect(within(miaCard).getByText('Cat')).toBeInTheDocument()
    expect(
      within(miaCard).getByRole('img', { name: 'Photo of Mia' }),
    ).toHaveAttribute('src', 'https://example.test/mia.jpg')
    expect(api.listPets).toHaveBeenCalledWith('h1')
  })

  it('shows an empty state when there are no pets', async () => {
    api.listPets.mockResolvedValue([])
    renderAt('/pets')

    expect(await screen.findByText(/No pets yet/)).toBeInTheDocument()
  })

  it('lets the user retry after a failed load', async () => {
    api.listPets.mockRejectedValueOnce(new Error('Network down'))
    renderAt('/pets')

    expect(await screen.findByRole('alert')).toHaveTextContent('Network down')
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByRole('link', { name: /Rex/ })).toBeInTheDocument()
  })
})

describe('adding a pet', () => {
  it('validates, saves and opens the new pet', async () => {
    api.createPet.mockResolvedValue('p1')
    renderAt('/pets/new')

    await userEvent.click(screen.getByRole('button', { name: 'Add pet' }))
    expect(screen.getByText("Enter your pet's name.")).toBeInTheDocument()
    // Takes the owner to the first problem, which may be off-screen.
    expect(screen.getByLabelText('Name')).toHaveFocus()
    expect(api.createPet).not.toHaveBeenCalled()

    await userEvent.type(screen.getByLabelText('Name'), 'Rex')
    await userEvent.selectOptions(screen.getByLabelText('Species'), 'dog')
    await userEvent.type(screen.getByLabelText(/Breed/), 'Beagle')
    await userEvent.selectOptions(screen.getByLabelText('Sex'), 'male')
    await userEvent.click(screen.getByLabelText('Neutered'))
    await userEvent.type(screen.getByLabelText(/Weight/), '12.5')
    await userEvent.click(screen.getByRole('button', { name: 'Add pet' }))

    expect(api.createPet).toHaveBeenCalledWith(
      'h1',
      {
        name: 'Rex',
        species: 'dog',
        breed: 'Beagle',
        sex: 'male',
        neutered: true,
        birthday: null,
        weight_kg: 5.67,
        notes: null,
        feedings: ['Breakfast', 'Dinner'],
        quick_logs: ['walked', 'bath', 'groomed'],
      },
      null,
    )
    expect(
      await screen.findByRole('heading', { name: 'Rex' }),
    ).toBeInTheDocument()
  })

  it('shows the error and stays on the form when saving fails', async () => {
    api.createPet.mockRejectedValue(new Error('Upload failed'))
    renderAt('/pets/new')

    await userEvent.type(screen.getByLabelText('Name'), 'Rex')
    await userEvent.selectOptions(screen.getByLabelText('Species'), 'dog')
    await userEvent.click(screen.getByRole('button', { name: 'Add pet' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Upload failed')
    expect(screen.getByLabelText('Name')).toHaveValue('Rex')
  })
})

describe('daily care settings', () => {
  it('suggests a routine for the species: cats get no Walked or Groomed', async () => {
    api.createPet.mockResolvedValue('p2')
    renderAt('/pets/new')

    await userEvent.type(screen.getByLabelText('Name'), 'Mia')
    await userEvent.selectOptions(screen.getByLabelText('Species'), 'cat')

    expect(screen.getByLabelText('Feeding schedule')).toHaveValue(
      'Breakfast\nDinner',
    )
    expect(screen.getByLabelText('Walked')).not.toBeChecked()
    expect(screen.getByLabelText('Groomed')).not.toBeChecked()
    expect(screen.getByLabelText('Bath')).toBeChecked()

    await userEvent.click(screen.getByRole('button', { name: 'Add pet' }))

    expect(api.createPet).toHaveBeenCalledWith(
      'h1',
      expect.objectContaining({
        feedings: ['Breakfast', 'Dinner'],
        quick_logs: ['bath'],
      }),
      null,
    )
  })

  it("keeps the user's own routine when the species changes afterwards", async () => {
    api.createPet.mockResolvedValue('p1')
    renderAt('/pets/new')

    await userEvent.type(screen.getByLabelText('Name'), 'Rex')
    await userEvent.selectOptions(screen.getByLabelText('Species'), 'dog')
    const schedule = screen.getByLabelText('Feeding schedule')
    await userEvent.clear(schedule)
    await userEvent.type(schedule, 'Breakfast{enter}Has kibble')
    await userEvent.click(screen.getByLabelText('Groomed'))
    await userEvent.selectOptions(screen.getByLabelText('Species'), 'cat')
    await userEvent.click(screen.getByRole('button', { name: 'Add pet' }))

    expect(api.createPet).toHaveBeenCalledWith(
      'h1',
      expect.objectContaining({
        species: 'cat',
        feedings: ['Breakfast', 'Has kibble'],
        quick_logs: ['walked', 'bath'],
      }),
      null,
    )
  })

  it('edits the routine of an existing pet', async () => {
    api.updatePet.mockResolvedValue(undefined)
    renderAt('/pets/p1/edit')

    const schedule = await screen.findByLabelText('Feeding schedule')
    expect(schedule).toHaveValue('Breakfast\nDinner')
    await userEvent.type(schedule, '{enter}Has kibble')
    await userEvent.click(screen.getByLabelText('Walked'))
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(api.updatePet).toHaveBeenCalledWith(
      rex,
      expect.objectContaining({
        feedings: ['Breakfast', 'Dinner', 'Has kibble'],
        quick_logs: ['bath', 'groomed'],
      }),
      { kind: 'keep' },
    )
  })

  it('rejects a schedule with too many items', async () => {
    renderAt('/pets/p1/edit')

    const schedule = await screen.findByLabelText('Feeding schedule')
    await userEvent.clear(schedule)
    fireEvent.change(schedule, {
      target: {
        value: Array.from({ length: 9 }, (_, i) => `Meal ${i}`).join('\n'),
      },
    })
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(screen.getByText(/8 items or fewer/)).toBeInTheDocument()
    expect(api.updatePet).not.toHaveBeenCalled()
  })
})

describe('pet detail', () => {
  it('shows the profile with the age worked out from the birthday', async () => {
    renderAt('/pets/p1')

    expect(
      await screen.findByRole('heading', { name: 'Rex' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Male, neutered')).toBeInTheDocument()
    expect(screen.getByText('27.6 lb')).toBeInTheDocument()
    expect(screen.getByText('Allergic to chicken')).toBeInTheDocument()
    expect(screen.getByText('Age').nextElementSibling).toHaveTextContent(
      /years/,
    )
  })

  it('says so when the pet does not exist', async () => {
    renderAt('/pets/nope')

    expect(await screen.findByText(/doesn't exist/)).toBeInTheDocument()
  })

  it('removes a pet only after confirming', async () => {
    api.deletePet.mockResolvedValue(undefined)
    renderAt('/pets/p1')

    await userEvent.click(
      await screen.findByRole('button', { name: 'Remove pet' }),
    )
    expect(api.deletePet).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name: 'Yes, remove' }))

    expect(api.deletePet).toHaveBeenCalledWith(rex)
    expect(
      await screen.findByRole('heading', { name: 'Pets' }),
    ).toBeInTheDocument()
  })
})

describe('editing a pet', () => {
  it('starts from the saved values and saves the changes', async () => {
    api.updatePet.mockResolvedValue(undefined)
    renderAt('/pets/p1/edit')

    const name = await screen.findByLabelText('Name')
    expect(name).toHaveValue('Rex')
    expect(screen.getByLabelText('Species')).toHaveValue('dog')
    expect(screen.getByLabelText('Neutered')).toBeChecked()

    await userEvent.clear(name)
    await userEvent.type(name, 'Rexy')
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(api.updatePet).toHaveBeenCalledWith(
      rex,
      expect.objectContaining({ name: 'Rexy', breed: 'Beagle' }),
      { kind: 'keep' },
    )
  })

  it('can remove the existing photo', async () => {
    api.updatePet.mockResolvedValue(undefined)
    renderAt('/pets/p2/edit')

    await userEvent.click(
      await screen.findByRole('button', { name: 'Remove photo' }),
    )
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(api.updatePet).toHaveBeenCalledWith(mia, expect.anything(), {
      kind: 'remove',
    })
  })
})
