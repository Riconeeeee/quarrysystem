import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { Mountain } from 'lucide-react'
import { useAuth, homePath } from '../context/AuthContext'
import { getBusinessName } from '../lib/localdb'
import { Field, Spinner } from '../components/ui'

const DEMO = [['Admin', 'admin@quarry.test', 'Admin#12345'], ['Staff', 'staff@quarry.test', 'Staff#12345'], ['Viewer', 'viewer@quarry.test', 'Viewer#12345']]

export default function Login() {
  const { signIn, profile, loading } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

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
        <h1>{getBusinessName()}</h1>
        <p>Every truck loaded and delivered, recorded once and visible to everyone who needs it.</p>
      </div>
      <form className="login-card" onSubmit={submit}>
        <h2>Sign in</h2>
        {error && <div className="alert alert-error">{error}</div>}
        <Field label="Email"><input className="input" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Field label="Password"><input className="input" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        <button className="btn btn-primary btn-block" disabled={busy}>{busy && <Spinner size={16} />}Sign in</button>
        <div className="card demo">
          <b>Starter accounts</b>
          {DEMO.map(([r, e, p]) => <button type="button" key={r} onClick={() => { setEmail(e); setPassword(p) }}><span>{r}</span><code>{e}</code></button>)}
          <small className="muted">Click one to fill the form. Change these passwords in Users after your first login.</small>
        </div>
      </form>
    </div>
  )
}
