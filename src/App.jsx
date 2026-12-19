import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth, homePath } from './context/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'
import Layout from './components/Layout'
import { PageLoader } from './components/ui'
import Login from './pages/auth/Login'
import AdminDashboard from './pages/admin/AdminDashboard'
import AdminRecords from './pages/admin/AdminRecords'
import AdminReports from './pages/admin/AdminReports'
import Users from './pages/admin/Users'
import ActivityLog from './pages/admin/ActivityLog'
import Settings from './pages/admin/Settings'
import StaffDashboard from './pages/staff/StaffDashboard'
import StaffRecords from './pages/staff/StaffRecords'
import StaffReports from './pages/staff/StaffReports'
import ViewerDashboard from './pages/viewer/ViewerDashboard'
import ViewerRecords from './pages/viewer/ViewerRecords'
import ViewerReports from './pages/viewer/ViewerReports'
import MyAccount from './pages/staff/MyAccount'

/** "/" sends each signed-in user to their own role's dashboard. */
function RoleRedirect() {
  const { profile, loading } = useAuth()
  if (loading) return <PageLoader />
  return <Navigate to={profile ? homePath(profile.role) : '/login'} replace />
}

export default function App() {
  const { role } = useAuth()
  const RecordsPage = role === 'admin' ? AdminRecords : role === 'staff' ? StaffRecords : ViewerRecords
  const ReportsPage = role === 'admin' ? AdminReports : role === 'staff' ? StaffReports : ViewerReports

  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/" element={<RoleRedirect />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          {/* Role-specific wrappers share implementation in src/views. */}
          <Route element={<ProtectedRoute roles={['admin']} />}><Route path="/admin" element={<AdminDashboard />} /></Route>
          <Route element={<ProtectedRoute roles={['staff']} />}><Route path="/staff" element={<StaffDashboard />} /></Route>
          <Route element={<ProtectedRoute roles={['viewer']} />}><Route path="/viewer" element={<ViewerDashboard />} /></Route>
          <Route element={<ProtectedRoute roles={['admin', 'staff']} />}>
            <Route path="/records" element={<RecordsPage />} />
            <Route path="/reports" element={<ReportsPage />} />
          </Route>
          <Route element={<ProtectedRoute roles={['staff']} />}>
            <Route path="/account" element={<MyAccount />} />
          </Route>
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
