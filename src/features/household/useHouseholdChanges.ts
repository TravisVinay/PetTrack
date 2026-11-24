import { useEffect, useEffectEvent } from 'react'
import { createSyncController } from '../../lib/householdSync.ts'
import { supabase } from '../../lib/supabase.ts'

/**
 * Calls `onChange` whenever another member (or this user, on another device)
 * changes the household's data, and after reconnecting or returning to the
 * app. Listens on the private channel 'household:<id>', which the database
 * fills from triggers (see migration 20261123000000_household_realtime.sql).
 *
 * `onChange` should reload from the database rather than apply the change
 * itself, so a change can never show up twice.
 */
export function useHouseholdChanges(householdId: string, onChange: () => void) {
  const reload = useEffectEvent(onChange)

  useEffect(() => {
    const sync = createSyncController(() => reload())
    const channel = supabase
      .channel(`household:${householdId}`, { config: { private: true } })
      .on('broadcast', { event: '*' }, () => sync.changed())

    let cancelled = false
    // Private channels need the user's token before joining. If that fails,
    // joining still tries; the channel then reports an error status.
    supabase.realtime
      .setAuth()
      .catch(() => {})
      .then(() => {
        if (!cancelled) channel.subscribe((status) => sync.status(status))
      })

    function onVisible() {
      if (document.visibilityState === 'visible') sync.resume()
    }
    function onOnline() {
      sync.resume()
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onOnline)

    return () => {
      cancelled = true
      sync.stop()
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', onOnline)
      void supabase.removeChannel(channel)
    }
  }, [householdId])
}
