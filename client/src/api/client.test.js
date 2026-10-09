// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, api, setUnauthorizedHandler, tokenStore } from './client'

const reply = (status, body) =>
  Promise.resolve(new Response(body === undefined ? null : JSON.stringify(body), { status }))

beforeEach(() => window.localStorage.clear())
afterEach(() => {
  vi.unstubAllGlobals()
  setUnauthorizedHandler(null)
})

describe('api client', () => {
  it('sends the saved token and a JSON body', async () => {
    const fetchMock = vi.fn(() => reply(200, { ok: true }))
    vi.stubGlobal('fetch', fetchMock)
    tokenStore.set('abc')
    await api.createApplication({ company: 'Acme', role: 'Dev' })
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/applications')
    expect(init.method).toBe('POST')
    expect(init.headers).toMatchObject({ Authorization: 'Bearer abc', 'Content-Type': 'application/json' })
    expect(JSON.parse(init.body)).toEqual({ company: 'Acme', role: 'Dev' })
  })

  it('builds a query string and skips empty values', async () => {
    const fetchMock = vi.fn(() => reply(200, { applications: [] }))
    vi.stubGlobal('fetch', fetchMock)
    await api.listApplications({ status: 'offer', q: '' })
    expect(fetchMock.mock.calls[0][0]).toBe('/api/applications?status=offer')
    await api.listApplications({})
    expect(fetchMock.mock.calls[1][0]).toBe('/api/applications')
  })

  it('returns null for 204 responses', async () => {
    vi.stubGlobal('fetch', vi.fn(() => reply(204)))
    expect(await api.deleteApplication(1)).toBeNull()
  })

  it('throws an ApiError with the status and details', async () => {
    const details = [{ field: 'company', message: 'Company is required' }]
    vi.stubGlobal('fetch', vi.fn(() => reply(400, { error: 'Validation failed', details })))
    const error = await api.createApplication({}).catch((e) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ message: 'Validation failed', status: 400, details })
  })

  it('turns a network failure into a friendly error', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))))
    const error = await api.getStats().catch((e) => e)
    expect(error).toMatchObject({ status: 0 })
    expect(error.message).toMatch(/Cannot reach the server/)
  })

  it('calls the unauthorized handler only when a token was sent', async () => {
    const handler = vi.fn()
    setUnauthorizedHandler(handler)
    vi.stubGlobal('fetch', vi.fn(() => reply(401, { error: 'Invalid or expired token' })))
    await api.me().catch(() => {})
    expect(handler).not.toHaveBeenCalled()
    tokenStore.set('old-token')
    await api.me().catch(() => {})
    expect(handler).toHaveBeenCalledTimes(1)
  })
})
