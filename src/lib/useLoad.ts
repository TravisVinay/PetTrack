import { errorMessage } from './errorMessage.ts'
import { useCallback, useEffect, useEffectEvent, useState } from 'react'

export type LoadState<T> =
  | { status: 'loading' }
  | { status: 'error'; error: string; reload: () => void }
  | { status: 'ready'; data: T; reload: () => void }

type Settled<T> = { key: string; runKey: string; data?: T; error?: string }

/**
 * Runs `load` when the component appears and whenever `key` changes.
 *
 * - `reload()` runs it again (e.g. a "Try again" button).
 * - Changing `refresh` also runs it again. While a re-run is in flight the
 *   previous data stays on screen, so lists don't flicker.
 */
export function useLoad<T>(
  key: string,
  load: () => Promise<T>,
  refresh: number = 0,
): LoadState<T> {
  const [attempt, setAttempt] = useState(0)
  const [settled, setSettled] = useState<Settled<T> | null>(null)
  const runKey = `${key}#${attempt}#${refresh}`
  const run = useEffectEvent(load)
  const reload = useCallback(() => setAttempt((n) => n + 1), [])

  useEffect(() => {
    let active = true
    run().then(
      (data) => {
        if (active) setSettled({ key, runKey, data })
      },
      (e: unknown) => {
        if (!active) return
        const error = errorMessage(e, 'Something went wrong.')
        setSettled({ key, runKey, error })
      },
    )
    return () => {
      active = false
    }
  }, [key, runKey])

  if (!settled || settled.key !== key) return { status: 'loading' }
  if (settled.error !== undefined) {
    // A re-run after an error shows "loading" rather than the old error.
    if (settled.runKey !== runKey) return { status: 'loading' }
    return { status: 'error', error: settled.error, reload }
  }
  return { status: 'ready', data: settled.data as T, reload }
}
