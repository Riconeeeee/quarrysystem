import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Truck, PackageCheck, Scale, Clock, CheckCircle2, CalendarDays, CalendarRange, Plus, Activity } from 'lucide-react'
import { BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts'
import { subDays, subWeeks, subMonths, startOfWeek, startOfMonth, format, formatDistanceToNow } from 'date-fns'
import { subscribe } from '../lib/localdb'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { fetchRecords, fetchLogs } from '../services/api'
import { active, ymd, formatVolume } from '../lib/utils'
import { PageHeader, StatCard, PageLoader, ErrorBanner, EmptyState } from '../components/ui'

const COLORS = ['#e0a100', '#3f5f73', '#8a6d3b', '#6b8f71', '#b5532f', '#7d7f84', '#2c3e50', '#c9b27c']
const TITLES = { admin: 'Admin Dashboard', staff: 'Staff Dashboard', viewer: 'Viewer Dashboard' }

function ChartCard({ title, sub, children, empty }) {
  return (
    <div className="card chart-card">
      <div className="card-head"><h3>{title}</h3>{sub && <span className="muted small">{sub}</span>}</div>
      {empty ? <EmptyState title="No data yet" text="Charts fill in as trucks are recorded." /> : <div className="chart-box">{children}</div>}
    </div>
  )
}

export default function Dashboard() {
  const { role, canWrite, profile } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [records, setRecords] = useState([])
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Load the last 6 months of records (enough for every card and chart) plus the activity feed.
  const load = useCallback(async () => {
    try {
      const from = ymd(startOfMonth(subMonths(new Date(), 5)))
      const [recs, feed] = await Promise.all([fetchRecords({ from }), fetchLogs({ limit: 8, recordOnly: true })])
      setRecords(recs); setLogs(feed); setError('')
    } catch (e) { setError(e.message) } finally { setLoading(false) }
  }, [])
  useEffect(() => { load() }, [load])

  // Live refresh: reloads when records change (this tab or another tab on this device).
  useEffect(() => subscribe((e) => {
    if (e.key !== 'qm_records' && e.key !== 'qm_logs') return
    load()
    if (e.external && e.key === 'qm_records') toast.info('A new truck record was added.')
  }), [load, toast])

  const d = useMemo(() => {
    const now = new Date()
    const today = ymd(now), weekStart = ymd(startOfWeek(now, { weekStartsOn: 1 })), monthStart = ymd(startOfMonth(now))
    const act = active(records)
    const todayRows = act.filter((r) => r.record_date === today)
    const count = (rows, key) => rows.reduce((m, r) => { const k = key(r) || '—'; m[k] = (m[k] || 0) + 1; return m }, {})
    const toList = (m, n = 8) => Object.entries(m).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, n)
    const monthRows = act.filter((r) => r.record_date >= monthStart)

    const perDay = Array.from({ length: 14 }, (_, i) => {
      const day = subDays(now, 13 - i), k = ymd(day), rows = act.filter((r) => r.record_date === k)
      return { label: format(day, 'MMM d'), trucks: rows.length, deliveries: rows.filter((r) => r.transaction_type === 'Delivery').length }
    })
    const weekly = Array.from({ length: 8 }, (_, i) => {
      const s = startOfWeek(subWeeks(now, 7 - i), { weekStartsOn: 1 }), a = ymd(s), b = ymd(new Date(s.getTime() + 6 * 864e5))
      return { label: format(s, 'MMM d'), trucks: act.filter((r) => r.record_date >= a && r.record_date <= b).length }
    })
    const monthly = Array.from({ length: 6 }, (_, i) => {
      const s = startOfMonth(subMonths(now, 5 - i)), k = format(s, 'yyyy-MM')
      return { label: format(s, 'MMM'), trucks: act.filter((r) => r.record_date.startsWith(k)).length }
    })
    return {
      trucksToday: todayRows.length,
      deliveriesToday: todayRows.filter((r) => r.transaction_type === 'Delivery').length,
      volumeToday: formatVolume(todayRows),
      pending: records.filter((r) => r.status === 'Pending' && r.transaction_type === 'Delivery').length,
      completed: todayRows.filter((r) => r.status === 'Completed' && r.transaction_type === 'Delivery').length,
      week: act.filter((r) => r.record_date >= weekStart).length,
      month: monthRows.length,
      perDay, weekly, monthly,
      materials: toList(count(monthRows, (r) => r.material?.name)),
      destinations: toList(count(monthRows, (r) => r.destination?.name)),
    }
  }, [records])

  if (loading) return <PageLoader text="Loading dashboard…" />

  return (
    <>
      <PageHeader title={TITLES[role]} subtitle={`Live figures from your records · ${format(new Date(), 'EEEE, dd MMMM yyyy')}`}>
        {canWrite && <button className="btn btn-primary" onClick={() => navigate('/records?new=1')}><Plus size={16} />Record a truck</button>}
      </PageHeader>
      <ErrorBanner message={error} onRetry={load} />

      <div className="stat-grid">
        <StatCard icon={Truck} label="Trucks today" value={d.trucksToday} tone="amber" />
        <StatCard icon={PackageCheck} label="Deliveries today" value={d.deliveriesToday} tone="steel" />
        <StatCard icon={Scale} label="Volume today" value={d.volumeToday} tone="stone" />
        <StatCard icon={Clock} label="Pending deliveries" value={d.pending} hint="All dates, still open" tone="warn" />
        <StatCard icon={CheckCircle2} label="Completed today" value={d.completed} hint="Deliveries" tone="ok" />
        <StatCard icon={CalendarDays} label="Trucks this week" value={d.week} tone="steel" />
        <StatCard icon={CalendarRange} label="Trucks this month" value={d.month} tone="steel" />
      </div>

      <div className="dash-grid">
        <ChartCard title="Trucks per day" sub="Last 14 days" empty={!records.length}>
          <ResponsiveContainer><BarChart data={d.perDay}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="label" fontSize={11} interval={1} /><YAxis allowDecimals={false} fontSize={11} width={28} /><Tooltip /><Bar dataKey="trucks" name="Trucks" fill="#e0a100" radius={[3, 3, 0, 0]} /></BarChart></ResponsiveContainer>
        </ChartCard>
        <ChartCard title="Deliveries per day" sub="Last 14 days" empty={!records.length}>
          <ResponsiveContainer><LineChart data={d.perDay}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="label" fontSize={11} interval={1} /><YAxis allowDecimals={false} fontSize={11} width={28} /><Tooltip /><Line type="monotone" dataKey="deliveries" name="Deliveries" stroke="#3f5f73" strokeWidth={2.5} dot={{ r: 3 }} /></LineChart></ResponsiveContainer>
        </ChartCard>
        <ChartCard title="Material types" sub="This month" empty={!d.materials.length}>
          <ResponsiveContainer><PieChart><Pie data={d.materials} dataKey="value" nameKey="name" innerRadius={50} outerRadius={85} paddingAngle={2}>{d.materials.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Pie><Tooltip /><Legend iconSize={10} /></PieChart></ResponsiveContainer>
        </ChartCard>
        <ChartCard title="Deliveries by destination" sub="This month" empty={!d.destinations.length}>
          <ResponsiveContainer><BarChart data={d.destinations} layout="vertical" margin={{ left: 10 }}><CartesianGrid strokeDasharray="3 3" horizontal={false} /><XAxis type="number" allowDecimals={false} fontSize={11} /><YAxis type="category" dataKey="name" width={110} fontSize={11} /><Tooltip /><Bar dataKey="value" name="Trucks" fill="#3f5f73" radius={[0, 3, 3, 0]} /></BarChart></ResponsiveContainer>
        </ChartCard>
        <ChartCard title="Weekly truck totals" sub="Last 8 weeks" empty={!records.length}>
          <ResponsiveContainer><BarChart data={d.weekly}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="label" fontSize={11} /><YAxis allowDecimals={false} fontSize={11} width={28} /><Tooltip /><Bar dataKey="trucks" name="Trucks" fill="#8a6d3b" radius={[3, 3, 0, 0]} /></BarChart></ResponsiveContainer>
        </ChartCard>
        <ChartCard title="Monthly truck totals" sub="Last 6 months" empty={!records.length}>
          <ResponsiveContainer><BarChart data={d.monthly}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="label" fontSize={11} /><YAxis allowDecimals={false} fontSize={11} width={28} /><Tooltip /><Bar dataKey="trucks" name="Trucks" fill="#6b8f71" radius={[3, 3, 0, 0]} /></BarChart></ResponsiveContainer>
        </ChartCard>
      </div>

      <div className="card">
        <div className="card-head"><h3><Activity size={16} /> Recent activity</h3></div>
        {logs.length === 0 ? <EmptyState title="No activity yet" text="New truck records will appear here." /> : (
          <ul className="feed">
            {logs.map((l) => (
              <li key={l.id}><span className={`dot dot-${l.action}`} /><div><span>{l.details}</span>
                <small className="muted">{l.user_name} · {formatDistanceToNow(new Date(l.created_at), { addSuffix: true })}</small></div></li>))}
          </ul>)}
      </div>
    </>
  )
}
