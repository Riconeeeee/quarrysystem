import { useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { supabase } from '../../lib/supabase'
import { Field, PageHeader, Spinner } from '../../components/ui'

export default function MyAccount() {
  const { profile } = useAuth()
  const toast = useToast()
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function changePassword(e) {
    e.preventDefault()
    setError('')
    if (password.length < 6) return setError('Password must be at least 6 characters.')
    if (password !== confirmPassword) return setError('Passwords do not match.')
    setBusy(true)
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password })
      if (updateError) throw updateError
      setPassword('')
      setConfirmPassword('')
      toast.success('Password changed.')
    } catch (err) {
      setError(err.message || 'Could not change your password.')
    } finally { setBusy(false) }
  }

  return (
    <>
      <PageHeader title="My Account" subtitle="View your account details and change your password." />
      <div className="settings-grid">
        <div className="card stack">
          <h3>Account details</h3>
          <Field label="Name"><input className="input" value={profile?.full_name || ''} disabled /></Field>
          <Field label="Email"><input className="input" value={profile?.email || ''} disabled /></Field>
          <Field label="Role"><input className="input" value={profile?.role || ''} disabled /></Field>
        </div>
        <form className="card stack" onSubmit={changePassword}>
          <h3>Change password</h3>
          {error && <div className="alert alert-error">{error}</div>}
          <Field label="New password" required><input className="input" type="password" minLength={6} autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
          <Field label="Confirm new password" required><input className="input" type="password" minLength={6} autoComplete="new-password" required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} /></Field>
          <button className="btn btn-dark" disabled={busy}>{busy && <Spinner size={16} />}Change password</button>
        </form>
      </div>
    </>
  )
}