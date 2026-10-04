import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth, homePath } from './context/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'
import Layout from './components/Layout'
import { PageLoader } from './components/ui'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Records from './pages/Records'
import Reports from './pages/Reports'
import ActivityLog from './pages/ActivityLog'
import Users from './pages/Users'
import Settings from './pages/Settings'

/** "/" sends each signed-in user to their own role's dashboard. */
function RoleRedirect() {
  const { profile, loading } = useAuth()
  if (loading) return <PageLoader />
  return <Navigate to={profile ? homePath(profile.role) : '/login'} replace />
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/" element={<RoleRedirect />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          {/* Role-specific dashboards (same component, role-guarded URLs) */}
          <Route element={<ProtectedRoute roles={['admin']} />}><Route path="/admin" element={<Dashboard />} /></Route>
          <Route element={<ProtectedRoute roles={['staff']} />}><Route path="/staff" element={<Dashboard />} /></Route>
          <Route element={<ProtectedRoute roles={['viewer']} />}><Route path="/viewer" element={<Dashboard />} /></Route>
          <Route path="/records" element={<Records />} />
          <Route path="/reports" element={<Reports />} />
          <Route element={<ProtectedRoute roles={['admin']} />}>
            <Route path="/activity" element={<ActivityLog />} />
            <Route path="/users" element={<Users />} />
            <Route path="/settings" element={<Settings />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<RoleRedirect />} />
    </Routes>
  )
}
