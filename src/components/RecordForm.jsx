import { useState } from 'react'
import { Modal } from './Modal'
import { Field, Spinner } from './ui'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { insertRecord, updateRecord, resolveLookup, logActivity } from '../services/api'
import { UNITS, TYPES, STATUSES, ymd, nowTime } from '../lib/utils'

const AUTO_STATUS = 'Completed'

/** Add / edit modal for a truck transaction. Used for both Loading and Delivery records. */
export default function RecordForm({ record, lookups, onClose, onSaved }) {
  const { profile } = useAuth()
  const toast = useToast()
  const editing = Boolean(record)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [f, setF] = useState(() => editing ? {
    plate_number: record.plate_number, driver_name: record.driver_name, driver_contact: record.driver_contact || '',
    material: record.material?.name || '', quantity: record.quantity, unit: record.unit,
    destination: record.destination?.name || '', customer: record.customer?.name || '',
    record_date: record.record_date, record_time: record.record_time.slice(0, 5),
    transaction_type: record.transaction_type, status: record.status, remarks: record.remarks || '',
  } : {
    plate_number: '', driver_name: '', driver_contact: '', material: '', quantity: '', unit: 'm³',
    destination: '', customer: '', record_date: ymd(new Date()), record_time: nowTime(),
    transaction_type: 'Delivery', remarks: '',
  })
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }))

  // Suggest the material's usual unit when a known material is chosen.
  const onMaterial = (e) => {
    const name = e.target.value
    const m = lookups.materials.find((x) => x.name.toLowerCase() === name.toLowerCase())
    setF((p) => ({ ...p, material: name, unit: m?.default_unit || p.unit }))
  }

  async function submit(e) {
    e.preventDefault()
    setError('')
    if (!f.plate_number.trim() || !f.driver_name.trim() || !f.material.trim() || !f.destination.trim())
      return setError('Plate number, driver, material and destination are required.')
    if (!(Number(f.quantity) > 0)) return setError('Quantity must be greater than zero.')
    setSaving(true)
    try {
      // Materials / destinations / customers are created on the fly if they are new.
      const material_id = await resolveLookup('materials', f.material, lookups.materials, { default_unit: f.unit })
      const destination_id = await resolveLookup('destinations', f.destination, lookups.destinations)
      const customer_id = await resolveLookup('customers', f.customer, lookups.customers)
      const payload = {
        plate_number: f.plate_number.trim().toUpperCase(), driver_name: f.driver_name.trim(),
        driver_contact: f.driver_contact.trim() || null, material_id, quantity: Number(f.quantity), unit: f.unit,
        destination_id, customer_id, record_date: f.record_date, record_time: f.record_time,
        transaction_type: f.transaction_type, status: editing ? f.status : AUTO_STATUS, remarks: f.remarks.trim() || null,
      }
      const saved = editing ? await updateRecord(record.id, payload) : await insertRecord(payload)

      // Activity log message shown on the dashboard feed.
      let action = 'RECORD_CREATED', details = `Truck ${saved.plate_number} was recorded.`
      if (editing) {
        action = 'RECORD_UPDATED'
        details = saved.status === 'Completed' && record.status !== 'Completed'
          ? `Truck ${saved.plate_number} completed a ${saved.transaction_type.toLowerCase()}.`
          : `Record ${saved.transaction_id} (${saved.plate_number}) was edited.`
      }
      try {
        await logActivity(profile, action, { record_id: saved.id, transaction_id: saved.transaction_id, details })
      } catch (err) {
        toast.error(`Record ${saved.transaction_id} was saved, but its activity log failed: ${err.message}`)
      }
      toast.success(editing ? `Record ${saved.transaction_id} updated.` : `Record ${saved.transaction_id} saved.`)
      onSaved(saved)
    } catch (err) {
      setError(err.message || 'Could not save the record.')
    } finally { setSaving(false) }
  }

  return (
    <Modal wide title={editing ? `Edit ${record.transaction_id}` : 'New truck record'} onClose={saving ? () => {} : onClose}
      footer={<>
        <button type="button" className="btn" onClick={onClose} disabled={saving}>Cancel</button>
        <button type="submit" form="record-form" className="btn btn-primary" disabled={saving}>{saving && <Spinner size={14} />}{editing ? 'Save changes' : 'Save record'}</button>
      </>}>
      <form id="record-form" className="form-grid" onSubmit={submit}>
        {error && <div className="alert alert-error full">{error}</div>}
        <Field label="Truck plate number" required><input className="input" value={f.plate_number} onChange={set('plate_number')} placeholder="ABC-1234" autoFocus /></Field>
        <Field label="Transaction type" required>
          <select className="input" value={f.transaction_type} onChange={set('transaction_type')}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select></Field>
        <Field label="Driver name" required><input className="input" value={f.driver_name} onChange={set('driver_name')} /></Field>
        <Field label="Driver contact number"><input className="input" type="tel" value={f.driver_contact} onChange={set('driver_contact')} /></Field>
        <Field label="Material type" required>
          <input className="input" list="dl-materials" value={f.material} onChange={onMaterial} placeholder="Pick or type a new one" />
          <datalist id="dl-materials">{lookups.materials.map((m) => <option key={m.id} value={m.name} />)}</datalist></Field>
        <div className="row-2">
          <Field label="Quantity / volume" required><input className="input" type="number" inputMode="decimal" min="0" step="0.01" value={f.quantity} onChange={set('quantity')} /></Field>
          <Field label="Unit"><select className="input" value={f.unit} onChange={set('unit')}>{UNITS.map((u) => <option key={u}>{u}</option>)}</select></Field>
        </div>
        <Field label="Destination" required>
          <input className="input" list="dl-destinations" value={f.destination} onChange={set('destination')} placeholder="Pick or type a new one" />
          <datalist id="dl-destinations">{lookups.destinations.map((m) => <option key={m.id} value={m.name} />)}</datalist></Field>
        <Field label="Customer / recipient">
          <input className="input" list="dl-customers" value={f.customer} onChange={set('customer')} />
          <datalist id="dl-customers">{lookups.customers.map((m) => <option key={m.id} value={m.name} />)}</datalist></Field>
        <Field label="Date" required><input className="input" type="date" value={f.record_date} onChange={set('record_date')} required /></Field>
        <Field label="Time" required><input className="input" type="time" value={f.record_time} onChange={set('record_time')} required /></Field>
        {editing && <Field label="Status"><select className="input" value={f.status} onChange={set('status')}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></Field>}
        <Field label="Recorded by"><input className="input" value={editing ? record.recorded_by_name || '—' : profile.full_name} disabled /></Field>
        <Field label="Remarks" className={editing ? 'full' : ''}><textarea className="input" rows={2} value={f.remarks} onChange={set('remarks')} /></Field>
        {editing && <p className="muted full small">Transaction ID {record.transaction_id} · created automatically and cannot be changed.</p>}
      </form>
    </Modal>
  )
}
