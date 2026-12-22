import { create } from 'zustand'

/**
 * App-level UI surfaces that more than one component needs to open: the
 * shortcuts sheet (Sidebar, Settings, the '?' key) and the queue panel
 * (PlayerBar, the 'Q' key). A store instead of prop drilling or an event bus,
 * so any caller can read and set them directly. The now-playing sheet is here
 * too: the toaster has to know when it is up, to stay clear of its transport.
 */
interface UiState {
  helpOpen: boolean
  queueOpen: boolean
  nowPlayingOpen: boolean
  setHelpOpen: (open: boolean) => void
  toggleHelp: () => void
  setQueueOpen: (open: boolean) => void
  toggleQueue: () => void
  setNowPlayingOpen: (open: boolean) => void
}

export const useUiStore = create<UiState>((set) => ({
  helpOpen: false,
  queueOpen: false,
  nowPlayingOpen: false,
  setHelpOpen: (helpOpen) => set({ helpOpen }),
  toggleHelp: () => set((s) => ({ helpOpen: !s.helpOpen })),
  setQueueOpen: (queueOpen) => set({ queueOpen }),
  toggleQueue: () => set((s) => ({ queueOpen: !s.queueOpen })),
  setNowPlayingOpen: (nowPlayingOpen) => set({ nowPlayingOpen }),
}))
