/**
 * Decides when the app should reload household data, given what the live
 * channel reports. Kept free of Supabase so it can be unit-tested.
 *
 * - A burst of changes (e.g. two quick taps) causes one reload, not one each.
 * - After the connection drops and comes back, it reloads once to pick up
 *   anything missed while offline. The first connection does not, since the
 *   page has just loaded its data anyway.
 * - `resume()` (tab visible again, network back) also reloads, because a phone
 *   may have paused the connection without saying so.
 */
export type SyncController = {
  /** A row changed somewhere in the household. */
  changed: () => void
  /** The channel reported its status. */
  status: (status: string) => void
  /** The app came back to the foreground or back online. */
  resume: () => void
  stop: () => void
}

export const SYNC_DEBOUNCE_MS = 250

export function createSyncController(
  reload: () => void,
  debounceMs = SYNC_DEBOUNCE_MS,
): SyncController {
  let timer: ReturnType<typeof setTimeout> | null = null
  let connectedBefore = false
  let stopped = false

  function schedule() {
    if (stopped || timer) return
    timer = setTimeout(() => {
      timer = null
      if (!stopped) reload()
    }, debounceMs)
  }

  return {
    changed: schedule,
    status(status) {
      if (status !== 'SUBSCRIBED') return
      if (connectedBefore) schedule()
      connectedBefore = true
    },
    resume: schedule,
    stop() {
      stopped = true
      if (timer) clearTimeout(timer)
      timer = null
    },
  }
}
