const TOKEN_KEY = 'jobtrail:token'

export const tokenStore = {
  get() {
    try { return window.localStorage.getItem(TOKEN_KEY) } catch { return null }
  },
  set(token) {
    try { window.localStorage.setItem(TOKEN_KEY, token) } catch { /* storage blocked */ }
  },
  clear() {
    try { window.localStorage.removeItem(TOKEN_KEY) } catch { /* storage blocked */ }
  },
}

export class ApiError extends Error {
  constructor(message, status, details = []) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.details = details
  }
}

let onUnauthorized = null
export const setUnauthorizedHandler = (handler) => { onUnauthorized = handler }

async function request(path, { method = 'GET', body, signal } = {}) {
  const token = tokenStore.get()
  const headers = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  let response
  try {
    response = await fetch(`/api${path}`, {
      method, headers, signal, body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0)
  }

  if (response.status === 204) return null
  const data = await response.json().catch(() => null)

  if (!response.ok) {
    // A 401 while a token exists means the session is no longer valid.
    if (response.status === 401 && token && onUnauthorized) onUnauthorized()
    throw new ApiError(data?.error ?? 'Something went wrong', response.status, data?.details)
  }
  return data
}

const query = (params) => {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) if (value) search.set(key, value)
  const text = search.toString()
  return text ? `?${text}` : ''
}

export const api = {
  register: (body) => request('/auth/register', { method: 'POST', body }),
  login: (body) => request('/auth/login', { method: 'POST', body }),
  me: () => request('/auth/me'),
  listApplications: (params = {}, signal) => request(`/applications${query(params)}`, { signal }),
  getStats: (signal) => request('/applications/stats', { signal }),
  createApplication: (body) => request('/applications', { method: 'POST', body }),
  updateApplication: (id, body) => request(`/applications/${id}`, { method: 'PATCH', body }),
  deleteApplication: (id) => request(`/applications/${id}`, { method: 'DELETE' }),
}
