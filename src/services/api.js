import { supabase, supabaseConfigError } from '../lib/supabase'

const unwrap = ({ data, error }) => { if (error) throw new Error(error.message); return data }

// ---------- Auth ----------
export async function signInWithPassword(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
  if (error) throw new Error(error.message === 'Invalid login credentials' ? 'Incorrect email or password.' : error.message)
  return data.user
}
export async function signOut() {
  if (!supabase) throw new Error(supabaseConfigError)
  const { error } = await supabase.auth.signOut()
  if (error) throw new Error(error.message)
}

export async function fetchProfile(userId) {
  const p = unwrap(await supabase.from('profiles').select('*').eq('id', userId).single())
  if (!p.is_active) { await supabase.auth.signOut(); throw new Error('Your account is disabled. Please contact the administrator.') }
  return p
}

// ---------- Settings ----------
export async function fetchBusinessName() {
  if (!supabase) return 'Tapulgo Quarry'
  const { data, error } = await supabase.from('settings').select('business_name').eq('id', 1).maybeSingle()
  if (error) throw new Error(error.message)
  return !data?.business_name || data.business_name === 'Your Quarry Name' ? 'Tapulgo Quarry' : data.business_name
}
export async function saveBusinessName(name) {
  unwrap(await supabase.from('settings').update({ business_name: name }).eq('id', 1))
}

// ---------- Lookups ----------
export async function fetchLookups() {
  const [materials, destinations, customers] = await Promise.all(
    ['materials', 'destinations', 'customers'].map((t) => supabase.from(t).select('*').order('name').then(unwrap)))
  return { materials, destinations, customers }
}

/** Find a material / destination / customer by name (case-insensitive) or create it. Empty name -> null. */
export async function resolveLookup(table, name, existing = [], extra = {}) {
  const clean = (name || '').trim()
  if (!clean) return null
  const hit = existing.find((x) => x.name.toLowerCase() === clean.toLowerCase())
  if (hit) return hit.id
  const { data, error } = await supabase.from(table).insert({ name: clean, ...extra }).select('id').single()
  if (!error) return data.id
  // Someone else may have just added the same name.
  const { data: again } = await supabase.from(table).select('id').ilike('name', clean).maybeSingle()
  if (again) return again.id
  throw new Error(error.message)
}

// ---------- Records ----------
const RECORD_SELECT = '*, material:materials(name), destination:destinations(name), customer:customers(name)'

export async function fetchRecords({ from, to } = {}) {
  let q = supabase.from('records').select(RECORD_SELECT)
    .order('record_date', { ascending: false }).order('record_time', { ascending: false })
  if (from) q = q.gte('record_date', from)
  if (to) q = q.lte('record_date', to)
  return unwrap(await q.limit(5000))
}
export async function fetchAllDeliveriesCount() {
  const { count, error } = await supabase.from('records').select('id', { count: 'exact', head: true })
    .eq('transaction_type', 'Delivery').neq('status', 'Cancelled')
  if (error) throw new Error(error.message)
  return count ?? 0
}
// transaction_id, recorded_by and recorded_by_name are filled in by a database trigger.
export async function insertRecord(payload) {
  return unwrap(await supabase.from('records').insert(payload).select(RECORD_SELECT).single())
}
export async function updateRecord(id, payload) {
  return unwrap(await supabase.from('records').update(payload).eq('id', id).select(RECORD_SELECT).single())
}
export async function deleteRecord(id) {
  unwrap(await supabase.from('records').delete().eq('id', id))
}

// ---------- Activity log ----------
export async function logActivity(profile, action, { record_id = null, transaction_id = null, details = '' } = {}) {
  unwrap(await supabase.from('activity_logs').insert({ user_id: profile.id, user_name: profile.full_name, action, record_id, transaction_id, details }))
}
export async function fetchLogs({ limit = 100, recordOnly = false } = {}) {
  let q = supabase.from('activity_logs').select('*').order('created_at', { ascending: false }).limit(limit)
  if (recordOnly) q = q.in('action', ['RECORD_CREATED', 'RECORD_UPDATED', 'RECORD_DELETED'])
  return unwrap(await q)
}

// ---------- Users (admin only) ----------
export async function listUsers() {
  return unwrap(await supabase.from('profiles').select('*').order('created_at'))
}
async function adminUsers(body) {
  const { data, error } = await supabase.functions.invoke('admin-users', { body })
  if (error) {
    let msg = error.message
    try { msg = (await error.context.json()).error || msg } catch {}
    throw new Error(msg)
  }
  return data
}
export const createUser = ({ full_name, email, password, role }) => adminUsers({ action: 'create', full_name, email, password, role })
export const deleteUser = (id) => adminUsers({ action: 'delete', id })
export async function updateUser(id, patch) {
  if (patch.password) return adminUsers({ action: 'set_password', id, password: patch.password })
  return adminUsers({ action: 'update', id, ...patch })
}

// ---------- Admin data tools (Settings page) ----------
export async function exportAll() {
  const out = { app: 'quarry-truck-monitoring', exportedAt: new Date().toISOString() }
  for (const t of ['profiles', 'materials', 'destinations', 'customers', 'records', 'activity_logs', 'settings'])
    out[t] = unwrap(await supabase.from(t).select('*'))
  return out
}
export async function clearAllRecords() {
  unwrap(await supabase.from('activity_logs').delete().not('id', 'is', null))
  unwrap(await supabase.from('records').delete().not('id', 'is', null))
}
/** ~60 demo records over the last 30 days (same idea as the old browser version). */
export async function loadSampleData() {
  const pick = (a) => a[Math.floor(Math.random() * a.length)]
  let { materials, destinations, customers } = await fetchLookups()
  if (!customers.length) {
    customers = unwrap(await supabase.from('customers').insert(['Santos Construction', 'Reyes Builders', 'City Public Works', 'Dela Cruz Hardware'].map((name) => ({ name }))).select())
  }
  if (!materials.length || !destinations.length) throw new Error('Add at least one material and one destination first.')
  const pad = (n) => String(n).padStart(2, '0')
  const rows = Array.from({ length: 60 }, () => {
    const d = new Date(); d.setDate(d.getDate() - Math.floor(Math.random() * 30))
    const m = pick(materials), unit = m.default_unit || 'm³', done = Math.random() > 0.2
    return {
      plate_number: `${pick(['ABC', 'XYZ', 'NKB', 'GHT', 'PLM'])}-${1000 + Math.floor(Math.random() * 8999)}`,
      driver_name: pick(['Juan Dela Cruz', 'Pedro Ramos', 'Mario Lopez', 'Ben Garcia', 'Leo Mendoza']),
      driver_contact: '09' + String(Math.floor(Math.random() * 1e9)).padStart(9, '0'),
      material_id: m.id, unit, quantity: unit === 'tons' ? 8 + Math.floor(Math.random() * 20) : 6 + Math.floor(Math.random() * 14),
      destination_id: pick(destinations).id, customer_id: pick(customers).id,
      record_date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
      record_time: `${pad(6 + Math.floor(Math.random() * 11))}:${pick(['00', '15', '30', '45'])}`,
      transaction_type: Math.random() > 0.35 ? 'Delivery' : 'Loading',
      status: done ? 'Completed' : pick(['Pending', 'Pending', 'Cancelled']),
      created_at: d.toISOString(),
    }
  })
  unwrap(await supabase.from('records').insert(rows))
}