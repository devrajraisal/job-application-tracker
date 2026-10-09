import { useCallback, useEffect, useMemo, useState } from 'react'
import { api, setUnauthorizedHandler, tokenStore } from '../api/client'
import { AuthContext } from './authContext'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  // With no saved token there is nothing to check, so the app is ready immediately.
  const [ready, setReady] = useState(() => !tokenStore.get())

  const logout = useCallback(() => {
    tokenStore.clear()
    setUser(null)
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(logout)
    return () => setUnauthorizedHandler(null)
  }, [logout])

  useEffect(() => {
    if (!tokenStore.get()) return
    api.me()
      .then(({ user: current }) => setUser(current))
      .catch(() => tokenStore.clear())
      .finally(() => setReady(true))
  }, [])

  const authenticate = useCallback(async (call, body) => {
    const { token, user: current } = await call(body)
    tokenStore.set(token)
    setUser(current)
  }, [])

  const value = useMemo(
    () => ({
      user,
      ready,
      login: (body) => authenticate(api.login, body),
      register: (body) => authenticate(api.register, body),
      logout,
    }),
    [user, ready, authenticate, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
