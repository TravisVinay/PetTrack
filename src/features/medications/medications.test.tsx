import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CurrentHousehold } from '../household/householdApi.ts'
import { HouseholdContext } from '../household/householdContext.ts'
import type { Medication } from './medicationForm.ts'
import MedicationFormPage from './MedicationFormPage.tsx'
import MedicationsSection from './MedicationsSection.tsx'

const api = vi.hoisted(() => ({
  listMedications: vi.fn(),
  getMedication: vi.fn(),
  createMedication: vi.fn(),
  updateMedication: vi.fn(),
  deleteMedication: vi.fn(),
}))
vi.mock('./medicationsApi.ts', () => api)

const current = {
  household: { id: 'h1', name: 'The Riveras' },
  role: 'owner',
  displayName: 'Alice',
} as CurrentHousehold

const apoquel: Medication = {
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
}

function renderAt(path: string) {
  return render(
    <HouseholdContext.Provider value={current}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route
            path="pets/:petId"
            element={<MedicationsSection petId="p1" />}
          />
          <Route
            path="pets/:petId/medications/new"
            element={<MedicationFormPage />}
          />
          <Route
            path="pets/:petId/medications/:medicationId/edit"
            element={<MedicationFormPage />}
          />
        </Routes>
      </MemoryRouter>
    </HouseholdContext.Provider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers({ toFake: ['Date'] })
  // Monday 12 January 2026, noon local time.
  vi.setSystemTime(new Date(2026, 0, 12, 12))
})
afterEach(() => vi.useRealTimers())

describe('the medications list on a pet', () => {
  it('shows each medication with its schedule and next dose', async () => {
    api.listMedications.mockResolvedValue([
      {
        ...apoquel,
        doses: [{ given_at: new Date(2026, 0, 12, 8).toISOString() }],
      },
      {
        ...apoquel,
        id: 'm2',
        name: 'Heartgard',
        dose: null,
        frequency: 'weekly',
        times_of_day: ['09:00:00'],
        start_date: '2026-01-05',
        doses: [],
      },
      {
        ...apoquel,
        id: 'm3',
        name: 'Pain relief',
        frequency: 'as_needed',
        times_of_day: [],
        doses: [],
      },
      {
        ...apoquel,
        id: 'm4',
        name: 'Old antibiotic',
        active: false,
        doses: [],
      },
    ])
    renderAt('/pets/p1')

    const items = await screen.findAllByRole('listitem')
    expect(items).toHaveLength(4)

    expect(items[0]).toHaveTextContent('Apoquel · 16 mg')
    expect(items[0]).toHaveTextContent(/Twice a day · 8:00\sAM, 8:00\sPM/)
    expect(items[0]).toHaveTextContent(/Due today at 8:00\sPM/)

    expect(items[1]).toHaveTextContent(/Weekly on Mondays/)
    expect(within(items[1]).getByText(/Overdue since 9:00\sAM/)).toHaveClass(
      'bg-amber-100',
    )

    expect(items[2]).toHaveTextContent('As needed')
    expect(items[3]).toHaveTextContent('Stopped')

    expect(within(items[0]).getByRole('link')).toHaveAttribute(
      'href',
      '/pets/p1/medications/m1/edit',
    )
    expect(api.listMedications).toHaveBeenCalledWith('p1')
  })

  it('invites adding one when there are none', async () => {
    api.listMedications.mockResolvedValue([])
    renderAt('/pets/p1')
    expect(await screen.findByText(/No medications/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '+ Add' })).toHaveAttribute(
      'href',
      '/pets/p1/medications/new',
    )
  })
})

describe('adding and editing a medication', () => {
  it('adds a twice-a-day medication and returns to the pet', async () => {
    vi.useRealTimers() // userEvent needs real timers
    api.createMedication.mockResolvedValue(apoquel)
    api.listMedications.mockResolvedValue([])
    renderAt('/pets/p1/medications/new')

    const user = userEvent.setup()
    await user.type(await screen.findByLabelText('Medication'), 'Apoquel')
    await user.type(screen.getByLabelText(/Dose/), '16 mg')
    await user.selectOptions(screen.getByLabelText('How often'), 'twice_daily')
    expect(screen.getByLabelText('First dose')).toHaveValue('08:00')
    expect(screen.getByLabelText('Second dose')).toHaveValue('20:00')
    await user.click(screen.getByRole('button', { name: 'Add medication' }))

    expect(api.createMedication).toHaveBeenCalledWith(
      { id: 'p1', householdId: 'h1' },
      expect.objectContaining({
        name: 'Apoquel',
        dose: '16 mg',
        frequency: 'daily',
        times_of_day: ['08:00', '20:00'],
        interval_days: null,
      }),
    )
    expect(await screen.findByText(/No medications/)).toBeInTheDocument()
  })

  it('asks how many days for "every few days"', async () => {
    vi.useRealTimers()
    renderAt('/pets/p1/medications/new')
    const user = userEvent.setup()
    await user.type(await screen.findByLabelText('Medication'), 'Drops')
    await user.selectOptions(screen.getByLabelText('How often'), 'every_n_days')
    const days = screen.getByLabelText('Every how many days')
    await user.clear(days)
    await user.type(days, '1')
    await user.click(screen.getByRole('button', { name: 'Add medication' }))

    expect(screen.getByText(/from 2 to 90/)).toBeInTheDocument()
    expect(api.createMedication).not.toHaveBeenCalled()
  })

  it('shows no times for "only when needed"', async () => {
    vi.useRealTimers()
    renderAt('/pets/p1/medications/new')
    const user = userEvent.setup()
    await user.selectOptions(
      await screen.findByLabelText('How often'),
      'as_needed',
    )
    expect(screen.queryByLabelText('Time')).not.toBeInTheDocument()
  })

  it('edits, stops and deletes an existing medication', async () => {
    vi.useRealTimers()
    api.getMedication.mockResolvedValue(apoquel)
    api.updateMedication.mockResolvedValue(undefined)
    api.listMedications.mockResolvedValue([])
    renderAt('/pets/p1/medications/m1/edit')
    const user = userEvent.setup()

    expect(await screen.findByLabelText('Medication')).toHaveValue('Apoquel')
    expect(screen.getByLabelText('How often')).toHaveValue('twice_daily')

    await user.click(
      screen.getByRole('button', { name: 'Stop this medication' }),
    )
    expect(api.updateMedication).toHaveBeenCalledWith('m1', { active: false })
    expect(await screen.findByText(/No medications/)).toBeInTheDocument()
  })

  it('confirms before deleting', async () => {
    vi.useRealTimers()
    api.getMedication.mockResolvedValue(apoquel)
    api.deleteMedication.mockResolvedValue(undefined)
    api.listMedications.mockResolvedValue([])
    renderAt('/pets/p1/medications/m1/edit')
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    expect(api.deleteMedication).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Yes, delete' }))
    expect(api.deleteMedication).toHaveBeenCalledWith('m1')
  })

  it('offers to restart a stopped medication', async () => {
    vi.useRealTimers()
    api.getMedication.mockResolvedValue({ ...apoquel, active: false })
    renderAt('/pets/p1/medications/m1/edit')
    expect(
      await screen.findByRole('button', { name: 'Restart this medication' }),
    ).toBeInTheDocument()
  })
})
