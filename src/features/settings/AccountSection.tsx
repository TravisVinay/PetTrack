import { errorMessage } from '../../lib/errorMessage.ts'
import { useState } from 'react'
import { useAuth } from '../auth/authContext.ts'
import { turnOffQuietly } from '../notifications/pushDevice.ts'

export default function AccountSection() {
  const { user, signOut } = useAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSignOut() {
    setBusy(true)
    setError(null)
    try {
      // While still signed in, so this device stops getting reminders.
      await turnOffQuietly()
      await signOut()
    } catch (e) {
      setError(errorMessage(e, 'Could not sign out.'))
      setBusy(false)
    }
  }

  return (
    <div className="mt-6 rounded-lg border border-slate-200 p-3">
      <h2 className="text-sm font-semibold text-slate-700">Account</h2>
      <p className="mt-1 text-sm break-all text-slate-600">
        Signed in as {user?.email ?? 'unknown'}
      </p>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-400">
          {error}
        </p>
      )}
      <button
        type="button"
        disabled={busy}
        onClick={handleSignOut}
        className="mt-3 min-h-11 w-full rounded-lg border border-slate-300 px-4 font-medium text-slate-700 disabled:opacity-60"
      >
        Sign out
      </button>
    </div>
  )
}
