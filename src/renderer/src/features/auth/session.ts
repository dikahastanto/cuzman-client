import { queryClient } from '@/lib/query-client'
import { useSessionStore } from '@/stores/session-store'
import type { AuthUser } from '@shared/types'

export const SESSION_EXPIRED_NOTICE = 'Sesi berakhir, silakan login lagi'

const LAST_PATH_KEY = 'cuzman-last-path'

export const startSession = async (user: AuthUser, token: string) => {
  await window.api.saveToken(token)
  useSessionStore.getState().setSession(user, token)
}

export const endSession = async (notice: string | null = null) => {
  useSessionStore.getState().clearSession(notice)
  queryClient.clear()
  await window.api.clearToken()
}

export const rememberPath = (path: string) => {
  if (path !== '/login' && useSessionStore.getState().user)
    localStorage.setItem(LAST_PATH_KEY, path)
}

export const lastPath = () => localStorage.getItem(LAST_PATH_KEY) ?? '/projects'
