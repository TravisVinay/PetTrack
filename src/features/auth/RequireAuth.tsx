import { Navigate, Outlet, useLocation } from 'react-router'
import LoadingScreen from '../../components/LoadingScreen.tsx'
import { useAuth } from './authContext.ts'

/**
 * Renders the nested routes only for signed-in users. Others go to sign-in,
 * which brings them back here afterwards (e.g. to an invite link).
 */
export default function RequireAuth() {
  const { loading, session } = useAuth()
  const location = useLocation()

  if (loading) return <LoadingScreen />
  if (!session) {
    const next = location.pathname + location.search
    return (
      <Navigate
        to="/sign-in"
        replace
        state={next === '/' ? undefined : { next }}
      />
    )
  }
  return <Outlet />
}
