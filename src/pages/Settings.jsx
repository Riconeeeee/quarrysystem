import { useRef, useState } from 'react'
import { Download, Upload, Database, Trash2, Save } from 'lucide-react'
import { format } from 'date-fns'
import { getSettings, saveSettings, exportData, importData, loadSampleData, clearRecords } from '../lib/localdb'
import { useToast } from '../context/ToastContext'
import { PageHeader, Field } from '../components/ui'
import { ConfirmDialog } from '../components/Modal'

/** Admin-only: business name, backup / restore, sample data. Because data lives in this browser, backups matter. */
export default function Settings() {
  const toast = useToast()
  const fileRef = useRef()
  const [name, setName] = useState(getSettings().businessName)
  const [confirm, setConfirm] = useState(null)   // { kind, payload }

  function saveName(e) {
    e.preventDefault()
    saveSettings({ businessName: name.trim() || 'Your Quarry Name' })
    toast.success('Saved.'); setTimeout(() => window.location.reload(), 600)   // reload so every page picks up the new name
  }

  function download() {
    const blob = new Blob([JSON.stringify(exportData(), null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob); a.download = `quarry-backup-${format(new Date(), 'yyyy-MM-dd')}.json`; a.click()
    URL.revokeObjectURL(a.href); toast.success('Backup downloaded. Keep it somewhere safe.')
  }

  async function pickFile(e) {
    const file = e.target.files[0]; e.target.value = ''
    if (!file) return
    try { setConfirm({ kind: 'import', payload: JSON.parse(await file.text()) }) } catch { toast.error('That file could not be read.') }
  }

  function run() {
    try {
      if (confirm.kind === 'import') { importData(confirm.payload); toast.success('Backup restored.'); setTimeout(() => window.location.reload(), 600) }
      if (confirm.kind === 'sample') { loadSampleData(); toast.success('Sample records added.') }
      if (confirm.kind === 'clear') { clearRecords(); toast.success('All records and logs deleted.') }
    } catch (e) { toast.error(e.message) }
    setConfirm(null)
  }
  const texts = {
    import: ['Restore this backup?', 'This REPLACES all current records, users and settings with the contents of the file.', 'Restore'],
    sample: ['Add sample data?', 'About 60 demo records from the last 30 days will be added so you can try the dashboard and reports.', 'Add sample data'],
    clear: ['Delete all records?', 'Every truck record and the whole activity log will be permanently removed. Users stay. Download a backup first.', 'Delete everything'],
  }

  return (
    <>
      <PageHeader title="Backup & settings" subtitle="Your data is stored in this browser on this device." />
      <div className="alert alert-warn">Clearing browser data or switching device/browser loses the records. Download a backup regularly.</div>
      <div className="settings-grid">
        <form className="card stack" onSubmit={saveName}>
          <h3>Business name</h3><p className="muted small">Shown in the sidebar and printed on every report.</p>
          <Field label="Quarry / business name"><input className="input" value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <button className="btn btn-dark"><Save size={16} />Save name</button>
        </form>
        <div className="card stack">
          <h3>Backup & restore</h3><p className="muted small">Export everything to a file, or restore from one (also how you move to another computer).</p>
          <button className="btn btn-primary" onClick={download}><Download size={16} />Download backup</button>
          <button className="btn" onClick={() => fileRef.current.click()}><Upload size={16} />Restore from backup file</button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={pickFile} />
        </div>
        <div className="card stack">
          <h3>Data tools</h3><p className="muted small">Try the system with demo data, then clear it before real use.</p>
          <button className="btn" onClick={() => setConfirm({ kind: 'sample' })}><Database size={16} />Load sample data</button>
          <button className="btn btn-danger" onClick={() => setConfirm({ kind: 'clear' })}><Trash2 size={16} />Delete all records & logs</button>
        </div>
      </div>
      {confirm && <ConfirmDialog title={texts[confirm.kind][0]} message={texts[confirm.kind][1]} confirmText={texts[confirm.kind][2]} onClose={() => setConfirm(null)} onConfirm={run} />}
    </>
  )
}
