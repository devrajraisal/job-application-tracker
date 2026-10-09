import { useState } from 'react'
import { STATUSES } from '../constants'

const empty = { company: '', role: '', status: 'applied', location: '', url: '', appliedDate: '', notes: '' }

export default function ApplicationForm({ application, onSave, onClose }) {
  const [form, setForm] = useState(application ? { ...empty, ...application, appliedDate: application.appliedDate ?? '' } : empty)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const set = (field) => (event) => setForm((prev) => ({ ...prev, [field]: event.target.value }))

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      await onSave({
        company: form.company, role: form.role, status: form.status, location: form.location,
        url: form.url, notes: form.notes, appliedDate: form.appliedDate || null,
      })
    } catch (err) {
      const first = err.details?.[0]
      setError(first ? `${first.field}: ${first.message}` : err.message)
      setBusy(false)
    }
  }

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <form className="modal" role="dialog" aria-modal="true" aria-labelledby="form-title" onSubmit={handleSubmit}>
        <h2 id="form-title">{application ? 'Edit application' : 'Add application'}</h2>
        <div className="row">
          <label className="field">Company *
            <input className="input" autoFocus value={form.company} onChange={set('company')} required maxLength={100} />
          </label>
          <label className="field">Role *
            <input className="input" value={form.role} onChange={set('role')} required maxLength={100} />
          </label>
        </div>
        <div className="row">
          <label className="field">Status
            <select className="input" value={form.status} onChange={set('status')}>
              {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </label>
          <label className="field">Applied on
            <input className="input" type="date" value={form.appliedDate} onChange={set('appliedDate')} />
          </label>
        </div>
        <div className="row">
          <label className="field">Location
            <input className="input" value={form.location} onChange={set('location')} maxLength={100} />
          </label>
          <label className="field">Job post link
            <input className="input" type="url" value={form.url} onChange={set('url')} placeholder="https://..." />
          </label>
        </div>
        <label className="field">Notes
          <textarea className="input" rows={3} value={form.notes} onChange={set('notes')} maxLength={2000} />
        </label>
        <p className="error" role="alert">{error}</p>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn" disabled={busy}>{busy ? 'Saving...' : 'Save'}</button>
        </div>
      </form>
    </div>
  )
}
