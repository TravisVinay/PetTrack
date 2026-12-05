import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { WeighIn } from './weights.ts'
import WeightSection from './WeightSection.tsx'

const db = vi.hoisted(() => ({ weights: [] as WeighIn[] }))
const api = vi.hoisted(() => ({
  listWeights: vi.fn(),
  addWeight: vi.fn(),
  deleteWeight: vi.fn(),
}))
vi.mock('./weightsApi.ts', () => api)

const pet = { id: 'p1', household_id: 'h1', name: 'Rex' }
const kg = (lb: number) => Math.round(lb * 0.45359237 * 100) / 100
const entry = (id: string, lb: number, at: Date): WeighIn => ({
  id,
  weight_kg: kg(lb),
  measured_at: at.toISOString(),
})

function renderWeights(onChanged = vi.fn()) {
  render(<WeightSection pet={pet} onChanged={onChanged} />)
  return onChanged
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers({ toFake: ['Date'] })
  // Saturday 5 December 2026, 10 AM local time.
  vi.setSystemTime(new Date(2026, 11, 5, 10))
  db.weights = []
  api.listWeights.mockImplementation(async () => db.weights)
  api.addWeight.mockImplementation(
    async (_pet: unknown, e: { weight_kg: number; measured_at: string }) => {
      db.weights = [...db.weights, { id: `w${db.weights.length + 1}`, ...e }]
    },
  )
  api.deleteWeight.mockImplementation(async (id: string) => {
    db.weights = db.weights.filter((w) => w.id !== id)
  })
  vi.spyOn(window, 'confirm').mockReturnValue(true)
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('weight section', () => {
  it('explains what to do before the first weigh-in', async () => {
    renderWeights()
    expect(await screen.findByText(/No weigh-ins yet/)).toBeInTheDocument()
    expect(screen.queryByRole('img')).toBeNull()
  })

  it('charts the weigh-ins with the change and the latest value', async () => {
    db.weights = [
      entry('w1', 40, new Date(2026, 8, 10, 12)),
      entry('w2', 41, new Date(2026, 9, 20, 12)),
      entry('w3', 42.4, new Date(2026, 11, 1, 12)),
    ]
    renderWeights()

    const chart = await screen.findByRole('img', { name: /^Weight from/ })
    expect(chart).toHaveAccessibleName(/Sep 10 to Dec 1: 40 lb to 42.4 lb/)
    expect(within(chart).getByText('42.4 lb')).toBeInTheDocument()
    expect(screen.getByText('Up 2.4 lb (6%) since Sep 10')).toBeInTheDocument()
  })

  it('reads out each weigh-in with the arrow keys or a tap', async () => {
    db.weights = [
      entry('w1', 40, new Date(2026, 8, 10, 12)),
      entry('w2', 41, new Date(2026, 9, 20, 12)),
    ]
    renderWeights()
    const chart = await screen.findByRole('img', { name: /^Weight from/ })

    chart.focus()
    fireEvent.keyDown(chart, { key: 'ArrowLeft' })
    expect(screen.getByText('Sep 10: 40 lb')).toBeInTheDocument()
    fireEvent.keyDown(chart, { key: 'ArrowRight' })
    expect(screen.getByText('Oct 20: 41 lb')).toBeInTheDocument()

    // Give the chart a size (jsdom has no layout): 320px wide, as drawn.
    vi.spyOn(chart, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      width: 320,
    } as DOMRect)
    // A tap near the left edge snaps to the first weigh-in, the right to the last.
    fireEvent.pointerDown(chart, { clientX: 50 })
    expect(screen.getByText('Sep 10: 40 lb')).toBeInTheDocument()
    fireEvent.pointerMove(chart, { clientX: 300 })
    expect(screen.getByText('Oct 20: 41 lb')).toBeInTheDocument()
  })

  it('changes the time range', async () => {
    db.weights = [
      entry('old', 38, new Date(2025, 2, 1, 12)),
      entry('w1', 40, new Date(2026, 8, 10, 12)),
      entry('w2', 41, new Date(2026, 9, 20, 12)),
    ]
    renderWeights()
    expect(await screen.findByText(/since Sep 10$/)).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'All' }))
    expect(screen.getByRole('button', { name: 'All' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(
      screen.getByText('Up 3 lb (8%) since Mar 1, 2025'),
    ).toBeInTheDocument()
  })

  it('asks for another weigh-in when the period has only one', async () => {
    db.weights = [entry('w1', 40, new Date(2026, 11, 1, 12))]
    renderWeights()
    expect(
      await screen.findByText(/Only one weigh-in in this period/),
    ).toBeInTheDocument()
  })

  it('adds a weigh-in, checking the form first', async () => {
    const onChanged = renderWeights()
    await screen.findByText(/No weigh-ins yet/)

    await userEvent.click(screen.getByRole('button', { name: 'Add weigh-in' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save weigh-in' }))
    expect(screen.getByText('Enter the weight.')).toBeInTheDocument()
    expect(screen.getByLabelText('Weight (lb)')).toHaveFocus()
    expect(api.addWeight).not.toHaveBeenCalled()

    await userEvent.type(screen.getByLabelText('Weight (lb)'), '42.5')
    await userEvent.click(screen.getByRole('button', { name: 'Save weigh-in' }))

    expect(api.addWeight).toHaveBeenCalledWith(pet, {
      weight_kg: kg(42.5),
      measured_at: new Date(2026, 11, 5, 10).toISOString(),
    })
    expect(onChanged).toHaveBeenCalled()
    expect(await screen.findByText('42.5 lb')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Save weigh-in' })).toBeNull()
  })

  it('removes a weigh-in after confirming', async () => {
    db.weights = [entry('w1', 40, new Date(2026, 11, 1, 12))]
    const onChanged = renderWeights()

    await userEvent.click(
      await screen.findByRole('button', { name: 'Remove weigh-in from Dec 1' }),
    )
    expect(api.deleteWeight).toHaveBeenCalledWith('w1', 'p1')
    expect(onChanged).toHaveBeenCalled()
    expect(await screen.findByText(/No weigh-ins yet/)).toBeInTheDocument()
  })

  it('offers a retry when weigh-ins fail to load', async () => {
    api.listWeights.mockRejectedValueOnce(new Error('Network down'))
    renderWeights()
    expect(await screen.findByText(/Network down/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText(/No weigh-ins yet/)).toBeInTheDocument()
  })
})
