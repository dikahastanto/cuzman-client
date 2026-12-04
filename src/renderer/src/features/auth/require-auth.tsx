import { Navigate, Outlet, useLocation } from 'react-router'
import { useSessionStore } from '@/stores/session-store'

export const CHANGE_PASSWORD_PATH = '/change-password'

export const RequireAuth = () => {
  const user = useSessionStore((state) => state.user)
  const { pathname } = useLocation()
  if (!user) return <Navigate to="/login" replace />
  if (user.mustChangePassword && pathname !== CHANGE_PASSWORD_PATH) {
    return <Navigate to={CHANGE_PASSWORD_PATH} replace />
  }
  if (!user.mustChangePassword && pathname === CHANGE_PASSWORD_PATH) {
    return <Navigate to="/projects" replace />
  }
  return <Outlet />
}

export const RequireSuperadmin = () => {
  const role = useSessionStore((state) => state.user?.role)
  if (role !== 'SUPERADMIN') return <Navigate to="/projects" replace />
  return <Outlet />
}
