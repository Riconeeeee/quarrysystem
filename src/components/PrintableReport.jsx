import { format } from 'date-fns'
import { useBusinessName } from '../lib/useBusinessName'
import { active, breakdown, formatVolume, fmtDate, fmtTime, num } from '../lib/utils'

/** A4 report sheet. Looks like paper on screen and prints cleanly via window.print() (see index.css @media print). */
export default function PrintableReport({ report }) {
  const businessName = useBusinessName()
  const { rows, label, periodText, generatedAt, preparedBy } = report
  const valid = active(rows)                       // cancelled records are listed but not counted
  const trucks = valid.length
  const deliveries = valid.filter((r) => r.transaction_type === 'Delivery').length
  const byMaterial = breakdown(valid, (r) => r.material?.name)
  const byDestination = breakdown(valid, (r) => r.destination?.name)
  const sorted = [...rows].sort((a, b) => (a.record_date + a.record_time).localeCompare(b.record_date + b.record_time))

  return (
    <article className="report-sheet">
      <header className="report-head">
        <h1>QUARRY TRUCK DELIVERY REPORT</h1>
        <h2>{businessName}</h2>
        <p><b>{label}</b> · Period: <b>{periodText}</b></p>
        <p>Generated: {format(generatedAt, 'dd MMMM yyyy, hh:mm a')}</p>
      </header>

      <section className="report-summary">
        <div><span>Total trucks</span><b>{trucks}</b></div>
        <div><span>Total deliveries</span><b>{deliveries}</b></div>
        <div><span>Total volume</span><b>{formatVolume(valid)}</b></div>
      </section>

      <div className="report-breakdowns">
        <BreakdownTable title="Breakdown by material" rows={byMaterial} />
        <BreakdownTable title="Breakdown by destination" rows={byDestination} />
      </div>

      <h3>Truck transactions</h3>
      <table className="report-table">
        <thead><tr><th>#</th><th>Transaction ID</th><th>Date</th><th>Time</th><th>Plate</th><th>Driver</th><th>Material</th>
          <th>Qty</th><th>Destination</th><th>Customer</th><th>Type</th><th>Status</th></tr></thead>
        <tbody>
          {sorted.length === 0 && <tr><td colSpan={12} className="center">No transactions in this period.</td></tr>}
          {sorted.map((r, i) => (
            <tr key={r.id} className={r.status === 'Cancelled' ? 'struck' : ''}>
              <td>{i + 1}</td><td>{r.transaction_id}</td><td>{fmtDate(r.record_date)}</td><td>{fmtTime(r.record_time)}</td>
              <td>{r.plate_number}</td><td>{r.driver_name}</td><td>{r.material?.name}</td><td>{num(r.quantity)} {r.unit}</td>
              <td>{r.destination?.name}</td><td>{r.customer?.name || '—'}</td><td>{r.transaction_type}</td><td>{r.status}</td>
            </tr>))}
        </tbody>
      </table>

      <section className="report-totals">
        <div>Total Trucks: <b>{trucks}</b></div>
        <div>Total Deliveries: <b>{deliveries}</b></div>
        <div>Total Volume: <b>{formatVolume(valid)}</b></div>
      </section>
      <p className="small muted">Cancelled transactions are shown struck-through and are not included in totals.</p>

      <section className="signatures">
        {[['Prepared by', preparedBy], ['Checked by', ''], ['Approved by', '']].map(([t, n]) => (
          <div key={t}><div className="sig-line">{n}</div><b>{t}</b><small>Name / Signature / Date</small></div>))}
      </section>
    </article>
  )
}

function BreakdownTable({ title, rows }) {
  return (
    <div>
      <h3>{title}</h3>
      <table className="report-table">
        <thead><tr><th>Name</th><th>Trucks</th><th>Deliveries</th><th>Volume</th></tr></thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan={4} className="center">No data</td></tr>}
          {rows.map((r) => <tr key={r.name}><td>{r.name}</td><td>{r.trucks}</td><td>{r.deliveries}</td><td>{r.volume}</td></tr>)}
        </tbody>
      </table>
    </div>
  )
}