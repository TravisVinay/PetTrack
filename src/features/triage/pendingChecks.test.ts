import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { EmergencyCheck } from './emergency.ts'
import type { SymptomCheckRow } from './symptomCheck.ts'
import {
  PENDING_MAX_AGE_MS,
  flushChecks,
  isPending,
  pendingChecks,
  queueCheck,
  type SendOutcome,
} from './pendingChecks.ts'

const now = new Date('2026-01-12T20:00:00Z')

function check(id: string, createdAt: Date = now): EmergencyCheck {
  return {
    id,
    pet_id: 'p1',
    household_id: 'h1',
    input: { flags: ['seizure'], toxins: [] },
    red_flags: ['seizure'],
    result: null,
    urgency: 'emergency',
    created_at: createdAt.toISOString(),
  }
}

beforeEach(() => localStorage.clear())

describe('the pending symptom checks', () => {
  it('keeps checks on the device until they are sent', () => {
    queueCheck(check('a'))
    queueCheck(check('b'))
    expect(pendingChecks().map((c) => c.id)).toEqual(['a', 'b'])
    expect(isPending('a')).toBe(true)
  })

  it('stores a check once, however often it is queued', () => {
    queueCheck(check('a'))
    queueCheck(check('a'))
    expect(pendingChecks()).toHaveLength(1)
  })

  it('removes saved checks and keeps ones to retry', async () => {
    queueCheck(check('saved'))
    queueCheck(check('offline'))
    const send = vi.fn(async (c: SymptomCheckRow): Promise<SendOutcome> =>
      c.id === 'saved' ? 'saved' : 'retry',
    )

    await flushChecks(send, now)

    expect(send).toHaveBeenCalledTimes(2)
    expect(pendingChecks().map((c) => c.id)).toEqual(['offline'])
  })

  it('gives up on checks that can never be saved', async () => {
    queueCheck(check('pet-removed'))
    await flushChecks(async () => 'give_up', now)
    expect(pendingChecks()).toEqual([])
  })

  it('drops checks that have waited too long, without sending them', async () => {
    queueCheck(check('old', new Date(now.getTime() - PENDING_MAX_AGE_MS - 1)))
    const send = vi.fn(async (): Promise<SendOutcome> => 'retry')
    await flushChecks(send, now)
    expect(send).not.toHaveBeenCalled()
    expect(pendingChecks()).toEqual([])
  })

  it('keeps a check queued while another was being sent', async () => {
    queueCheck(check('a'))
    await flushChecks(async () => {
      queueCheck(check('b'))
      return 'saved'
    }, now)
    expect(pendingChecks().map((c) => c.id)).toEqual(['b'])
  })

  it('shares one run between overlapping calls', async () => {
    queueCheck(check('a'))
    let release!: () => void
    const send = vi.fn(
      () =>
        new Promise<SendOutcome>((resolve) => {
          release = () => resolve('saved')
        }),
    )
    const first = flushChecks(send, now)
    const second = flushChecks(send, now)
    expect(second).toBe(first)
    release()
    await first
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('still sends later checks after a run with nothing to send', async () => {
    await flushChecks(async () => 'saved', now)
    queueCheck(check('a'))
    const send = vi.fn(async (): Promise<SendOutcome> => 'saved')
    await flushChecks(send, now)
    expect(send).toHaveBeenCalledTimes(1)
    expect(pendingChecks()).toEqual([])
  })

  it('treats unreadable storage as empty', () => {
    localStorage.setItem('pettrack:pending-symptom-checks', '{not json')
    expect(pendingChecks()).toEqual([])
  })
})
