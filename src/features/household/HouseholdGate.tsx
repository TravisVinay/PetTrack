import { errorMessage } from '../../lib/errorMessage.ts'
import { readCache, removeCache, writeCache } from '../../lib/localCache.ts'
import { useEffect, useState } from 'react'
import { Outlet, useNavigate } from 'react-router'
import LoadingScreen from '../../components/LoadingScreen.tsx'
import { useAuth } from '../auth/authContext.ts'
import CreateHouseholdPage from './CreateHouseholdPage.tsx'
import { fetchCurrentHousehold, type CurrentHousehold } from './householdApi.ts'
import { HouseholdContext } from './householdContext.ts'

type Loaded = {
  /** Which request this result answers, so stale results read as "loading". */
  key: string
  current: CurrentHousehold | null
  error: string | null
}

/**
 * Loads the signed-in user's household and provides it to the pages below.
 * Users without a household see the "Create your household" screen instead.
 */
export default function HouseholdGate() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const userId = user?.id
  const [attempt, setAttempt] = useState(0)
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const key = `${userId}:${attempt}`

  useEffect(() => {
    if (!userId) return
    let active = true
    const cacheKey = `household:${userId}`
    fetchCurrentHousehold(userId).then(
      (current) => {
        if (current) writeCache(cacheKey, current)
        else removeCache(cacheKey)
        if (active) setLoaded({ key, current, error: null })
      },
      (e: unknown) => {
        if (!active) return
        // With a bad connection, carry on with the household as last loaded
        // here, so the app (and its emergency screen) still opens.
        const cached = readCache<CurrentHousehold>(cacheKey)
        if (cached) {
          setLoaded({ key, current: cached, error: null })
          return
        }
        const error = errorMessage(e, 'Could not load your household.')
        setLoaded({ key, current: null, error })
      },
    )
    return () => {
      active = false
    }
  }, [userId, key])

  if (!loaded || loaded.key !== key) return <LoadingScreen />

  if (loaded.error) {
    return (
      <div className="mx-auto flex h-full max-w-md flex-col justify-center bg-surface px-6">
        <h1 className="text-xl font-semibold">Couldn't load your household</h1>
        <p role="alert" className="mt-2 text-sm text-slate-600">
          {loaded.error}
        </p>
        <button
          type="button"
          onClick={() => setAttempt((n) => n + 1)}
          className="mt-4 min-h-12 rounded-lg bg-teal-700 px-4 font-semibold text-white"
        >
          Try again
        </button>
      </div>
    )
  }

  if (!loaded.current) {
    return (
      <CreateHouseholdPage
        onCreated={(current) => {
          setLoaded({ key, current, error: null })
          navigate('/', { replace: true })
        }}
      />
    )
  }

  return (
    <HouseholdContext.Provider value={loaded.current}>
      <Outlet />
    </HouseholdContext.Provider>
  )
}
