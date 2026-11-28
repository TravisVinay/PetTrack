import { errorMessage } from '../../lib/errorMessage.ts'
import { useState, type FormEvent } from 'react'
import { Navigate, useLocation } from 'react-router'
import LoadingScreen from '../../components/LoadingScreen.tsx'
import { supabase } from '../../lib/supabase.ts'
import { safeNextPath } from '../household/invites.ts'
import { useAuth } from './authContext.ts'

type Mode = 'sign-in' | 'sign-up'

const inputClass =
  'mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-base ' +
  'focus:border-teal-600 focus:ring-2 focus:ring-teal-600/30 focus:outline-none'

export default function SignInPage() {
  const { loading, session } = useAuth()
  const location = useLocation()
  // Where to go after signing in, e.g. back to an invite link.
  const next = safeNextPath((location.state as { next?: unknown } | null)?.next)
  const redirectTo = window.location.origin + next
  const [mode, setMode] = useState<Mode>('sign-in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  if (loading) return <LoadingScreen />
  if (session) return <Navigate to={next} replace />

  const isSignUp = mode === 'sign-up'

  async function run(action: () => Promise<string | null>) {
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      setNotice(await action())
    } catch (e) {
      setError(errorMessage(e, 'Something went wrong.'))
    } finally {
      setBusy(false)
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    run(async () => {
      if (isSignUp) {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: redirectTo },
        })
        if (error) throw error
        // No session means the project requires confirming the email first.
        return data.session
          ? null
          : 'Check your email and tap the link to confirm your account.'
      }
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      })
      if (error) throw error
      return null
    })
  }

  function handleMagicLink() {
    if (!email) {
      setNotice(null)
      setError('Enter your email first.')
      return
    }
    run(async () => {
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: redirectTo },
      })
      if (error) throw error
      return 'Check your email for a sign-in link.'
    })
  }

  return (
    <div className="mx-auto flex min-h-full max-w-md flex-col justify-center bg-white px-6 py-10 shadow-sm">
      <div className="flex items-center gap-3">
        <img src="/favicon.svg" alt="" className="h-10 w-10" />
        <span className="text-2xl font-semibold text-teal-800">PetTrack</span>
      </div>
      <h1 className="mt-8 text-2xl font-semibold">
        {isSignUp ? 'Create your account' : 'Sign in'}
      </h1>
      <p className="mt-1 text-slate-600">
        Keep track of pet care with everyone in your household.
      </p>
      {next.startsWith('/join/') && (
        <p className="mt-3 rounded-lg bg-teal-50 p-3 text-sm text-teal-900">
          You’ve been invited to a household. Sign in or create an account to
          join it.
        </p>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <label className="block text-sm font-medium text-slate-700">
          Email
          <input
            type="email"
            name="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
          />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Password
          <input
            type="password"
            name="password"
            autoComplete={isSignUp ? 'new-password' : 'current-password'}
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-describedby={isSignUp ? 'password-hint' : undefined}
            className={inputClass}
          />
        </label>
        {isSignUp && (
          <p id="password-hint" className="-mt-3 text-xs text-slate-500">
            At least 6 characters.
          </p>
        )}

        {error && (
          <p
            role="alert"
            className="rounded-lg bg-red-50 p-3 text-sm text-red-800"
          >
            {error}
          </p>
        )}
        {notice && (
          <p
            role="status"
            className="rounded-lg bg-teal-50 p-3 text-sm text-teal-900"
          >
            {notice}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="min-h-12 w-full rounded-lg bg-teal-700 px-4 font-semibold text-white disabled:opacity-60"
        >
          {isSignUp ? 'Create account' : 'Sign in'}
        </button>
      </form>

      {!isSignUp && (
        <button
          type="button"
          disabled={busy}
          onClick={handleMagicLink}
          className="mt-3 min-h-12 w-full rounded-lg border border-slate-300 px-4 font-medium text-slate-700 disabled:opacity-60"
        >
          Email me a sign-in link instead
        </button>
      )}

      <p className="mt-6 text-center text-sm text-slate-600">
        {isSignUp ? 'Already have an account?' : 'New to PetTrack?'}{' '}
        <button
          type="button"
          onClick={() => {
            setMode(isSignUp ? 'sign-in' : 'sign-up')
            setError(null)
            setNotice(null)
          }}
          className="font-semibold text-teal-700 underline"
        >
          {isSignUp ? 'Sign in' : 'Create an account'}
        </button>
      </p>
    </div>
  )
}
