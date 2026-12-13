import { useEffect, useState } from 'react'
import { errorMessage } from '../../lib/errorMessage.ts'
import { useHousehold } from '../household/householdContext.ts'
import type { DeviceStatus } from './push.ts'
import { readDevice, turnOff, turnOn } from './pushDevice.ts'

const EXPLAIN: Record<Exclude<DeviceStatus, 'on' | 'off'>, string> = {
  unsupported: 'This browser can’t show notifications from PetTrack.',
  install:
    'On iPhone and iPad, add PetTrack to your Home Screen first: tap Share, then “Add to Home Screen”. Open it from there and turn notifications on here.',
  'no-worker':
    'Notifications aren’t ready on this device yet. Reload the page and try again.',
  blocked:
    'Notifications are blocked for PetTrack. Allow them in your browser or phone settings, then come back here.',
}

/** "Notifications on this device": turn push reminders on or off. */
export default function NotificationsSection() {
  const { household } = useHousehold()
  const [status, setStatus] = useState<DeviceStatus | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let current = true
    readDevice(household.id)
      .then((s) => current && setStatus(s))
      .catch(() => current && setStatus('off'))
    return () => {
      current = false
    }
  }, [household.id])

  async function change(action: () => Promise<DeviceStatus>, fail: string) {
    setBusy(true)
    setError(null)
    try {
      setStatus(await action())
    } catch (e) {
      setError(errorMessage(e, fail))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mt-6 rounded-lg border border-slate-200 p-3">
      <h2 className="text-sm font-semibold text-slate-700">
        Notifications on this device
      </h2>

      {status === null && (
        <p role="status" className="mt-1 text-sm text-slate-500">
          Checking…
        </p>
      )}

      {status === 'on' && (
        <p className="mt-1 text-sm text-slate-600">
          <span className="font-semibold text-teal-800">On.</span> You’ll get a
          notification when a medication dose is due and the day before a vet
          visit.
        </p>
      )}

      {status === 'off' && (
        <p className="mt-1 text-sm text-slate-600">
          Get a notification when a medication dose is due and the day before a
          vet visit, even when PetTrack isn’t open.
        </p>
      )}

      {status !== null && status !== 'on' && status !== 'off' && (
        <p className="mt-1 text-sm text-slate-600">{EXPLAIN[status]}</p>
      )}

      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-400">
          {error}
        </p>
      )}

      {status === 'off' && (
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            change(
              () => turnOn(household.id),
              'Could not turn notifications on.',
            )
          }
          className="mt-3 min-h-11 w-full rounded-lg bg-teal-700 px-4 font-semibold text-white disabled:opacity-60"
        >
          {busy ? 'Turning on…' : 'Turn on notifications'}
        </button>
      )}
      {status === 'on' && (
        <button
          type="button"
          disabled={busy}
          onClick={() => change(turnOff, 'Could not turn notifications off.')}
          className="mt-3 min-h-11 w-full rounded-lg border border-slate-300 px-4 font-medium text-slate-700 disabled:opacity-60"
        >
          {busy ? 'Turning off…' : 'Turn off notifications'}
        </button>
      )}
    </div>
  )
}
