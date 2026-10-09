import { STATUSES } from '../constants'

// Defense in depth: only http and https links are rendered as links, even though the API checks too.
const isSafeLink = (url) => /^https?:\/\//i.test(url)

export default function ApplicationCard({ application, onStatusChange, onEdit, onDelete }) {
  const { company, role, status, location, url, notes, appliedDate } = application
  return (
    <article className="app-card">
      <div className="app-head">
        <div>
          <h3>{company}</h3>
          <p className="muted">{role}{location && ` · ${location}`}</p>
        </div>
        <select
          className={`status-select status-${status}`}
          aria-label={`Status for ${company}`}
          value={status}
          onChange={(e) => onStatusChange(application, e.target.value)}
        >
          {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
      </div>
      {notes && <p className="notes">{notes}</p>}
      <div className="app-foot">
        <span className="muted small">
          {appliedDate ? `Applied ${appliedDate}` : 'No date'}
          {isSafeLink(url) && <> · <a href={url} target="_blank" rel="noopener noreferrer">Job post</a></>}
        </span>
        <span>
          <button type="button" className="link-btn" aria-label={`Edit ${company}`} onClick={() => onEdit(application)}>Edit</button>
          <button type="button" className="link-btn danger" aria-label={`Delete ${company}`} onClick={() => onDelete(application)}>Delete</button>
        </span>
      </div>
    </article>
  )
}
