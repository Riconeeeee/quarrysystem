import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { Mountain, Eye, EyeOff } from 'lucide-react'
import { useAuth, homePath } from '../../context/AuthContext'
import { useBusinessName } from '../../lib/useBusinessName'
import { isSupabaseConfigured, supabaseConfigError } from '../../lib/supabase'
import { Field, Spinner } from '../../components/ui'

export default function Login() {
  const { signIn, profile, loading } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(isSupabaseConfigured ? '' : supabaseConfigError)
  const businessName = useBusinessName()

  // Already signed in -> go straight to the role's dashboard.
  if (!loading && profile) return <Navigate to={homePath(profile.role)} replace />

  async function submit(e) {
    e.preventDefault(); setError(''); setBusy(true)
    try { await signIn(email, password) } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  return (
    <div className="login-page">
      <div className="login-side">
        <Mountain size={44} />
        <h1>{businessName}</h1>
        <p>Every truck loaded and delivered, recorded once and visible to everyone who needs it.</p>
      </div>
      <form className="login-card" onSubmit={submit}>
        <h2>Sign in</h2>
        {error && <div className="alert alert-error">{error}</div>}
        <Field label="Email"><input className="input" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Field label="Password"><div className="password-input-wrap">
          <input className="input" type={showPassword ? 'text' : 'password'} required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <button type="button" className="icon-btn password-toggle" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)}>
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div></Field>
        <button className="btn btn-primary btn-block" disabled={busy || !isSupabaseConfigured}>{busy && <Spinner size={16} />}Sign in</button>
      </form>
    </div>
  )
}