// Data access layer (browser storage version). Same function names as the Supabase version,
// so pages/components did not need to change. Role rules are enforced here too.
import * as db from '../lib/localdb'
import { ymd } from '../lib/utils'

const wait = () => Promise.resolve()   // keeps the async interface identical to a real backend

function need(roles) {
  const u = db.currentUser()
  if (!u || !roles.includes(u.role)) throw new Error('You do not have permission to do that.')
  return u
}

/** Attach material / destination / customer names (like a SQL join). */
function joinAll(rows) {
  const by = (t) => Object.fromEntries(db.getTable(t).map((x) => [x.id, x]))
  const m = by('materials'), d = by('destinations'), c = by('customers')
  return rows.map((r) => ({
    ...r,
    material: m[r.material_id] ? { name: m[r.material_id].name } : null,
    destination: d[r.destination_id] ? { name: d[r.destination_id].name } : null,
    customer: c[r.customer_id] ? { name: c[r.customer_id].name } : null,
  }))
}

export async function fetchRecords({ from, to } = {}) {
  need(['admin', 'staff', 'viewer'])
  const rows = db.getTable('records').filter((r) => (!from || r.record_date >= from) && (!to || r.record_date <= to))
    .sort((a, b) => (b.record_date + b.record_time + b.created_at).localeCompare(a.record_date + a.record_time + a.created_at))
  return joinAll(rows)
}

export async function fetchLookups() {
  const by = (t) => [...db.getTable(t)].sort((a, b) => a.name.localeCompare(b.name))
  return { materials: by('materials'), destinations: by('destinations'), customers: by('customers') }
}

export async function resolveLookup(table, name, list, extra = {}) {
  const clean = (name || '').trim()
  if (!clean) return null
  const hit = list.find((x) => x.name.toLowerCase() === clean.toLowerCase())
  if (hit) return hit.id
  need(['admin', 'staff'])
  const row = { id: db.uid(), name: clean, created_at: new Date().toISOString(), ...extra }
  db.setTable(table, [...db.getTable(table), row])
  return row.id
}

export async function insertRecord(payload) {
  const u = need(['admin', 'staff'])
  const now = new Date().toISOString()
  const row = { ...payload, id: db.uid(), transaction_id: db.nextTxnId(ymd(new Date())),   // unique ID generated automatically
    recorded_by: u.id, recorded_by_name: u.full_name, created_at: now, updated_at: now }
  db.setTable('records', [...db.getTable('records'), row])
  return joinAll([row])[0]
}

export async function updateRecord(id, payload) {
  const u = need(['admin', 'staff'])
  const rows = db.getTable('records')
  const old = rows.find((r) => r.id === id)
  if (!old) throw new Error('Record not found.')
  const allowed = u.role === 'admin' || (old.recorded_by === u.id && Date.now() - new Date(old.created_at) < 24 * 3600 * 1000)
  if (!allowed) throw new Error('You can only edit your own records within 24 hours.')
  const row = { ...old, ...payload, updated_at: new Date().toISOString() }
  db.setTable('records', rows.map((r) => (r.id === id ? row : r)))
  return joinAll([row])[0]
}

export async function deleteRecord(id) {
  need(['admin'])
  db.setTable('records', db.getTable('records').filter((r) => r.id !== id))
}

export async function logActivity(profile, action, { record_id = null, transaction_id = null, details = null } = {}) {
  if (!profile) return
  const entry = { id: db.uid(), user_id: profile.id, user_name: profile.full_name, action, record_id, transaction_id, details, created_at: new Date().toISOString() }
  db.setTable('logs', [entry, ...db.getTable('logs')].slice(0, 5000))   // newest first, capped to protect storage
}
export const RECORD_ACTIONS = ['RECORD_CREATED', 'RECORD_UPDATED', 'RECORD_DELETED']
export async function fetchLogs({ limit = 500, recordOnly = false } = {}) {
  const u = need(['admin', 'staff', 'viewer'])
  let logs = db.getTable('logs')
  if (recordOnly || u.role !== 'admin') logs = logs.filter((l) => RECORD_ACTIONS.includes(l.action))  // only admins see logins/reports
  return logs.slice(0, limit)
}

// ---------- users (admin only) ----------
export async function listUsers() { need(['admin']); return db.getUsers().map(db.stripPw) }

export async function createUser({ full_name, email, password, role }) {
  need(['admin'])
  const users = db.getUsers()
  if (users.some((u) => u.email.toLowerCase() === email.trim().toLowerCase())) throw new Error('That email is already registered.')
  const now = new Date().toISOString()
  db.setTable('users', [...users, { id: db.uid(), full_name: full_name.trim(), email: email.trim(), role, is_active: true, created_at: now, updated_at: now, pw: db.hashPassword(password) }])
}

/** patch can contain role, is_active, full_name and/or password. The last active admin cannot be removed. */
export async function updateUser(id, patch) {
  const me = need(['admin'])
  const users = db.getUsers()
  const next = users.map((u) => {
    if (u.id !== id) return u
    const { password, ...rest } = patch
    return { ...u, ...rest, ...(password ? { pw: db.hashPassword(password) } : {}), updated_at: new Date().toISOString() }
  })
  if (id === me.id && (patch.role && patch.role !== 'admin' || patch.is_active === false)) throw new Error('You cannot remove your own admin access.')
  if (!next.some((u) => u.role === 'admin' && u.is_active)) throw new Error('At least one active admin is required.')
  db.setTable('users', next)
}
