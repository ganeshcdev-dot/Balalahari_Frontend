import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './AuthContext'

export default function ProtectedRoute({ children, roles }) {
  const { session, loading } = useAuth()
  const location = useLocation()
  if (loading) return <div className="page-loader">Loading your school workspace...</div>
  if (!session) return <Navigate to="/login" replace />
  if (session.user.must_change_password && location.pathname !== '/app/change-temporary-password') return <Navigate to="/app/change-temporary-password" replace />
  if (roles && !roles.includes(session.user.role)) return <Navigate to="/app" replace />
  return children
}
