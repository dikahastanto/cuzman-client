import { ApiError, errorMessage } from '@/api/client'
import { fetchMe } from '@/api/auth'
import { useSessionStore } from '@/stores/session-store'

export type RestoreResult =
  { status: 'authenticated' } | { status: 'anonymous' } | { status: 'unreachable'; message: string }

export const restoreSession = async (): Promise<RestoreResult> => {
  const token = await window.api.getToken()
  if (!token) return { status: 'anonymous' }

  try {
    const me = await fetchMe(token)
    if (me.token) await window.api.saveToken(me.token)
    useSessionStore.getState().setSession(me.user, me.token ?? token)
    return { status: 'authenticated' }
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      await window.api.clearToken()
      return { status: 'anonymous' }
    }
    return {
      status: 'unreachable',
      message:
        error instanceof ApiError && error.status === 0
          ? 'Server tidak merespons atau komputer sedang offline'
          : `Server tidak bisa memulihkan sesi: ${errorMessage(error)}`
    }
  }
}
