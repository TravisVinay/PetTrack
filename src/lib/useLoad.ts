import { useCallback, useEffect, useEffectEvent, useState } from 'react'

export type LoadState<T> =
  | { status: 'loading' }
  | { status: 'error'; error: string; reload: () => void }
  | { status: 'ready'; data: T; reload: () => void }

type Settled<T> = { key: string; data?: T; error?: string }

/**
 * Runs `load` when the component appears and whenever `key` changes.
 * `reload()` runs it again (e.g. a "Try again" button).
 */
export function useLoad<T>(key: string, load: () => Promise<T>): LoadState<T> {
  const [attempt, setAttempt] = useState(0)
  const [settled, setSettled] = useState<Settled<T> | null>(null)
  const runKey = `${key}#${attempt}`
  const run = useEffectEvent(load)
  const reload = useCallback(() => setAttempt((n) => n + 1), [])

  useEffect(() => {
    let active = true
    run().then(
      (data) => {
        if (active) setSettled({ key: runKey, data })
      },
      (e: unknown) => {
        if (!active) return
        const error = e instanceof Error ? e.message : 'Something went wrong.'
        setSettled({ key: runKey, error })
      },
    )
    return () => {
      active = false
    }
  }, [runKey])

  if (!settled || settled.key !== runKey) return { status: 'loading' }
  if (settled.error !== undefined) {
    return { status: 'error', error: settled.error, reload }
  }
  return { status: 'ready', data: settled.data as T, reload }
}
