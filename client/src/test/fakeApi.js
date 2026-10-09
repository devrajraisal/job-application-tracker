import { vi } from 'vitest'

const json = (status, body) =>
  new Response(body === null ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

export const USER = { id: 1, name: 'Ayesha', email: 'ayesha@example.com' }
export const TOKEN = 'valid-token'

export const sampleApplications = () => [
  { id: 1, company: 'Acme', role: 'Frontend Developer', status: 'applied', location: 'Karachi', url: 'https://example.com/jobs/1', notes: 'Referred by a friend', appliedDate: '2026-10-01', createdAt: '', updatedAt: '' },
  { id: 2, company: 'Globex', role: 'React Engineer', status: 'interview', location: '', url: '', notes: '', appliedDate: null, createdAt: '', updatedAt: '' },
  { id: 3, company: 'Initech', role: 'Designer', status: 'wishlist', location: '', url: 'javascript:alert(1)', notes: '', appliedDate: null, createdAt: '', updatedAt: '' },
]

// A small in-memory stand-in for the Express API, used by the UI tests.
export function installFakeApi({ applications = sampleApplications() } = {}) {
  const apps = applications
  let nextId = 100

  const stats = () => {
    const byStatus = { wishlist: 0, applied: 0, interview: 0, offer: 0, rejected: 0 }
    apps.forEach((a) => { byStatus[a.status] += 1 })
    const sent = apps.length - byStatus.wishlist
    const responded = byStatus.interview + byStatus.offer + byStatus.rejected
    return { total: apps.length, byStatus, responseRate: sent ? Math.round((responded / sent) * 100) : null }
  }

  const handler = async (input, init = {}) => {
    const url = new URL(input, 'http://localhost')
    const method = init.method ?? 'GET'
    const body = init.body ? JSON.parse(init.body) : undefined
    const authorized = init.headers?.Authorization === `Bearer ${TOKEN}`
    const route = `${method} ${url.pathname}`

    if (route === 'POST /api/auth/login') {
      return body.password === 'password123' ? json(200, { token: TOKEN, user: USER }) : json(401, { error: 'Incorrect email or password' })
    }
    if (!authorized) return json(401, { error: 'Authentication required' })
    if (route === 'GET /api/auth/me') return json(200, { user: USER })
    if (route === 'GET /api/applications/stats') return json(200, stats())
    if (route === 'GET /api/applications') {
      const status = url.searchParams.get('status')
      const q = (url.searchParams.get('q') ?? '').toLowerCase()
      const list = apps.filter((a) => (!status || a.status === status) && (!q || `${a.company} ${a.role}`.toLowerCase().includes(q)))
      return json(200, { applications: list })
    }
    if (route === 'POST /api/applications') {
      if (!body.company) return json(400, { error: 'Validation failed', details: [{ field: 'company', message: 'Company is required' }] })
      const created = { id: nextId++, location: '', url: '', notes: '', appliedDate: null, ...body }
      apps.unshift(created)
      return json(201, { application: created })
    }
    const match = url.pathname.match(/^\/api\/applications\/(\d+)$/)
    if (match) {
      const index = apps.findIndex((a) => a.id === Number(match[1]))
      if (index === -1) return json(404, { error: 'Application not found' })
      if (method === 'PATCH') { apps[index] = { ...apps[index], ...body }; return json(200, { application: apps[index] }) }
      if (method === 'DELETE') { apps.splice(index, 1); return new Response(null, { status: 204 }) }
    }
    return json(404, { error: 'Not found' })
  }

  const fetchMock = vi.fn(handler)
  vi.stubGlobal('fetch', fetchMock)
  return { fetchMock, apps }
}

export const callsTo = (fetchMock, method, pathPrefix) =>
  fetchMock.mock.calls.filter(([url, init]) => (init?.method ?? 'GET') === method && String(url).startsWith(pathPrefix))
