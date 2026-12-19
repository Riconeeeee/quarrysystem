import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus, Search, Eye, Pencil, Trash2, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { fetchRecords, fetchLookups, deleteRecord, logActivity } from '../services/api'
import { periodRange, STATUSES, TYPES, fmtDate, fmtTime, fmtDateTime, num } from '../lib/utils'
import { PageHeader, PageLoader, EmptyState, ErrorBanner, StatusBadge, TypeBadge } from '../components/ui'
import { Modal, ConfirmDialog } from '../components/Modal'
import RecordForm from '../components/RecordForm'

const PAGE_SIZE = 15
const EMPTY_FILTERS = { search: '', period: 'all', date: '', material: '', destination: '', status: '', type: '' }

export default function Records() {
  const { isAdmin, canAddRecord, canEditRecord, profile } = useAuth()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const [rows, setRows] = useState([])
  const [lookups, setLookups] = useState({ materials: [], destinations: [], customers: [] })
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [form, setForm] = useState(params.get('new') === '1' && canAddRecord ? { record: null } : null)
  const [viewing, setViewing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [busy, setBusy] = useState(false)

  // The date / week / month filters are applied in the database query; the rest client-side.
  const [from, to] = filters.date ? [filters.date, filters.date] : periodRange(filters.period)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [r, l] = await Promise.all([fetchRecords({ from, to }), fetchLookups()])
      setRows(r); setLookups(l); setError('')
    } catch (e) { setError(e.message) } finally { setLoading(false) }
  }, [from, to])
  useEffect(() => { load() }, [load])
  useEffect(() => { if (params.get('new')) setParams({}, { replace: true }) }, []) // eslint-disable-line

  const setF = (k) => (e) => { setFilters((f) => ({ ...f, [k]: e.target.value })); setPage(1) }

  const filtered = useMemo(() => {
    const q = filters.search.trim().toLowerCase()
    return rows.filter((r) =>
      (!q || [r.transaction_id, r.plate_number, r.driver_name, r.customer?.name, r.destination?.name, r.material?.name, r.recorded_by_name]
        .some((v) => v && v.toLowerCase().includes(q))) &&
      (!filters.material || r.material_id === filters.material) &&
      (!filters.destination || r.destination_id === filters.destination) &&
      (!filters.status || r.status === filters.status) &&
      (!filters.type || r.transaction_type === filters.type))
  }, [rows, filters])

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const hasFilters = JSON.stringify(filters) !== JSON.stringify(EMPTY_FILTERS)

  async function confirmDelete() {
    setBusy(true)
    try {
      await deleteRecord(deleting.id)
      try {
        await logActivity(profile, 'RECORD_DELETED', { transaction_id: deleting.transaction_id, details: `Record ${deleting.transaction_id} (${deleting.plate_number}) was deleted.` })
      } catch (e) {
        toast.error(`Record ${deleting.transaction_id} was deleted, but its activity log failed: ${e.message}`)
      }
      toast.success(`Record ${deleting.transaction_id} deleted.`)
      setDeleting(null); setPage(1); await load()
    } catch (e) { toast.error(e.message) } finally { setBusy(false) }
  }

  return (
    <>
      <PageHeader title="Truck records" subtitle={`${filtered.length} record${filtered.length === 1 ? '' : 's'} found`}>
        {canAddRecord && <button className="btn btn-primary" onClick={() => setForm({ record: null })}><Plus size={16} />New record</button>}
      </PageHeader>

      <div className="card filters no-print">
        <div className="search"><Search size={16} /><input className="input" placeholder="Search ID, plate, driver, customer…" value={filters.search} onChange={setF('search')} /></div>
        <select className="input" value={filters.period} onChange={(e) => { setFilters((f) => ({ ...f, period: e.target.value, date: '' })); setPage(1) }} aria-label="Period">
          <option value="all">All dates</option><option value="today">Today</option><option value="week">This week</option><option value="month">This month</option></select>
        <input className="input" type="date" value={filters.date} onChange={setF('date')} aria-label="Specific date" />
        <select className="input" value={filters.material} onChange={setF('material')} aria-label="Material"><option value="">All materials</option>{lookups.materials.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
        <select className="input" value={filters.destination} onChange={setF('destination')} aria-label="Destination"><option value="">All destinations</option>{lookups.destinations.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
        <select className="input" value={filters.status} onChange={setF('status')} aria-label="Status"><option value="">All statuses</option>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
        <select className="input" value={filters.type} onChange={setF('type')} aria-label="Transaction type"><option value="">Loading &amp; delivery</option>{TYPES.map((s) => <option key={s}>{s}</option>)}</select>
        {hasFilters && <button className="btn btn-sm" onClick={() => { setFilters(EMPTY_FILTERS); setPage(1) }}><X size={14} />Clear</button>}
      </div>

      <ErrorBanner message={error} onRetry={load} />
      <div className="card table-card">
        {loading ? <PageLoader text="Loading records…" /> : visible.length === 0 ? (
          <EmptyState title={hasFilters ? 'No records match these filters' : 'No truck records yet'}
            text={hasFilters ? 'Try clearing a filter or searching for something else.' : canAddRecord ? 'Record the first truck to get started.' : 'Records will appear once staff start recording trucks.'}
            action={!hasFilters && canAddRecord && <button className="btn btn-primary" onClick={() => setForm({ record: null })}><Plus size={16} />New record</button>} />
        ) : (
          <div className="table-wrap">
            <table className="table records-table">
              <thead><tr><th>Transaction ID</th><th>Plate</th><th>Driver</th><th>Material</th><th>Quantity</th><th>Destination</th><th>Customer</th><th>Type</th><th>Status</th><th>Date</th><th>Time</th><th>Recorded by</th><th className="right">Actions</th></tr></thead>
              <tbody>
                {visible.map((r) => (
                  <tr key={r.id}>
                    <td className="mono">{r.transaction_id}</td><td><b>{r.plate_number}</b></td><td>{r.driver_name}</td><td>{r.material?.name}</td>
                    <td>{num(r.quantity)} {r.unit}</td><td>{r.destination?.name}</td><td>{r.customer?.name || '—'}</td>
                    <td><TypeBadge type={r.transaction_type} /></td><td><StatusBadge status={r.status} /></td>
                    <td>{fmtDate(r.record_date)}</td><td>{fmtTime(r.record_time)}</td><td>{r.recorded_by_name || '—'}</td>
                    <td className="right actions">
                      <button className="icon-btn" title="View" aria-label="View" onClick={() => setViewing(r)}><Eye size={16} /></button>
                      {canEditRecord(r) && <button className="icon-btn" title="Edit" aria-label="Edit" onClick={() => setForm({ record: r })}><Pencil size={16} /></button>}
                      {isAdmin && <button className="icon-btn danger" title="Delete" aria-label="Delete" onClick={() => setDeleting(r)}><Trash2 size={16} /></button>}
                    </td>
                  </tr>))}
              </tbody>
            </table>
          </div>)}
        {filtered.length > PAGE_SIZE && (
          <div className="pager"><span className="muted small">Page {page} of {pages}</span>
            <div><button className="btn btn-sm" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
              <button className="btn btn-sm" disabled={page === pages} onClick={() => setPage(page + 1)}>Next</button></div></div>)}
      </div>

      {form && <RecordForm record={form.record} lookups={lookups} onClose={() => setForm(null)} onSaved={() => { setForm(null); setPage(1); load() }} />}
      {deleting && <ConfirmDialog title="Delete this record?" busy={busy} onClose={() => setDeleting(null)} onConfirm={confirmDelete}
        message={`This permanently removes ${deleting.transaction_id} (truck ${deleting.plate_number}). This cannot be undone.`} />}
      {viewing && (
        <Modal wide title={`Record ${viewing.transaction_id}`} onClose={() => setViewing(null)} footer={<button className="btn" onClick={() => setViewing(null)}>Close</button>}>
          <dl className="details">
            {[['Plate number', viewing.plate_number], ['Transaction type', viewing.transaction_type], ['Driver', viewing.driver_name], ['Driver contact', viewing.driver_contact || '—'],
              ['Material', viewing.material?.name], ['Quantity', `${num(viewing.quantity)} ${viewing.unit}`], ['Destination', viewing.destination?.name], ['Customer', viewing.customer?.name || '—'],
              ['Date', fmtDate(viewing.record_date)], ['Time', fmtTime(viewing.record_time)], ['Status', viewing.status], ['Recorded by', viewing.recorded_by_name || '—'],
              ['Created', fmtDateTime(viewing.created_at)], ['Last updated', fmtDateTime(viewing.updated_at)], ['Remarks', viewing.remarks || '—']]
              .map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
          </dl>
        </Modal>)}
    </>
  )
}
