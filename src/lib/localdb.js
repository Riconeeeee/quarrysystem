// Browser-only "database" built on localStorage. Replaces Supabase in this standalone version.
// Data lives in THIS browser on THIS device – use Settings > Export backup to copy or protect it.
import { format } from 'date-fns'

const K = { users: 'qm_users', materials: 'qm_materials', destinations: 'qm_destinations', customers: 'qm_customers',
  records: 'qm_records', logs: 'qm_logs', seq: 'qm_seq', session: 'qm_session', settings: 'qm_settings' }

// ---------- change notifications (same tab + other tabs) ----------
const listeners = new Set()
const emit = (e) => listeners.forEach((fn) => fn(e))
window.addEventListener('storage', (e) => { if (e.key && e.key.startsWith('qm_')) emit({ external: true, key: e.key }) })
export const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn) }

// ---------- raw storage ----------
function read(key, fallback) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback } catch { return fallback }
}
function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)) }
  catch { throw new Error('Browser storage is full. Export a backup and clear old records.') }
  emit({ external: false, key })
}
export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36))

/** Simple deterministic hash so passwords are not stored as plain text.
 *  NOTE: this is NOT strong security – anyone with access to the browser's dev tools can reach the data. */
export function hashPassword(str) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57
  const s = 'qm1:' + str
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677) }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16)
}

// ---------- tables ----------
export const getTable = (name) => read(K[name], [])
export const setTable = (name, rows) => write(K[name], rows)

export const getSettings = () => ({ businessName: 'Your Quarry Name', ...read(K.settings, {}) })
export const saveSettings = (s) => write(K.settings, { ...getSettings(), ...s })
export const getBusinessName = () => getSettings().businessName

/** First run: create three starter accounts + sample lookups. */
export function initDb() {
  if (!localStorage.getItem(K.users)) {
    const now = new Date().toISOString()
    const mk = (full_name, email, role, pw) => ({ id: uid(), full_name, email, role, is_active: true, created_at: now, updated_at: now, pw: hashPassword(pw) })
    write(K.users, [
      mk('Administrator', 'admin@quarry.test', 'admin', 'Admin#12345'),
      mk('Staff Recorder', 'staff@quarry.test', 'staff', 'Staff#12345'),
      mk('Family Viewer', 'viewer@quarry.test', 'viewer', 'Viewer#12345'),
    ])
  }
  if (!localStorage.getItem(K.materials)) {
    const now = new Date().toISOString()
    write(K.materials, [['Sand', 'm³'], ['Gravel', 'm³'], ['Crushed Stone', 'm³'], ['Boulders', 'tons'], ['Base Course', 'm³'], ['Fill Material', 'm³']]
      .map(([name, default_unit]) => ({ id: uid(), name, default_unit, created_at: now })))
    write(K.destinations, ['Main City', 'North Highway Project', 'Port Area'].map((name) => ({ id: uid(), name, created_at: now })))
  }
  navigator.storage?.persist?.()   // ask the browser not to evict our data
}

// ---------- users & session ----------
export const stripPw = ({ pw, ...u }) => u
export const getUsers = () => getTable('users')

export function authenticate(email, password) {
  const u = getUsers().find((x) => x.email.toLowerCase() === email.trim().toLowerCase())
  if (!u || u.pw !== hashPassword(password)) throw new Error('Incorrect email or password.')
  if (!u.is_active) throw new Error('Your account is disabled. Please contact the administrator.')
  write(K.session, u.id)
  return stripPw(u)
}
export const endSession = () => { localStorage.removeItem(K.session); emit({ external: false, key: K.session }) }
export function currentUser() {
  const id = read(K.session, null)
  const u = id && getUsers().find((x) => x.id === id)
  return u && u.is_active ? stripPw(u) : null
}

// ---------- transaction ids ----------
export function nextTxnId(dateStr) {
  const n = read(K.seq, 0) + 1
  write(K.seq, n)
  return `TRK-${dateStr.replace(/-/g, '')}-${String(n).padStart(5, '0')}`
}

// ---------- backup / restore ----------
export function exportData() {
  const out = { app: 'quarry-truck-monitoring', version: 1, exportedAt: new Date().toISOString(), settings: getSettings(), seq: read(K.seq, 0) }
  ;['users', 'materials', 'destinations', 'customers', 'records', 'logs'].forEach((t) => { out[t] = getTable(t) })
  return out
}
export function importData(d) {
  if (!d || d.app !== 'quarry-truck-monitoring' || !Array.isArray(d.records) || !Array.isArray(d.users) || !d.users.some((u) => u.role === 'admin'))
    throw new Error('This is not a valid backup file.')
  ;['users', 'materials', 'destinations', 'customers', 'records', 'logs'].forEach((t) => setTable(t, d[t] || []))
  write(K.seq, d.seq || 0); write(K.settings, d.settings || {})
}
export function clearRecords() { setTable('records', []); setTable('logs', []); write(K.seq, 0) }

/** Adds ~60 demo records over the last 30 days so the dashboard and charts can be tried out. */
export function loadSampleData() {
  const pick = (a) => a[Math.floor(Math.random() * a.length)]
  const now = new Date().toISOString()
  const materials = getTable('materials'), dests = getTable('destinations')
  let customers = getTable('customers')
  if (!customers.length) { customers = ['Santos Construction', 'Reyes Builders', 'City Public Works', 'Dela Cruz Hardware'].map((name) => ({ id: uid(), name, created_at: now })); setTable('customers', customers) }
  const staff = getUsers().find((u) => u.role === 'staff') || getUsers()[0]
  const drivers = ['Juan Dela Cruz', 'Pedro Ramos', 'Mario Lopez', 'Ben Garcia', 'Leo Mendoza']
  const records = getTable('records')
  for (let i = 0; i < 60; i++) {
    const d = new Date(); d.setDate(d.getDate() - Math.floor(Math.random() * 30))
    const date = format(d, 'yyyy-MM-dd'), m = pick(materials), unit = m.default_unit || 'm³'
    const completed = Math.random() > 0.2
    records.push({
      id: uid(), transaction_id: nextTxnId(date), plate_number: `${pick(['ABC', 'XYZ', 'NKB', 'GHT', 'PLM'])}-${1000 + Math.floor(Math.random() * 8999)}`,
      driver_name: pick(drivers), driver_contact: '09' + String(Math.floor(Math.random() * 1e9)).padStart(9, '0'),
      material_id: m.id, quantity: unit === 'tons' ? 8 + Math.floor(Math.random() * 20) : 6 + Math.floor(Math.random() * 14), unit,
      destination_id: pick(dests).id, customer_id: pick(customers).id, record_date: date,
      record_time: `${String(6 + Math.floor(Math.random() * 11)).padStart(2, '0')}:${pick(['00', '15', '30', '45'])}`,
      transaction_type: Math.random() > 0.35 ? 'Delivery' : 'Loading', status: completed ? 'Completed' : pick(['Pending', 'Pending', 'Cancelled']),
      recorded_by: staff.id, recorded_by_name: staff.full_name, remarks: null, created_at: d.toISOString(), updated_at: d.toISOString(),
    })
  }
  setTable('records', records)
}
