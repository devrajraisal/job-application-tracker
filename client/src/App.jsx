import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './auth/authContext'
import AuthPage from './pages/AuthPage'
import DashboardPage from './pages/DashboardPage'

function Guard({ children, requireUser }) {
  const { user, ready } = useAuth()
  if (!ready) return <p className="loading" role="status">Loading...</p>
  if (requireUser && !user) return <Navigate to="/login" replace />
  if (!requireUser && user) return <Navigate to="/" replace />
  return children
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Guard requireUser><DashboardPage /></Guard>} />
      <Route path="/login" element={<Guard><AuthPage mode="login" /></Guard>} />
      <Route path="/register" element={<Guard><AuthPage mode="register" /></Guard>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
