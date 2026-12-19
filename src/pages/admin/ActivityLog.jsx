import { useEffect, useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { fetchLogs } from '../../services/api'
import { fmtDateTime } from '../../lib/utils'
import { PageHeader, PageLoader, EmptyState, ErrorBanner } from '../../components/ui'
import { format } from 'date-fns'

const ACTIONS = { LOGIN: 'User logged in', RECORD_CREATED: 'Record added', RECORD_UPDATED: 'Record edited', RECORD_DELETED: 'Record deleted', REPORT_GENERATED: 'Report generated', REPORT_PRINTED: 'Report printed' }
const PAGE = 20

/** Admin-only audit trail (RLS also blocks non-admins from reading login/report logs). */
export default function ActivityLog() {
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [action, setAction] = useState('')
  const [page, setPage] = useState(1)

  const load = () => { setLoading(true); fetchLogs({ limit: 1000 }).then((d) => { setLogs(d); setError('') }).catch((e) => setError(e.message)).finally(() => setLoading(false)) }
  useEffect(load, [])

  const filtered = useMemo(() => logs.filter((l) =>
    (!action || l.action === action) &&
    (!q || [l.user_name, l.transaction_id, l.details].some((v) => v && v.toLowerCase().includes(q.toLowerCase())))), [logs, q, action])
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE))
  const visible = filtered.slice((page - 1) * PAGE, page * PAGE)

  return (
    <>
      <PageHeader title="Activity log" subtitle="Every important action in the system, newest first." />
      <div className="card filters">
        <div className="search"><Search size={16} /><input className="input" placeholder="Search user, transaction, details…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1) }} /></div>
        <select className="input" value={action} onChange={(e) => { setAction(e.target.value); setPage(1) }}><option value="">All actions</option>{Object.entries(ACTIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      </div>
      <ErrorBanner message={error} onRetry={load} />
      <div className="card table-card">
        {loading ? <PageLoader /> : visible.length === 0 ? <EmptyState title="No activity found" /> : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>User</th><th>Action</th><th>Date</th><th>Time</th><th>Transaction</th><th>Details</th></tr></thead>
            <tbody>{visible.map((l) => (
              <tr key={l.id}><td>{l.user_name || '—'}</td><td><span className="badge badge-steel">{ACTIONS[l.action] || l.action}</span></td>
                <td>{format(new Date(l.created_at), 'dd MMM yyyy')}</td><td>{format(new Date(l.created_at), 'hh:mm:ss a')}</td>
                <td className="mono">{l.transaction_id || '—'}</td><td>{l.details || '—'}</td></tr>))}</tbody></table></div>)}
        {filtered.length > PAGE && <div className="pager"><span className="muted small">Page {page} of {pages}</span>
          <div><button className="btn btn-sm" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button><button className="btn btn-sm" disabled={page === pages} onClick={() => setPage(page + 1)}>Next</button></div></div>}
      </div>
    </>
  )
}
