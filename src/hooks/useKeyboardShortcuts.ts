import { useEffect } from 'react'
import { useNavigate } from 'react-router'
import { useUiStore } from '../lib/uiStore'
import { PLAYBACK_RATES, usePlayerStore } from '../player/playerStore'

function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false
  return (
    el.tagName === 'INPUT' ||
    el.tagName === 'TEXTAREA' ||
    el.tagName === 'SELECT' ||
    el.isContentEditable
  )
}

/** Every binding, in display order — the help sheet renders from this. */
export const SHORTCUTS: { keys: string; action: string }[] = [
  { keys: 'Space', action: 'Play / pause' },
  { keys: '← / →', action: 'Seek 10 seconds back / forward' },
  { keys: '↑ / ↓', action: 'Volume up / down' },
  { keys: 'N / P', action: 'Next / previous track' },
  { keys: 'Shift+N / Shift+P', action: 'Next / previous work' },
  { keys: 'M', action: 'Mute' },
  { keys: 'S', action: 'Toggle shuffle' },
  { keys: 'R', action: 'Cycle repeat' },
  { keys: 'Q', action: 'Toggle queue' },
  { keys: ', / .', action: 'Playback slower / faster' },
  { keys: '/', action: 'Search' },
  { keys: '?', action: 'This help' },
]

/** Global shortcuts. */
export function useKeyboardShortcuts(): void {
  const navigate = useNavigate()

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (isTypingTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey) return
      // A modal surface owns the keyboard while it is open. (The queue panel
      // is deliberately not aria-modal, so Q and Space still work there.)
      if (document.querySelector('[aria-modal="true"]')) return

      // Key (not code) for the two layout-dependent ones.
      if (e.key === '?') {
        e.preventDefault()
        useUiStore.getState().toggleHelp()
        return
      }
      if (e.key === '/') {
        e.preventDefault()
        void navigate('/search')
        // The input autofocuses on mount only; focus explicitly for the
        // already-on-the-page case.
        requestAnimationFrame(() =>
          document.querySelector<HTMLInputElement>('input[type="search"]')?.focus(),
        )
        return
      }

      const state = usePlayerStore.getState()
      const hasTrack = state.currentIndex >= 0
      // The only shifted bindings: the same keys as track skip, one level up.
      if (e.shiftKey) {
        if (hasTrack && e.code === 'KeyN') state.nextWork()
        else if (hasTrack && e.code === 'KeyP') state.prevWork()
        return
      }
      switch (e.code) {
        case 'Space':
          e.preventDefault()
          state.togglePlay()
          break
        case 'ArrowRight':
          if (hasTrack) {
            e.preventDefault()
            state.seek(Math.min(state.positionSec + 10, state.durationSec))
          }
          break
        case 'ArrowLeft':
          if (hasTrack) {
            e.preventDefault()
            state.seek(Math.max(state.positionSec - 10, 0))
          }
          break
        case 'ArrowUp':
          if (hasTrack) {
            e.preventDefault()
            state.setVolume(state.volume + 0.05)
          }
          break
        case 'ArrowDown':
          if (hasTrack) {
            e.preventDefault()
            state.setVolume(state.volume - 0.05)
          }
          break
        case 'KeyN':
          if (hasTrack) state.next()
          break
        case 'KeyP':
          if (hasTrack) state.prev()
          break
        case 'KeyM':
          if (hasTrack) state.toggleMute()
          break
        case 'KeyS':
          state.toggleShuffle()
          break
        case 'KeyR':
          state.cycleRepeat()
          break
        case 'KeyQ':
          if (hasTrack) useUiStore.getState().toggleQueue()
          break
        case 'Comma':
        case 'Period': {
          if (!hasTrack) break
          const idx = PLAYBACK_RATES.indexOf(state.playbackRate)
          // An off-list rate falls back to the nearest step via 1×'s position.
          const cur = idx >= 0 ? idx : PLAYBACK_RATES.indexOf(1)
          const nextIdx = Math.min(
            PLAYBACK_RATES.length - 1,
            Math.max(0, cur + (e.code === 'Period' ? 1 : -1)),
          )
          state.setPlaybackRate(PLAYBACK_RATES[nextIdx])
          break
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [navigate])
}
