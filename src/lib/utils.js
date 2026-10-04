import { format, parseISO, startOfWeek, endOfWeek, startOfMonth, endOfMonth } from 'date-fns'

export const UNITS = ['m³', 'tons', 'kg', 'cubic yards', 'loads']
export const TYPES = ['Loading', 'Delivery']
export const STATUSES = ['Pending', 'Completed', 'Cancelled']

/** Date -> 'yyyy-MM-dd' in LOCAL time (what the DB date columns store). */
export const ymd = (d) => format(d, 'yyyy-MM-dd')
export const nowTime = () => format(new Date(), 'HH:mm')

export const fmtDate = (s) => (s ? format(parseISO(s), 'dd MMM yyyy') : '—')
export const fmtTime = (t) => {
  if (!t) return '—'
  const [h, m] = t.split(':')
  const d = new Date(); d.setHours(+h, +m, 0)
  return format(d, 'hh:mm a')
}
export const fmtDateTime = (iso) => (iso ? format(new Date(iso), 'dd MMM yyyy, hh:mm a') : '—')
export const num = (n) => Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })

/** [from, to] date strings for a named period (weeks start on Monday). */
export function periodRange(key, ref = new Date()) {
  if (key === 'today') return [ymd(ref), ymd(ref)]
  if (key === 'week') return [ymd(startOfWeek(ref, { weekStartsOn: 1 })), ymd(endOfWeek(ref, { weekStartsOn: 1 }))]
  if (key === 'month') return [ymd(startOfMonth(ref)), ymd(endOfMonth(ref))]
  return [null, null]
}

/** Cancelled records are excluded from every total. */
export const active = (rows) => rows.filter((r) => r.status !== 'Cancelled')

/** Quantities in different units cannot be added together, so total per unit. */
export function sumByUnit(rows) {
  const m = {}
  rows.forEach((r) => { m[r.unit] = (m[r.unit] || 0) + Number(r.quantity) })
  return Object.entries(m)
}
export const formatVolume = (rows) => {
  const s = sumByUnit(rows)
  return s.length ? s.map(([u, v]) => `${num(v)} ${u}`).join(' + ') : '0'
}

/** Group rows by a key function -> [{ name, trucks, deliveries, volume }] sorted by trucks desc. */
export function breakdown(rows, keyFn) {
  const g = {}
  rows.forEach((r) => { const k = keyFn(r) || '—'; (g[k] = g[k] || []).push(r) })
  return Object.entries(g)
    .map(([name, list]) => ({
      name, trucks: list.length,
      deliveries: list.filter((r) => r.transaction_type === 'Delivery').length,
      volume: formatVolume(list),
    }))
    .sort((a, b) => b.trucks - a.trucks)
}
