import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSyncController } from './householdSync.ts'

describe('createSyncController', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('reloads shortly after a change', () => {
    const reload = vi.fn()
    const sync = createSyncController(reload, 100)
    sync.changed()
    expect(reload).not.toHaveBeenCalled()
    vi.advanceTimersByTime(100)
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('reloads once for a burst of changes', () => {
    const reload = vi.fn()
    const sync = createSyncController(reload, 100)
    sync.changed()
    sync.changed()
    vi.advanceTimersByTime(50)
    sync.changed()
    vi.advanceTimersByTime(100)
    expect(reload).toHaveBeenCalledTimes(1)
    sync.changed()
    vi.advanceTimersByTime(100)
    expect(reload).toHaveBeenCalledTimes(2)
  })

  it('does not reload on the first connection', () => {
    const reload = vi.fn()
    const sync = createSyncController(reload, 100)
    sync.status('SUBSCRIBED')
    vi.advanceTimersByTime(1000)
    expect(reload).not.toHaveBeenCalled()
  })

  it('catches up after reconnecting', () => {
    const reload = vi.fn()
    const sync = createSyncController(reload, 100)
    sync.status('SUBSCRIBED')
    sync.status('CHANNEL_ERROR')
    sync.status('TIMED_OUT')
    vi.advanceTimersByTime(1000)
    expect(reload).not.toHaveBeenCalled()
    sync.status('SUBSCRIBED')
    vi.advanceTimersByTime(100)
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('reloads when the app resumes', () => {
    const reload = vi.fn()
    const sync = createSyncController(reload, 100)
    sync.resume()
    vi.advanceTimersByTime(100)
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('does nothing after stop', () => {
    const reload = vi.fn()
    const sync = createSyncController(reload, 100)
    sync.changed()
    sync.stop()
    sync.changed()
    sync.resume()
    vi.advanceTimersByTime(1000)
    expect(reload).not.toHaveBeenCalled()
  })
})
