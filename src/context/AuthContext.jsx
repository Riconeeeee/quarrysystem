import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { authenticate, endSession, currentUser, subscribe } from '../lib/localdb'
import { logActivity } from '../services/api'

const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

/** Where each role lands after login. */
export const homePath = (role) => `/${role}`

export function AuthProvider({ children }) {
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  // Keep the profile in sync (role changes, disabled accounts, sign-out in another tab).
  const refresh = useCallback(() => {
    const p = currentUser()
    setProfile((prev) => (JSON.stringify(prev) === JSON.stringify(p) ? prev : p))
  }, [])
  useEffect(() => { refresh(); setLoading(false); return subscribe(refresh) }, [refresh])

  const signIn = useCallback(async (email, password) => {
    const p = authenticate(email, password)
    await logActivity(p, 'LOGIN', { details: `${p.full_name} logged in.` })
    setProfile(p)
    return p
  }, [])
  const signOut = useCallback(async () => { endSession(); setProfile(null) }, [])

  const role = profile?.role
  const value = {
    session: profile ? { user: { id: profile.id } } : null,
    profile, role, loading, signIn, signOut,
    isAdmin: role === 'admin',
    canWrite: role === 'admin' || role === 'staff',
    /** Admin: any record. Staff: only own records within 24 hours. */
    canEditRecord: (r) => role === 'admin' ||
      (role === 'staff' && r.recorded_by === profile?.id && Date.now() - new Date(r.created_at).getTime() < 24 * 3600 * 1000),
  }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
