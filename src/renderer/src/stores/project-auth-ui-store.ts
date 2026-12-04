import { create } from 'zustand'

interface ProjectAuthUiState {
  popoverOpen: boolean
  openPopover: () => void
  closePopover: () => void
  togglePopover: () => void
}

export const useProjectAuthUi = create<ProjectAuthUiState>()((set) => ({
  popoverOpen: false,
  openPopover: () => set({ popoverOpen: true }),
  closePopover: () => set({ popoverOpen: false }),
  togglePopover: () => set((state) => ({ popoverOpen: !state.popoverOpen }))
}))
