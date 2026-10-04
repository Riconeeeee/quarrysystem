import { Navigate, Outlet } from 'react-router-dom'
import { useAuth, homePath } from '../context/AuthContext'
import { PageLoader } from './ui'

/** Blocks unauthenticated users and users whose role is not in `roles`. */
export default function ProtectedRoute({ roles }) {
  const { session, profile, loading } = useAuth()
  if (loading) return <PageLoader text="Checking your session…" />
  if (!session || !profile) return <Navigate to="/login" replace />
  if (roles && !roles.includes(profile.role)) return <Navigate to={homePath(profile.role)} replace />
  return <Outlet />
}
