import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import LoadingScreen from '../../components/LoadingScreen.tsx'
import { errorMessage } from '../../lib/errorMessage.ts'
import { useLoad } from '../../lib/useLoad.ts'
import { useAuth } from '../auth/authContext.ts'
import { DISPLAY_NAME_MAX, validateHouseholdForm } from './householdForm.ts'
import { describeExpiry, inviteProblem } from './invites.ts'
import { getInvitePreview, joinHousehold } from './invitesApi.ts'
import { inputClass } from '../../components/formStyles.ts'
import { useFocusInvalid } from '../../lib/useFocusInvalid.ts'

/** /join/:code — shows which household an invite is for and joins it. */
export default function JoinHouseholdPage() {
  const { code = '' } = useParams()
  const navigate = useNavigate()
  const { user, signOut } = useAuth()
  const preview = useLoad(`invite:${code}`, () => getInvitePreview(code))
  const [displayName, setDisplayName] = useState('')
  const [nameError, setNameError] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [formRef, focusInvalid] = useFocusInvalid()

  if (preview.status === 'loading') return <LoadingScreen />

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    // Reuse the household form's name rules (the household name isn't asked).
    const found = validateHouseholdForm({ householdName: 'x', displayName })
    setNameError(found.displayName ?? null)
    setSubmitError(null)
    if (found.displayName) {
      focusInvalid()
      return
    }

    setBusy(true)
    try {
      await joinHousehold(code, displayName)
      navigate('/', { replace: true })
    } catch (e) {
      setSubmitError(errorMessage(e, 'Could not join the household.'))
      setBusy(false)
    }
  }

  let body
  if (preview.status === 'error') {
    body = (
      <>
        <h1 className="text-2xl font-semibold">Couldn’t open this invite</h1>
        <p role="alert" className="mt-2 text-slate-600">
          {preview.error}
        </p>
        <button
          type="button"
          onClick={preview.reload}
          className="mt-6 min-h-12 w-full rounded-lg bg-teal-700 px-4 font-semibold text-white"
        >
          Try again
        </button>
      </>
    )
  } else if (preview.data?.status === 'already_member') {
    body = (
      <>
        <h1 className="text-2xl font-semibold">You’re already in</h1>
        <p className="mt-2 text-slate-600">
          You’re a member of{' '}
          <span className="font-medium">{preview.data.householdName}</span>.
        </p>
        <Link
          to="/"
          replace
          className="mt-6 flex min-h-12 w-full items-center justify-center rounded-lg bg-teal-700 px-4 font-semibold text-white"
        >
          Go to PetTrack
        </Link>
      </>
    )
  } else {
    const problem = inviteProblem(preview.data?.status ?? null)
    if (problem || !preview.data) {
      body = (
        <>
          <h1 className="text-2xl font-semibold">Can’t use this invite</h1>
          <p role="alert" className="mt-2 text-slate-600">
            {problem}
          </p>
          <Link
            to="/"
            replace
            className="mt-6 flex min-h-12 w-full items-center justify-center rounded-lg border border-slate-300 px-4 font-medium text-slate-700"
          >
            Go to PetTrack
          </Link>
        </>
      )
    } else {
      const { householdName, invitedBy, expiresAt } = preview.data
      body = (
        <>
          <h1 className="text-2xl font-semibold break-words">
            Join {householdName}
          </h1>
          <p className="mt-1 text-slate-600">
            {invitedBy ? `${invitedBy} invited you` : 'You’ve been invited'} to
            share pet care with this household. You’ll see the same pets and
            care logs.
          </p>
          <p className="mt-1 text-sm text-slate-500">
            {describeExpiry(expiresAt, new Date())}.
          </p>

          <form
            ref={formRef}
            onSubmit={handleSubmit}
            noValidate
            className="mt-6 space-y-4"
          >
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Your name
                <input
                  type="text"
                  name="displayName"
                  autoComplete="given-name"
                  placeholder="What the others call you"
                  maxLength={DISPLAY_NAME_MAX}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  aria-invalid={nameError ? true : undefined}
                  aria-describedby={
                    nameError ? 'display-name-error' : undefined
                  }
                  className={inputClass}
                />
              </label>
              {nameError && (
                <p
                  id="display-name-error"
                  className="mt-1 text-sm text-red-700 dark:text-red-400"
                >
                  {nameError}
                </p>
              )}
            </div>

            {submitError && (
              <p
                role="alert"
                className="rounded-lg bg-red-50 p-3 text-sm text-red-800"
              >
                {submitError}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="min-h-12 w-full rounded-lg bg-teal-700 px-4 font-semibold text-white disabled:opacity-60"
            >
              Join household
            </button>
          </form>
        </>
      )
    }
  }

  return (
    <div className="mx-auto flex min-h-full max-w-md flex-col justify-center bg-surface px-6 py-10 shadow-sm">
      {body}
      <p className="mt-6 text-center text-sm text-slate-600">
        Signed in as <span className="break-all">{user?.email}</span>.{' '}
        <button
          type="button"
          onClick={() => void signOut()}
          className="font-semibold text-teal-700 dark:text-teal-300 underline"
        >
          Sign out
        </button>
      </p>
    </div>
  )
}
