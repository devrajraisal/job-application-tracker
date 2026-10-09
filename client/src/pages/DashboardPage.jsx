import { useEffect, useState } from 'react'
import { api } from '../api/client'
import ApplicationCard from '../components/ApplicationCard'
import ApplicationForm from '../components/ApplicationForm'
import StatsBar from '../components/StatsBar'
import { useAuth } from '../auth/authContext'
import { useDebouncedValue } from '../hooks/useDebouncedValue'

export default function DashboardPage() {
  const { user, logout } = useAuth()
  const [status, setStatus] = useState('all')
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search.trim(), 300)
  const [data, setData] = useState({ applications: [], stats: null, loading: true, error: '' })
  const [modal, setModal] = useState(null) // null, { application } to edit, or {} to add
  const [reloadKey, setReloadKey] = useState(0)
  const refresh = () => setReloadKey((key) => key + 1)

  useEffect(() => {
    const controller = new AbortController()
    Promise.all([
      api.listApplications({ status: status === 'all' ? '' : status, q: debouncedSearch }, controller.signal),
      api.getStats(controller.signal),
    ])
      .then(([list, stats]) => setData({ applications: list.applications, stats, loading: false, error: '' }))
      .catch((err) => {
        if (err.name !== 'AbortError') setData((prev) => ({ ...prev, loading: false, error: err.message }))
      })
    return () => controller.abort()
  }, [status, debouncedSearch, reloadKey])

  const handleSave = async (values) => {
    if (modal.application) await api.updateApplication(modal.application.id, values)
    else await api.createApplication(values)
    setModal(null)
    refresh()
  }

  const runAction = async (action) => {
    try {
      await action()
      refresh()
    } catch (err) {
      setData((prev) => ({ ...prev, error: err.message }))
    }
  }

  const handleStatusChange = (application, next) =>
    runAction(() => api.updateApplication(application.id, { status: next }))

  const handleDelete = (application) => {
    if (window.confirm(`Delete the application to ${application.company}?`)) {
      runAction(() => api.deleteApplication(application.id))
    }
  }

  const filtering = status !== 'all' || debouncedSearch !== ''

  return (
    <div className="layout">
      <header className="topbar">
        <div className="brand">💼 JobTrail</div>
        <div className="topbar-right">
          <span className="muted">{user.name}</span>
          <button type="button" className="btn btn-ghost" onClick={logout}>Sign out</button>
        </div>
      </header>

      <main className="content">
        <div className="title-row">
          <h1>Your applications</h1>
          <button type="button" className="btn" onClick={() => setModal({})}>+ Add application</button>
        </div>

        <StatsBar stats={data.stats} activeStatus={status} onSelect={setStatus} />

        <input
          type="search"
          className="input search"
          placeholder="Search by company or role..."
          aria-label="Search applications"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <p className="error" role="alert">{data.error}</p>

        {data.loading ? (
          <p className="loading" role="status">Loading applications...</p>
        ) : data.applications.length === 0 ? (
          <p className="empty">{filtering ? 'No applications match your filters.' : 'No applications yet. Add your first one to get started.'}</p>
        ) : (
          <div className="app-list">
            {data.applications.map((application) => (
              <ApplicationCard
                key={application.id}
                application={application}
                onStatusChange={handleStatusChange}
                onEdit={(a) => setModal({ application: a })}
                onDelete={handleDelete}
              />
            ))}
          </div>
        )}
      </main>

      {modal && <ApplicationForm application={modal.application} onSave={handleSave} onClose={() => setModal(null)} />}
    </div>
  )
}
