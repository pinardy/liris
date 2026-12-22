import { create } from 'zustand'
import { recordPlay } from '../services/db/recents'
import { workSlice } from '../lib/classical'
import type { Track } from '../types/model'
import * as engine from './audioEngine'
import { nextIndex, prevIndex, shuffled, shuffleQueue, type RepeatMode } from './queue'

const VOLUME_KEY = 'player-volume'

/** The selectable playback speeds, slow practice through brisk review. */
export const PLAYBACK_RATES = [0.5, 0.6, 0.7, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5]

function initialVolume(): number {
  const raw = localStorage.getItem(VOLUME_KEY)
  const v = raw === null ? 1 : Number(raw)
  return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 1
}

/** What survives a reload: the queue and where in it the listener was.
 *  Volume/EQ persist separately; sleep timers deliberately do not survive. */
export interface PersistedSession {
  queue: Track[]
  currentIndex: number
  originalQueue: Track[] | null
  positionSec: number
  shuffle: boolean
  repeat: RepeatMode
  radioMode: boolean
}

/**
 * The one active sleep timer, if any: a wall-clock deadline, the end of the
 * current track, or the end of the current WORK (after the last movement whose
 * album/artist match the playing track's — the natural unit for classical).
 */
export type SleepTimer =
  | { kind: 'at'; endsAt: number }
  | { kind: 'track-end' }
  | { kind: 'work-end' }

export type SleepTimerOption = number | 'track-end' | 'work-end' | null

export interface PlayerState {
  queue: Track[]
  currentIndex: number
  /** Non-null while shuffle is on: the pre-shuffle queue, for restoring order. */
  originalQueue: Track[] | null
  isPlaying: boolean
  /** True from the moment a load starts until audio is actually rolling, and
   *  again while the element rebuffers mid-track ('waiting'). Drives the
   *  spinner on the play button — without it a cold stream looks dead. */
  isLoading: boolean
  positionSec: number
  durationSec: number
  /** End (in seconds) of the buffered range around the playhead. */
  bufferedSec: number
  /** 'FLAC' / '24-bit FLAC' while the loaded source is lossless, else null. */
  audioQuality: string | null
  volume: number
  muted: boolean
  shuffle: boolean
  repeat: RepeatMode
  sleepTimer: SleepTimer | null
  /** True while the queue was built by startRadio (cleared by other plays). */
  radioMode: boolean
  /** Playback speed, 1 = normal. Session-only on purpose: a stale 0.7×
   *  greeting the next session would be a trap. Radio always plays at 1×. */
  playbackRate: number
  /** Keep pitch constant while changing speed (off = turntable-style). */
  preservePitch: boolean
  /** True between restoring a saved session and playback actually starting.
   *  While set, positionSec is a *pending* resume point the engine has not
   *  loaded yet — the UI labels it as a resume, and seek() must not hand it
   *  to an empty audio element. */
  restoredFromSession: boolean

  playQueue: (tracks: Track[], startIndex?: number) => void
  playTrack: (track: Track) => void
  /** Play a single track starting at a saved position (bookmarks). */
  playTrackFrom: (track: Track, positionSec: number) => void
  /**
   * Radio mode: shuffle GROUPS of tracks (whole works — a symphony is never
   * split mid-radio) into one queue and loop it endlessly. Turns repeat to
   * 'all' (that's what makes it endless) and leaves the shuffle toggle off:
   * the order is already random, and the toggle would only reshuffle it.
   */
  startRadio: (groups: Track[][]) => void
  togglePlay: () => void
  next: (auto?: boolean) => void
  prev: () => void
  /**
   * Skip the rest of the current work: jump to the first movement of the next
   * one in the queue (wrapping to the top, like a manual `next`). With single
   * tracks this is just `next`.
   */
  nextWork: () => void
  /**
   * Back to the first movement of the current work — or, when already at its
   * very start, to the first movement of the work before it.
   */
  prevWork: () => void
  seek: (sec: number) => void
  setVolume: (v: number) => void
  toggleMute: () => void
  setPlaybackRate: (rate: number) => void
  togglePreservePitch: () => void
  toggleShuffle: () => void
  cycleRepeat: () => void
  addToQueue: (track: Track) => void
  /** Insert a track right after the currently playing one. */
  playNext: (track: Track) => void
  removeFromQueue: (index: number) => void
  /** Empty the queue and stop playback. */
  clearQueue: () => void
  playFromQueue: (index: number) => void
  /**
   * Advance to `index` when the audio engine has ALREADY started that track
   * (during a crossfade the standby element is overlapping the outgoing one).
   * Updates the visible track + recents without re-loading audio.
   */
  crossfadeAdvance: (index: number) => void
  moveInQueue: (from: number, to: number) => void
  /**
   * Apply a persisted session on boot: the queue and position come back
   * paused; the engine only loads audio when the user actually hits play.
   * No-ops if playback already started (the restore read is async).
   */
  restoreSession: (saved: PersistedSession) => void
  /** minutes, 'track-end', 'work-end', or null to cancel. */
  setSleepTimer: (option: SleepTimerOption) => void
  /**
   * Wall-clock check for timer expiry. Mobile browsers throttle background
   * timers heavily, so setTimeout alone can fire minutes late — the engine
   * also calls this on every timeupdate and when the app returns to the
   * foreground.
   */
  checkSleepTimer: () => void
}

/** Fire-and-forget: a failed history write must never break playback. */
function recordPlayLazy(track: Track) {
  recordPlay(track).catch(() => {})
}

let sleepTimeout: ReturnType<typeof setTimeout> | null = null

/** The sleep timer's final seconds ramp the volume down instead of cutting
 *  off mid-phrase. Driven by checkSleepTimer, which media events keep calling
 *  even when background timers are throttled. */
const SLEEP_FADE_MS = 20_000

export const usePlayerStore = create<PlayerState>((set, get) => {
  function startTrack(index: number) {
    const track = get().queue[index]
    if (!track) return
    set({
      currentIndex: index,
      positionSec: 0,
      durationSec: track.durationSec,
      restoredFromSession: false,
    })
    engine.loadAndPlay(track)
    recordPlayLazy(track)
  }

  /** Keep the pre-shuffle `originalQueue` in step with a queue mutation, so
   *  turning shuffle off later restores an order that includes the change.
   *  No-op when shuffle is off (there's no mirror to maintain). */
  function updateOriginalQueue(update: (original: Track[]) => Track[]) {
    const { originalQueue } = get()
    if (originalQueue) set({ originalQueue: update(originalQueue) })
  }

  return {
    queue: [],
    currentIndex: -1,
    originalQueue: null,
    isPlaying: false,
    isLoading: false,
    positionSec: 0,
    durationSec: 0,
    bufferedSec: 0,
    audioQuality: null,
    volume: initialVolume(),
    muted: false,
    shuffle: false,
    repeat: 'off',
    sleepTimer: null,
    radioMode: false,
    playbackRate: 1,
    preservePitch: true,
    restoredFromSession: false,

    playQueue: (tracks, startIndex = 0) => {
      if (tracks.length === 0) return
      set({ radioMode: false })
      const { shuffle } = get()
      if (shuffle) {
        // Shuffle moves whole works: the chosen one leads, entered at the
        // movement that was tapped.
        const { queue, index } = shuffleQueue(tracks, startIndex)
        set({ queue, originalQueue: tracks })
        startTrack(index)
      } else {
        set({ queue: tracks, originalQueue: null })
        startTrack(startIndex)
      }
    },

    playTrack: (track) => get().playQueue([track], 0),

    playTrackFrom: (track, positionSec) => {
      set({
        radioMode: false,
        queue: [track],
        originalQueue: null,
        currentIndex: 0,
        positionSec,
        durationSec: track.durationSec,
      })
      // Seek once playback is actually rolling — before that the element may
      // not have metadata and the position wouldn't stick.
      void engine.loadAndPlay(track).then(() => {
        if (positionSec > 1) engine.seek(positionSec)
      })
      recordPlayLazy(track)
    },

    startRadio: (groups) => {
      const queue = shuffled(groups.filter((g) => g.length > 0)).flat()
      if (queue.length === 0) return
      set({
        queue,
        originalQueue: null,
        shuffle: false,
        repeat: 'all',
        radioMode: true,
      })
      startTrack(0)
    },

    togglePlay: () => {
      const { isPlaying, queue, currentIndex, positionSec } = get()
      const track = queue[currentIndex]
      if (!track) return
      if (isPlaying) {
        engine.pause()
        return
      }
      // After a session restore (or removing the paused row) the engine may
      // hold a different track than the store points at — load the right one
      // and pick up at the saved position instead of resuming a stale element.
      if (engine.loadedTrackId() !== track.id) {
        const resumeAt = positionSec
        set({ restoredFromSession: false })
        void engine.loadAndPlay(track).then(() => {
          if (resumeAt > 1 && !track.id.startsWith('radio:')) engine.seek(resumeAt)
        })
        return
      }
      engine.play()
    },

    next: (auto = false) => {
      const { queue, currentIndex, repeat } = get()
      const idx = nextIndex(queue.length, currentIndex, repeat, auto)
      if (idx === null) {
        engine.pause()
        set({ isPlaying: false, positionSec: 0 })
        return
      }
      startTrack(idx)
    },

    prev: () => {
      const { queue, currentIndex, positionSec, repeat } = get()
      if (positionSec > 3 || queue.length <= 1) {
        // Through the store, not the engine: on a restored-but-unloaded track
        // the element has no media and would report 0 back regardless.
        get().seek(0)
        return
      }
      startTrack(prevIndex(queue.length, currentIndex, repeat))
    },

    nextWork: () => {
      const { queue, currentIndex } = get()
      if (queue.length === 0) return
      const { end } = workSlice(queue, currentIndex)
      startTrack(end < queue.length ? end : 0)
    },

    prevWork: () => {
      const { queue, currentIndex, positionSec, repeat } = get()
      if (queue.length === 0) return
      const { start } = workSlice(queue, currentIndex)
      // Mid-work, "previous" means the top of this work, as `prev` means the
      // top of this track.
      if (currentIndex > start || positionSec > 3) {
        startTrack(start)
        return
      }
      if (start > 0) {
        startTrack(workSlice(queue, start - 1).start)
        return
      }
      if (repeat === 'all' && queue.length > 1) {
        startTrack(workSlice(queue, queue.length - 1).start)
        return
      }
      get().seek(0)
    },

    seek: (sec) => {
      const { queue, currentIndex, durationSec } = get()
      const track = queue[currentIndex]
      // Before the engine holds this track (a restored session the user
      // hasn't played yet) the element has no media: setting currentTime on
      // it clamps to 0 and would write that 0 back as the resume point —
      // silently destroying the saved position. Move the pending position
      // instead; togglePlay seeks there once the track is loaded.
      if (track && engine.loadedTrackId() !== track.id) {
        const max = durationSec > 0 ? durationSec : sec
        set({ positionSec: Math.min(Math.max(0, sec), max) })
        return
      }
      engine.seek(sec)
    },

    setVolume: (v) => {
      const clamped = Math.min(1, Math.max(0, v))
      localStorage.setItem(VOLUME_KEY, String(clamped))
      set({ volume: clamped, muted: false })
      engine.setVolume(clamped, false)
    },

    setPlaybackRate: (rate) => {
      const clamped = Math.min(2, Math.max(0.25, rate))
      set({ playbackRate: clamped })
      engine.setPlaybackRate(clamped, get().preservePitch)
    },

    togglePreservePitch: () => {
      const preservePitch = !get().preservePitch
      set({ preservePitch })
      engine.setPlaybackRate(get().playbackRate, preservePitch)
    },

    toggleMute: () => {
      const muted = !get().muted
      set({ muted })
      engine.setVolume(get().volume, muted)
    },

    toggleShuffle: () => {
      const { shuffle, queue, currentIndex, originalQueue } = get()
      if (queue.length === 0) {
        set({ shuffle: !shuffle })
        return
      }
      const current = queue[currentIndex]
      if (!shuffle) {
        const next = shuffleQueue(queue, currentIndex)
        set({
          shuffle: true,
          originalQueue: queue,
          queue: next.queue,
          currentIndex: next.index,
        })
      } else {
        const restored = originalQueue ?? queue
        const idx = current ? restored.findIndex((t) => t.id === current.id) : 0
        set({
          shuffle: false,
          originalQueue: null,
          queue: restored,
          currentIndex: Math.max(0, idx),
        })
      }
    },

    cycleRepeat: () => {
      const order: RepeatMode[] = ['off', 'all', 'one']
      const { repeat } = get()
      set({ repeat: order[(order.indexOf(repeat) + 1) % order.length] })
    },

    playNext: (track) => {
      const { queue, currentIndex } = get()
      if (queue.length === 0) {
        get().playQueue([track], 0)
        return
      }
      const newQueue = [...queue]
      newQueue.splice(currentIndex + 1, 0, track)
      set({ queue: newQueue })
      // Keep the un-shuffled order in sync so un-shuffle doesn't lose it.
      const current = queue[currentIndex]
      updateOriginalQueue((original) => {
        const idx = current ? original.findIndex((t) => t.id === current.id) : -1
        const next = [...original]
        next.splice(idx + 1, 0, track)
        return next
      })
    },

    addToQueue: (track) => {
      const { queue } = get()
      if (queue.length === 0) {
        get().playQueue([track], 0)
        return
      }
      set({ queue: [...queue, track] })
      // Keep the un-shuffled order in sync so un-shuffle doesn't lose the addition.
      updateOriginalQueue((original) => [...original, track])
    },

    removeFromQueue: (index) => {
      const { queue, currentIndex, isPlaying } = get()
      const removed = queue[index]
      if (!removed) return
      const newQueue = queue.filter((_, i) => i !== index)
      // Keep the un-shuffled order in sync (drop one occurrence of this track).
      updateOriginalQueue((original) => {
        const oi = original.findIndex((t) => t.id === removed.id)
        return oi >= 0 ? original.filter((_, i) => i !== oi) : original
      })
      if (index !== currentIndex) {
        set({
          queue: newQueue,
          currentIndex: index < currentIndex ? currentIndex - 1 : currentIndex,
        })
        return
      }
      // Removing the playing row: hand off to whichever track slides in.
      if (newQueue.length === 0) {
        get().clearQueue()
        return
      }
      const idx = Math.min(index, newQueue.length - 1)
      set({ queue: newQueue })
      if (isPlaying) {
        startTrack(idx)
      } else {
        // Stay paused; togglePlay notices the engine holds the removed track
        // and loads this one on resume.
        set({ currentIndex: idx, positionSec: 0, durationSec: newQueue[idx].durationSec })
      }
    },

    clearQueue: () => {
      // Full teardown, not just a pause: drops the loaded track and clears the
      // lock screen, which would otherwise keep showing the emptied queue.
      engine.stop()
      set({
        queue: [],
        currentIndex: -1,
        originalQueue: null,
        isPlaying: false,
        isLoading: false,
        positionSec: 0,
        durationSec: 0,
        bufferedSec: 0,
        radioMode: false,
      })
    },

    playFromQueue: (index) => startTrack(index),

    crossfadeAdvance: (index) => {
      const track = get().queue[index]
      if (!track) return
      set({ currentIndex: index, positionSec: 0, durationSec: track.durationSec })
      recordPlayLazy(track)
    },

    restoreSession: (saved) => {
      const { queue, currentIndex } = get()
      if (queue.length > 0 || currentIndex >= 0) return
      const track = saved.queue[saved.currentIndex]
      if (!track) return
      set({
        queue: saved.queue,
        currentIndex: saved.currentIndex,
        originalQueue: saved.originalQueue,
        shuffle: saved.shuffle,
        repeat: saved.repeat,
        radioMode: saved.radioMode,
        positionSec: saved.positionSec,
        durationSec: track.durationSec,
        restoredFromSession: saved.positionSec > 1,
      })
    },

    moveInQueue: (from, to) => {
      const { queue, currentIndex } = get()
      if (
        from === to ||
        from < 0 ||
        to < 0 ||
        from >= queue.length ||
        to >= queue.length
      )
        return
      const newQueue = [...queue]
      const [moved] = newQueue.splice(from, 1)
      newQueue.splice(to, 0, moved)
      let idx = currentIndex
      if (from === currentIndex) idx = to
      else if (from < currentIndex && to >= currentIndex) idx = currentIndex - 1
      else if (from > currentIndex && to <= currentIndex) idx = currentIndex + 1
      set({ queue: newQueue, currentIndex: idx })
    },

    setSleepTimer: (option) => {
      if (sleepTimeout) {
        clearTimeout(sleepTimeout)
        sleepTimeout = null
      }
      // A new (or cancelled) timer undoes any fade already in progress.
      engine.setSleepFade(1)
      if (typeof option !== 'number') {
        set({ sleepTimer: option === null ? null : { kind: option } })
        return
      }
      set({ sleepTimer: { kind: 'at', endsAt: Date.now() + option * 60_000 } })
      sleepTimeout = setTimeout(() => {
        sleepTimeout = null
        get().checkSleepTimer()
      }, option * 60_000)
    },

    checkSleepTimer: () => {
      const { sleepTimer } = get()
      if (sleepTimer?.kind !== 'at') return
      const remaining = sleepTimer.endsAt - Date.now()
      if (remaining > SLEEP_FADE_MS) return
      if (remaining > 0) {
        engine.setSleepFade(remaining / SLEEP_FADE_MS)
        return
      }
      if (sleepTimeout) {
        clearTimeout(sleepTimeout)
        sleepTimeout = null
      }
      engine.pause()
      // Restore full volume once paused, so a later resume isn't silent.
      engine.setSleepFade(1)
      set({ sleepTimer: null })
    },
  }
})

/** Selector for the currently playing track. */
export const selectCurrentTrack = (s: PlayerState): Track | undefined =>
  s.queue[s.currentIndex]
