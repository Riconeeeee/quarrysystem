import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import { signInWithPassword, fetchProfile, signOut as apiSignOut, logActivity } from '../services/api'
import { useToast } from './ToastContext'

const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

/** Where each role lands after login. */
export const homePath = (role) => `/${role}`

export function AuthProvider({ children }) {
  const toast = useToast()
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  // Keep the profile in sync with the Supabase session (sign-in, sign-out, other tabs, expiry).
  useEffect(() => {
    let alive = true
    if (!isSupabaseConfigured) {
      setLoading(false)
      return () => { alive = false }
    }
    const load = async (session) => {
      if (!session) { if (alive) setProfile(null); return }
      try {
        const p = await fetchProfile(session.user.id)
        if (alive) setProfile((prev) => (JSON.stringify(prev) === JSON.stringify(p) ? prev : p))
      } catch { if (alive) setProfile(null) }
    }
    supabase.auth.getSession()
      .then(({ data, error }) => {
        if (error) throw error
        return load(data.session)
      })
      .catch(() => { if (alive) setProfile(null) })
      .finally(() => alive && setLoading(false))
    // Defer the work: calling Supabase inside this callback directly can deadlock.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => { setTimeout(() => load(session), 0) })
    // Pick up role changes / disabled accounts when the tab regains focus.
    const onFocus = () => {
      supabase.auth.getSession()
        .then(({ data, error }) => {
          if (error) throw error
          return load(data.session)
        })
        .catch(() => { if (alive) setProfile(null) })
    }
    window.addEventListener('focus', onFocus)
    return () => { alive = false; subscription.unsubscribe(); window.removeEventListener('focus', onFocus) }
  }, [])

  const signIn = useCallback(async (email, password) => {
    const user = await signInWithPassword(email, password)
    const p = await fetchProfile(user.id)
    try { await logActivity(p, 'LOGIN', { details: `${p.full_name} logged in.` }) }
    catch (e) { toast.error(`Signed in, but the activity log failed: ${e.message}`) }
    setProfile(p)
    return p
  }, [toast])
  const signOut = useCallback(async () => { await apiSignOut(); setProfile(null) }, [])

  const role = profile?.role
  const value = {
    session: profile ? { user: { id: profile.id } } : null,
    profile, role, loading, signIn, signOut,
    isAdmin: role === 'admin',
    canWrite: role === 'admin' || role === 'staff',
    canAddRecord: role === 'staff',
    /** Admin: any record. Staff: only own records within 24 hours (also enforced in the database). */
    canEditRecord: (r) => role === 'admin' ||
      (role === 'staff' && r.recorded_by === profile?.id && Date.now() - new Date(r.created_at).getTime() < 24 * 3600 * 1000),
  }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}