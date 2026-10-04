// Small reusable UI building blocks.
import { Loader2, Inbox, AlertCircle } from 'lucide-react'

export const Spinner = ({ size = 20 }) => <Loader2 size={size} className="spin" />

export const PageLoader = ({ text = 'Loading…' }) => (
  <div className="center-box"><Spinner size={28} /><span>{text}</span></div>
)

export const EmptyState = ({ title = 'Nothing here yet', text, action }) => (
  <div className="center-box empty">
    <Inbox size={36} /><strong>{title}</strong>{text && <span>{text}</span>}{action}
  </div>
)

export const ErrorBanner = ({ message, onRetry }) => message ? (
  <div className="alert alert-error"><AlertCircle size={18} /><span>{message}</span>
    {onRetry && <button className="btn btn-sm" onClick={onRetry}>Try again</button>}</div>
) : null

const STATUS_CLASS = { Pending: 'warn', Completed: 'ok', Cancelled: 'bad' }
export const StatusBadge = ({ status }) => <span className={`badge badge-${STATUS_CLASS[status] || 'info'}`}>{status}</span>
export const TypeBadge = ({ type }) => <span className={`badge badge-${type === 'Delivery' ? 'info' : 'steel'}`}>{type}</span>

/** Dashboard KPI card. */
export const StatCard = ({ icon: Icon, label, value, hint, tone = 'steel' }) => (
  <div className="card stat">
    <div className={`stat-icon tone-${tone}`}><Icon size={20} /></div>
    <div><div className="stat-label">{label}</div><div className="stat-value">{value}</div>{hint && <div className="stat-hint">{hint}</div>}</div>
  </div>
)

export const PageHeader = ({ title, subtitle, children }) => (
  <div className="page-header">
    <div><h1>{title}</h1>{subtitle && <p className="muted">{subtitle}</p>}</div>
    <div className="page-actions no-print">{children}</div>
  </div>
)

export const Field = ({ label, children, required, className = '' }) => (
  <label className={`field ${className}`}><span>{label}{required && <b className="req"> *</b>}</span>{children}</label>
)
