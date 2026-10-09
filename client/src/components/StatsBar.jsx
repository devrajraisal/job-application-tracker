import { STATUSES } from '../constants'

export default function StatsBar({ stats, activeStatus, onSelect }) {
  const counts = stats?.byStatus ?? {}
  return (
    <section aria-label="Summary">
      <div className="stat-cards">
        <div className="stat-card"><span className="stat-label">Total</span><strong>{stats?.total ?? 0}</strong></div>
        <div className="stat-card">
          <span className="stat-label">Response rate</span>
          <strong>{stats?.responseRate == null ? 'No data' : `${stats.responseRate}%`}</strong>
        </div>
        <div className="stat-card"><span className="stat-label">Interviews</span><strong>{counts.interview ?? 0}</strong></div>
        <div className="stat-card"><span className="stat-label">Offers</span><strong>{counts.offer ?? 0}</strong></div>
      </div>
      <div className="chips" role="group" aria-label="Filter by status">
        <button type="button" className={`chip ${activeStatus === 'all' ? 'active' : ''}`} aria-pressed={activeStatus === 'all'} onClick={() => onSelect('all')}>
          All
        </button>
        {STATUSES.map((s) => (
          <button key={s.id} type="button" className={`chip ${activeStatus === s.id ? 'active' : ''}`} aria-pressed={activeStatus === s.id} onClick={() => onSelect(s.id)}>
            <span className="dot" style={{ background: s.color }} aria-hidden="true" /> {s.label} ({counts[s.id] ?? 0})
          </button>
        ))}
      </div>
    </section>
  )
}
