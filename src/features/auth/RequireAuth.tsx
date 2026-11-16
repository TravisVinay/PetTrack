import { Navigate, Outlet } from 'react-router'
import LoadingScreen from '../../components/LoadingScreen.tsx'
import { useAuth } from './authContext.ts'

/** Renders the nested routes only for signed-in users. */
export default function RequireAuth() {
  const { loading, session } = useAuth()

  if (loading) return <LoadingScreen />
  if (!session) return <Navigate to="/sign-in" replace />
  return <Outlet />
}
