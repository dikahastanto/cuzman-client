import { create } from 'zustand'
import type { AuthUser } from '@shared/types'

interface SessionState {
  user: AuthUser | null
  accessToken: string | null
  notice: string | null
  setSession: (user: AuthUser, accessToken: string) => void
  clearSession: (notice?: string | null) => void
  clearNotice: () => void
}

export const useSessionStore = create<SessionState>()((set) => ({
  user: null,
  accessToken: null,
  notice: null,
  setSession: (user, accessToken) => {
    window.api.setSessionUser(user.id)
    set({ user, accessToken, notice: null })
  },
  clearSession: (notice = null) => {
    window.api.setSessionUser(null)
    set({ user: null, accessToken: null, notice })
  },
  clearNotice: () => set({ notice: null })
}))
