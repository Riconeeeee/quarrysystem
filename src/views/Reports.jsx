import { useState } from 'react'
import { Printer, FileBarChart } from 'lucide-react'
import { format, parseISO, startOfWeek, endOfWeek, startOfMonth, endOfMonth } from 'date-fns'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { fetchRecords, logActivity } from '../services/api'
import { ymd } from '../lib/utils'
import { PageHeader, Field, Spinner, EmptyState } from '../components/ui'
import PrintableReport from '../components/PrintableReport'

const KINDS = { daily: 'Daily Report', weekly: 'Weekly Report', monthly: 'Monthly Report', custom: 'Custom Date Range Report' }

export default function Reports() {
  const { profile } = useAuth()
  const toast = useToast()
  const today = ymd(new Date())
  const [kind, setKind] = useState('daily')
  const [date, setDate] = useState(today)             // reference date for daily/weekly/monthly
  const [custom, setCustom] = useState({ from: today, to: today })
  const [busy, setBusy] = useState(false)
  const [report, setReport] = useState(null)

  /** Resolve the selected report type into a [from, to] range. */
  function range() {
    const d = parseISO(date)
    if (kind === 'daily') return [date, date]
    if (kind === 'weekly') return [ymd(startOfWeek(d, { weekStartsOn: 1 })), ymd(endOfWeek(d, { weekStartsOn: 1 }))]
    if (kind === 'monthly') return [ymd(startOfMonth(d)), ymd(endOfMonth(d))]
    return [custom.from, custom.to]
  }

  async function generate() {
    const [from, to] = range()
    if (!from || !to || from > to) return toast.error('Choose a valid date range (start date must not be after end date).')
    setBusy(true)
    try {
      const rows = await fetchRecords({ from, to })
      const fmt = (s) => format(parseISO(s), 'dd MMMM yyyy')
      const periodText = from === to ? fmt(from) : `${fmt(from)} – ${fmt(to)}`
      setReport({ rows, from, to, label: KINDS[kind], periodText, generatedAt: new Date(), preparedBy: profile.full_name })
      try { await logActivity(profile, 'REPORT_GENERATED', { details: `${KINDS[kind]} generated for ${periodText} (${rows.length} records).` }) }
      catch (e) { toast.error(`Report is ready, but its activity log failed: ${e.message}`) }
      toast.success(`Report ready – ${rows.length} record${rows.length === 1 ? '' : 's'}.`)
    } catch (e) { toast.error(e.message) } finally { setBusy(false) }
  }

  async function print() {
    try {
      await logActivity(profile, 'REPORT_PRINTED', { details: `${report.label} printed for ${report.periodText}.` })
    } catch (e) { toast.error(`Report print activity could not be logged: ${e.message}`) }
    window.print()                                    // print styles in index.css hide everything except the report
  }

  return (
    <>
      <PageHeader title="Reports" subtitle="Generate a report from live records, then print it for submission.">
        <button className="btn btn-primary" onClick={print} disabled={!report}><Printer size={16} />Print Report</button>
      </PageHeader>

      <div className="card filters no-print">
        <Field label="Report type"><select className="input" value={kind} onChange={(e) => setKind(e.target.value)}>
          {Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        {kind !== 'custom' ? (
          <Field label={kind === 'daily' ? 'Date' : kind === 'weekly' ? 'Any date in the week' : 'Any date in the month'}>
            <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        ) : (<>
          <Field label="From"><input className="input" type="date" value={custom.from} onChange={(e) => setCustom({ ...custom, from: e.target.value })} /></Field>
          <Field label="To"><input className="input" type="date" value={custom.to} onChange={(e) => setCustom({ ...custom, to: e.target.value })} /></Field></>)}
        <button className="btn btn-dark" onClick={generate} disabled={busy}>{busy ? <Spinner size={16} /> : <FileBarChart size={16} />}Generate Report</button>
      </div>

      {report ? <PrintableReport report={report} /> : (
        <div className="card no-print"><EmptyState title="No report generated" text="Pick a report type and period, then choose Generate Report." /></div>)}
    </>
  )
}
