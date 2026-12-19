import { useEffect, useState } from 'react'
import { Download, Trash2, Save } from 'lucide-react'
import { format } from 'date-fns'
import { fetchBusinessName, saveBusinessName, exportAll, clearAllRecords } from '../../services/api'
import { useToast } from '../../context/ToastContext'
import { PageHeader, Field } from '../../components/ui'
import { ConfirmDialog } from '../../components/Modal'

/** Admin-only: business name, backup download, and record maintenance. Data lives in Supabase (cloud). */
export default function Settings() {
  const toast = useToast()
  const [name, setName] = useState('')
  const [loadingName, setLoadingName] = useState(true)
  const [confirm, setConfirm] = useState(null)
  useEffect(() => {
    let active = true
    fetchBusinessName()
      .then((businessName) => { if (active) setName(businessName) })
      .catch((err) => { if (active) toast.error(err.message) })
      .finally(() => { if (active) setLoadingName(false) })
    return () => { active = false }
  }, [toast])

  async function saveName(e) {
    e.preventDefault()
    try { await saveBusinessName(name.trim() || 'Tapulgo Quarry'); toast.success('Saved.'); setTimeout(() => window.location.reload(), 600) }
    catch (err) { toast.error(err.message) }
  }

  async function download() {
    try {
      const blob = new Blob([JSON.stringify(await exportAll(), null, 2)], { type: 'application/json' })
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob); a.download = `quarry-backup-${format(new Date(), 'yyyy-MM-dd')}.json`; a.click()
      URL.revokeObjectURL(a.href); toast.success('Backup downloaded. Keep it somewhere safe.')
    } catch (err) { toast.error(err.message) }
  }

  async function run() {
    try {
      if (confirm === 'clear') { await clearAllRecords(); toast.success('All records and logs deleted.') }
    } catch (err) { toast.error(err.message) }
    setConfirm(null)
  }
  const texts = {
    clear: ['Delete all records?', 'Every truck record and the whole activity log will be permanently removed. Users stay. Download a backup first.', 'Delete everything'],
  }

  return (
    <>
      <PageHeader title="Backup & settings" subtitle="Your data is stored securely in Supabase and shared across devices." />
      <div className="settings-grid">
        <form className="card stack" onSubmit={saveName}>
          <h3>Business name</h3><p className="muted small">Shown in the sidebar and printed on every report.</p>
          <Field label="Quarry / business name"><input className="input" value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <button className="btn btn-dark" disabled={loadingName}><Save size={16} />Save name</button>
        </form>
        <div className="card stack">
          <h3>Backup</h3><p className="muted small">Download a copy of everything as a file. Supabase also keeps its own backups of your project.</p>
          <button className="btn btn-primary" onClick={download}><Download size={16} />Download backup</button>
        </div>
        <div className="card stack">
          <h3>Data tools</h3><p className="muted small">Remove truck records and activity logs when required.</p>
          <button className="btn btn-danger" onClick={() => setConfirm('clear')}><Trash2 size={16} />Delete all records & logs</button>
        </div>
      </div>
      {confirm && <ConfirmDialog title={texts[confirm][0]} message={texts[confirm][1]} confirmText={texts[confirm][2]} onClose={() => setConfirm(null)} onConfirm={run} />}
    </>
  )
}