// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { tokenStore } from './api/client'
import { AuthProvider } from './auth/AuthProvider'
import { TOKEN, callsTo, installFakeApi } from './test/fakeApi'

beforeEach(() => window.localStorage.clear())
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function renderApp(route = '/') {
  render(
    <MemoryRouter initialEntries={[route]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  )
  return userEvent.setup()
}

async function signIn(user, password = 'password123') {
  await user.type(screen.getByLabelText('Email'), 'ayesha@example.com')
  await user.type(screen.getByLabelText('Password'), password)
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
}

describe('authentication', () => {
  it('sends signed out visitors to the sign in page', async () => {
    installFakeApi()
    renderApp('/')
    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeTruthy()
  })

  it('shows the server message when sign in fails', async () => {
    installFakeApi()
    const user = renderApp('/login')
    await signIn(user, 'wrong-password')
    expect((await screen.findByRole('alert')).textContent).toBe('Incorrect email or password')
    expect(tokenStore.get()).toBeNull()
  })

  it('signs in, shows the dashboard, and signs out', async () => {
    installFakeApi()
    const user = renderApp('/login')
    await signIn(user)
    expect(await screen.findByRole('heading', { name: 'Your applications' })).toBeTruthy()
    expect(tokenStore.get()).toBe(TOKEN)
    await user.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeTruthy()
    expect(tokenStore.get()).toBeNull()
  })

  it('restores a saved session', async () => {
    const { fetchMock } = installFakeApi()
    tokenStore.set(TOKEN)
    renderApp('/')
    expect(await screen.findByText('Acme')).toBeTruthy()
    expect(callsTo(fetchMock, 'GET', '/api/auth/me')).toHaveLength(1)
  })

  it('drops an invalid saved token', async () => {
    installFakeApi()
    tokenStore.set('stale-token')
    renderApp('/')
    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeTruthy()
    expect(tokenStore.get()).toBeNull()
  })
})

describe('dashboard', () => {
  async function openDashboard() {
    const fake = installFakeApi()
    tokenStore.set(TOKEN)
    const user = renderApp('/')
    await screen.findByText('Acme')
    return { user, ...fake }
  }

  it('shows applications and a summary', async () => {
    await openDashboard()
    expect(screen.getByText('Globex')).toBeTruthy()
    const summary = screen.getByLabelText('Summary')
    expect(within(summary).getByText('3')).toBeTruthy() // total
    expect(within(summary).getByText('50%')).toBeTruthy() // 1 response out of 2 sent
  })

  it('adds an application', async () => {
    const { user, fetchMock } = await openDashboard()
    await user.click(screen.getByRole('button', { name: '+ Add application' }))
    await user.type(screen.getByLabelText(/Company/), 'Umbrella')
    await user.type(screen.getByLabelText(/Role/), 'Full Stack Developer')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Umbrella')).toBeTruthy()
    const [[, init]] = callsTo(fetchMock, 'POST', '/api/applications')
    expect(JSON.parse(init.body)).toMatchObject({ company: 'Umbrella', role: 'Full Stack Developer', status: 'applied', appliedDate: null })
  })

  it('edits an application', async () => {
    const { user } = await openDashboard()
    await user.click(screen.getByRole('button', { name: 'Edit Acme' }))
    const company = screen.getByLabelText(/Company/)
    await user.clear(company)
    await user.type(company, 'Acme Corp')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Acme Corp')).toBeTruthy()
  })

  it('changes the status from the card', async () => {
    const { user, fetchMock } = await openDashboard()
    await user.selectOptions(screen.getByLabelText('Status for Acme'), 'offer')
    await waitFor(() => expect(callsTo(fetchMock, 'PATCH', '/api/applications/1')).toHaveLength(1))
    expect(JSON.parse(callsTo(fetchMock, 'PATCH', '/api/applications/1')[0][1].body)).toEqual({ status: 'offer' })
    await waitFor(() => expect(screen.getByLabelText('Status for Acme').value).toBe('offer'))
  })

  it('deletes an application only after confirmation', async () => {
    const { user } = await openDashboard()
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
    await user.click(screen.getByRole('button', { name: 'Delete Acme' }))
    expect(screen.getByText('Acme')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Delete Acme' }))
    await waitFor(() => expect(screen.queryByText('Acme')).toBeNull())
    expect(confirm).toHaveBeenCalledTimes(2)
  })

  it('filters by status and by search text', async () => {
    const { user, fetchMock } = await openDashboard()
    await user.click(screen.getByRole('button', { name: /Interview/ }))
    await waitFor(() => expect(screen.queryByText('Acme')).toBeNull())
    expect(screen.getByText('Globex')).toBeTruthy()
    expect(callsTo(fetchMock, 'GET', '/api/applications?status=interview').length).toBeGreaterThan(0)

    await user.click(screen.getByRole('button', { name: 'All' }))
    await user.type(screen.getByLabelText('Search applications'), 'designer')
    expect(await screen.findByText('Initech')).toBeTruthy()
    await waitFor(() => expect(screen.queryByText('Globex')).toBeNull())
  })

  it('shows an empty message when nothing matches', async () => {
    const { user } = await openDashboard()
    await user.type(screen.getByLabelText('Search applications'), 'zzzz')
    expect(await screen.findByText('No applications match your filters.')).toBeTruthy()
  })

  it('shows a link only for safe http and https addresses', async () => {
    await openDashboard()
    expect(screen.getAllByRole('link', { name: 'Job post' })).toHaveLength(1) // Acme only, not the javascript: link
    expect(document.querySelector('a[href^="javascript"]')).toBeNull()
  })

  it('shows the server validation message in the form', async () => {
    const { user } = await openDashboard()
    await user.click(screen.getByRole('button', { name: '+ Add application' }))
    const company = screen.getByLabelText(/Company/)
    company.removeAttribute('required')
    screen.getByLabelText(/Role/).removeAttribute('required')
    await user.type(screen.getByLabelText(/Role/), 'Dev')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect((await screen.findAllByRole('alert')).some((a) => a.textContent.includes('Company is required'))).toBe(true)
  })
})
