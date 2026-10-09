import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/authContext'

export default function AuthPage({ mode }) {
  const isRegister = mode === 'register'
  const { login, register } = useAuth()
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const set = (field) => (event) => setForm((prev) => ({ ...prev, [field]: event.target.value }))

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      if (isRegister) await register(form)
      else await login({ email: form.email, password: form.password })
    } catch (err) {
      const first = err.details?.[0]
      setError(first ? first.message : err.message)
      setBusy(false)
    }
  }

  return (
    <main className="auth-page">
      <form className="auth-card" onSubmit={handleSubmit}>
        <h1>💼 JobTrail</h1>
        <p className="muted">{isRegister ? 'Create an account to track your job search.' : 'Sign in to see your applications.'}</p>

        {isRegister && (
          <label className="field">Name
            <input className="input" value={form.name} onChange={set('name')} autoComplete="name" required />
          </label>
        )}
        <label className="field">Email
          <input className="input" type="email" value={form.email} onChange={set('email')} autoComplete="email" required />
        </label>
        <label className="field">Password
          <input className="input" type="password" value={form.password} onChange={set('password')} autoComplete={isRegister ? 'new-password' : 'current-password'} required minLength={isRegister ? 8 : undefined} />
        </label>
        {isRegister && <p className="muted small">Use at least 8 characters.</p>}

        <p className="error" role="alert">{error}</p>
        <button className="btn" type="submit" disabled={busy}>{busy ? 'Please wait...' : isRegister ? 'Create account' : 'Sign in'}</button>

        <p className="muted small center">
          {isRegister ? <>Already have an account? <Link to="/login">Sign in</Link></> : <>New here? <Link to="/register">Create an account</Link></>}
        </p>
      </form>
    </main>
  )
}
