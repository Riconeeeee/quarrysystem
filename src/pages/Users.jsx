import { useEffect, useState } from 'react'
import { UserPlus } from 'lucide-react'
import { listUsers, createUser, updateUser } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { fmtDateTime } from '../lib/utils'
import { PageHeader, PageLoader, EmptyState, ErrorBanner, Field } from '../components/ui'
import { Modal } from '../components/Modal'

/** Admin-only user management: create accounts, change roles, reset passwords, enable/disable. */
export default function Users() {
  const { profile: me } = useAuth()
  const toast = useToast()
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [adding, setAdding] = useState(false)
  const [resetting, setResetting] = useState(null)

  const load = () => listUsers().then((d) => { setUsers(d); setError('') }).catch((e) => setError(e.message)).finally(() => setLoading(false))
  useEffect(() => { load() }, [])

  async function update(u, patch, msg) {
    try { await updateUser(u.id, patch); toast.success(msg || `${u.full_name} updated.`); load() } catch (e) { toast.error(e.message) }
  }

  return (
    <>
      <PageHeader title="Users" subtitle="Control who can sign in and what they can do.">
        <button className="btn btn-primary" onClick={() => setAdding(true)}><UserPlus size={16} />Add user</button>
      </PageHeader>
      <ErrorBanner message={error} onRetry={load} />
      <div className="card table-card">
        {loading ? <PageLoader /> : users.length === 0 ? <EmptyState title="No users" /> : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Created</th><th className="right">Access</th></tr></thead>
            <tbody>{users.map((u) => { const self = u.id === me.id; return (
              <tr key={u.id}><td><b>{u.full_name}</b>{self && <span className="muted"> (you)</span>}</td><td>{u.email}</td>
                <td><select className="input input-sm" value={u.role} disabled={self} onChange={(e) => update(u, { role: e.target.value })}>
                  <option value="admin">Admin</option><option value="staff">Staff / Recorder</option><option value="viewer">Viewer / Family</option></select></td>
                <td><span className={`badge badge-${u.is_active ? 'ok' : 'bad'}`}>{u.is_active ? 'Active' : 'Disabled'}</span></td>
                <td>{fmtDateTime(u.created_at)}</td>
                <td className="right actions"><button className="btn btn-sm" onClick={() => setResetting(u)}>Reset password</button>{' '}
                  <button className="btn btn-sm" disabled={self} onClick={() => update(u, { is_active: !u.is_active })}>{u.is_active ? 'Disable' : 'Enable'}</button></td></tr>) })}</tbody></table></div>)}
      </div>
      {adding && <AddUser onClose={() => setAdding(false)} onDone={() => { setAdding(false); load() }} />}
      {resetting && <ResetPassword user={resetting} onClose={() => setResetting(null)} onDone={() => { setResetting(null); toast.success('Password changed.') }} />}
    </>
  )
}

function AddUser({ onClose, onDone }) {
  const toast = useToast()
  const [f, setF] = useState({ full_name: '', email: '', password: '', role: 'viewer' })
  const [error, setError] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  async function submit(e) {
    e.preventDefault(); setError('')
    if (f.password.length < 6) return setError('Password must be at least 6 characters.')
    try { await createUser(f); toast.success(`${f.full_name} can now sign in.`); onDone() } catch (err) { setError(err.message) }
  }
  return (
    <Modal title="Add user" onClose={onClose} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" form="add-user">Create user</button></>}>
      <form id="add-user" className="stack" onSubmit={submit}>
        {error && <div className="alert alert-error">{error}</div>}
        <Field label="Full name" required><input className="input" required value={f.full_name} onChange={set('full_name')} /></Field>
        <Field label="Email" required><input className="input" type="email" required value={f.email} onChange={set('email')} /></Field>
        <Field label="Password" required><input className="input" required minLength={6} value={f.password} onChange={set('password')} /></Field>
        <Field label="Role"><select className="input" value={f.role} onChange={set('role')}>
          <option value="viewer">Viewer / Family member</option><option value="staff">Staff / Recorder</option><option value="admin">Admin</option></select></Field>
      </form>
    </Modal>
  )
}

function ResetPassword({ user, onClose, onDone }) {
  const [pw, setPw] = useState('')
  const [error, setError] = useState('')
  async function submit(e) {
    e.preventDefault()
    if (pw.length < 6) return setError('Password must be at least 6 characters.')
    try { await updateUser(user.id, { password: pw }); onDone() } catch (err) { setError(err.message) }
  }
  return (
    <Modal title={`Reset password – ${user.full_name}`} onClose={onClose} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" form="reset-pw">Save password</button></>}>
      <form id="reset-pw" className="stack" onSubmit={submit}>
        {error && <div className="alert alert-error">{error}</div>}
        <Field label="New password" required><input className="input" required value={pw} onChange={(e) => setPw(e.target.value)} autoFocus /></Field>
      </form>
    </Modal>
  )
}
