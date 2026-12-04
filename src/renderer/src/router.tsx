import { createHashRouter, Navigate } from 'react-router'
import { LoginPage } from '@/features/auth/login-page'
import { CHANGE_PASSWORD_PATH, RequireAuth, RequireSuperadmin } from '@/features/auth/require-auth'
import { ChangePasswordPage } from '@/features/account/change-password-page'
import { ProjectsPage } from '@/features/projects/projects-page'
import { WorkspacePage } from '@/features/workspace/workspace-page'
import { ProjectSettingsPage } from '@/features/members/project-settings-page'
import { AdminUsersPage } from '@/features/admin/admin-users-page'

export const router = createHashRouter([
  { path: '/login', element: <LoginPage /> },
  {
    element: <RequireAuth />,
    children: [
      { path: '/', element: <Navigate to="/projects" replace /> },
      { path: CHANGE_PASSWORD_PATH, element: <ChangePasswordPage /> },
      { path: '/projects', element: <ProjectsPage /> },
      { path: '/projects/:projectId', element: <WorkspacePage /> },
      { path: '/projects/:projectId/settings', element: <ProjectSettingsPage /> },
      {
        element: <RequireSuperadmin />,
        children: [{ path: '/admin/users', element: <AdminUsersPage /> }]
      },
      { path: '*', element: <Navigate to="/projects" replace /> }
    ]
  }
])
