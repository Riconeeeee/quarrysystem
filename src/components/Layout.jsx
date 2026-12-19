import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { LayoutDashboard, Truck, FileText, History, Users, LogOut, Menu, Mountain, Settings, CircleUserRound } from 'lucide-react'
import { useAuth, homePath } from '../context/AuthContext'
import { useBusinessName } from '../lib/useBusinessName'
import { useToast } from '../context/ToastContext'

/** App shell: sidebar navigation (drawer on mobile) + top bar + page content. */
export default function Layout() {
  const { profile, role, signOut } = useAuth()
  const toast = useToast()
  const businessName = useBusinessName()
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()

  const links = [
    { to: homePath(role), label: 'Dashboard', icon: LayoutDashboard },
    ...(role === 'admin' || role === 'staff' ? [
      { to: '/records', label: 'Truck Records', icon: Truck },
      { to: '/reports', label: 'Reports', icon: FileText },
    ] : []),
    ...(role === 'staff' ? [{ to: '/account', label: 'My Account', icon: CircleUserRound }] : []),
    ...(role === 'admin' ? [
      { to: '/users', label: 'Users', icon: Users },
      { to: '/activity', label: 'Activity Log', icon: History },
      { to: '/settings', label: 'Backup & Settings', icon: Settings },
    ] : []),
  ]

  return (
    <div className="app">
      <aside className={`sidebar no-print ${open ? 'open' : ''}`}>
        <div className="brand"><Mountain size={26} /><div><b>{businessName}</b><small>Truck Monitoring</small></div></div>
        <nav>
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end onClick={() => setOpen(false)} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <Icon size={18} />{label}
            </NavLink>
          ))}
        </nav>
        <div className="side-user">
          <div className="avatar">{(profile?.full_name || '?')[0].toUpperCase()}</div>
          <div className="side-user-text"><b>{profile?.full_name}</b><small>{role}</small></div>
          <button className="icon-btn light" title="Sign out" aria-label="Sign out" onClick={async () => {
            try { await signOut(); navigate('/login') } catch (e) { toast.error(e.message) }
          }}><LogOut size={18} /></button>
        </div>
      </aside>
      {open && <div className="scrim no-print" onClick={() => setOpen(false)} />}
      <div className="main">
        <header className="topbar no-print">
          <button className="icon-btn menu-btn" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={22} /></button>
          <span className="topbar-title">{businessName}</span>
        </header>
        <main className="content"><Outlet /></main>
      </div>
    </div>
  )
}