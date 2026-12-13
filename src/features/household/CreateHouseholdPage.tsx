import { errorMessage } from '../../lib/errorMessage.ts'
import { useState, type FormEvent } from 'react'
import { useAuth } from '../auth/authContext.ts'
import { createHousehold, type CurrentHousehold } from './householdApi.ts'
import {
  DISPLAY_NAME_MAX,
  HOUSEHOLD_NAME_MAX,
  validateHouseholdForm,
  type HouseholdFormErrors,
} from './householdForm.ts'
import { inputClass } from '../../components/formStyles.ts'
import { useFocusInvalid } from '../../lib/useFocusInvalid.ts'

type Props = {
  onCreated: (current: CurrentHousehold) => void
}

export default function CreateHouseholdPage({ onCreated }: Props) {
  const { user, signOut } = useAuth()
  const [householdName, setHouseholdName] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [errors, setErrors] = useState<HouseholdFormErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const [formRef, focusInvalid] = useFocusInvalid()

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const found = validateHouseholdForm({ householdName, displayName })
    setErrors(found)
    setSubmitError(null)
    if (Object.keys(found).length > 0) {
      focusInvalid()
      return
    }

    setBusy(true)
    try {
      onCreated(await createHousehold(householdName, displayName))
    } catch (e) {
      setSubmitError(errorMessage(e, 'Could not create the household.'))
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-full max-w-md flex-col justify-center bg-surface px-6 py-10 shadow-sm">
      <h1 className="text-2xl font-semibold">Create your household</h1>
      <p className="mt-1 text-slate-600">
        A household is everyone who looks after the same pets. You can invite
        the others later.
      </p>
      <p className="mt-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
        Joining someone else’s household? Open the invite link they sent you
        instead.
      </p>

      <form
        ref={formRef}
        onSubmit={handleSubmit}
        noValidate
        className="mt-6 space-y-4"
      >
        <div>
          <label className="block text-sm font-medium text-slate-700">
            Household name
            <input
              type="text"
              name="householdName"
              placeholder="e.g. The Rivera family"
              maxLength={HOUSEHOLD_NAME_MAX}
              value={householdName}
              onChange={(e) => setHouseholdName(e.target.value)}
              aria-invalid={errors.householdName ? true : undefined}
              aria-describedby={
                errors.householdName ? 'household-name-error' : undefined
              }
              className={inputClass}
            />
          </label>
          {errors.householdName && (
            <p
              id="household-name-error"
              className="mt-1 text-sm text-red-700 dark:text-red-400"
            >
              {errors.householdName}
            </p>
          )}
        </div>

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
              aria-invalid={errors.displayName ? true : undefined}
              aria-describedby={
                errors.displayName ? 'display-name-error' : undefined
              }
              className={inputClass}
            />
          </label>
          {errors.displayName && (
            <p
              id="display-name-error"
              className="mt-1 text-sm text-red-700 dark:text-red-400"
            >
              {errors.displayName}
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
          Create household
        </button>
      </form>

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
