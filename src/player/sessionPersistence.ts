import { db } from '../services/db/db'
import { ensureMediaHandlers, setPlaybackState, updateMediaSession } from './mediaSession'
import { usePlayerStore, type PersistedSession, type PlayerState } from './playerStore'

/**
 * Resume where you left off: the queue, current track and position are
 * snapshotted into the `cache` table and restored (paused) on the next boot.
 * Movements are long — losing a 20-minute position to a reload hurts.
 *
 * Two rows, because they change at very different rates: the queue (which
 * can be a 145-track collection) is written only when it changes, and the
 * playhead, written every few seconds during playback, is a few bytes in its
 * own row instead of a reason to re-serialize the whole queue.
 *
 * Everything here is best-effort: persistence failing must never affect
 * playback, so every Dexie call swallows its errors.
 */

/** Unchanged key: sessions saved before the split still restore. */
const SESSION_KEY = 'player-session-v1'
const POSITION_KEY = 'player-position-v1'

/** Position-only changes are throttled; structural changes save immediately. */
const POSITION_WRITE_MS = 5_000

/** The playhead, tagged with the track it belongs to so a position saved for
 *  one track is never applied to another. */
export interface PersistedPosition {
  trackId: string
  positionSec: number
}

/**
 * The session to restore: the queue row, with the playhead from the position
 * row when that was saved for the same current track (it is newer — the
 * queue row only records the position at its last structural change).
 */
export function mergeRestored(
  session: PersistedSession,
  position: PersistedPosition | undefined,
): PersistedSession {
  const current = session.queue[session.currentIndex]
  if (!current || !position || position.trackId !== current.id) return session
  if (!Number.isFinite(position.positionSec) || position.positionSec < 0) return session
  return { ...session, positionSec: position.positionSec }
}

function snapshot(s: PlayerState): PersistedSession {
  return {
    queue: s.queue,
    currentIndex: s.currentIndex,
    originalQueue: s.originalQueue,
    positionSec: s.positionSec,
    shuffle: s.shuffle,
    repeat: s.repeat,
    radioMode: s.radioMode,
  }
}

/** The whole session: on queue, index, shuffle or repeat changes. */
async function persistSession(s: PlayerState): Promise<void> {
  try {
    if (s.queue.length === 0) {
      await db.cache.bulkDelete([SESSION_KEY, POSITION_KEY])
      return
    }
    await db.cache.put({ key: SESSION_KEY, value: snapshot(s), savedAt: Date.now() })
    await persistPosition(s)
  } catch {
    // Quota errors etc. — resume is an optimisation, never a failure.
  }
}

/** Just the playhead: the steady-state write during playback. */
async function persistPosition(s: PlayerState): Promise<void> {
  const track = s.queue[s.currentIndex]
  if (!track) return
  try {
    const value: PersistedPosition = { trackId: track.id, positionSec: s.positionSec }
    await db.cache.put({ key: POSITION_KEY, value, savedAt: Date.now() })
  } catch {
    // As above: never a failure.
  }
}

function looksLikePosition(value: unknown): value is PersistedPosition {
  const v = value as PersistedPosition | undefined
  return Boolean(v && typeof v.trackId === 'string' && typeof v.positionSec === 'number')
}

function looksLikeSession(value: unknown): value is PersistedSession {
  const v = value as PersistedSession | undefined
  return Boolean(v && Array.isArray(v.queue) && typeof v.currentIndex === 'number')
}

/** Restore the previous session, then keep persisting this one. */
export async function initSessionPersistence(): Promise<void> {
  try {
    const [row, positionRow] = await db.cache.bulkGet([SESSION_KEY, POSITION_KEY])
    if (row && looksLikeSession(row.value) && row.value.queue.length > 0) {
      const position = looksLikePosition(positionRow?.value) ? positionRow.value : undefined
      usePlayerStore.getState().restoreSession(mergeRestored(row.value, position))
      // Put the restored track on the lock screen straight away, paused, with
      // working media keys — before this the controls were dead until the
      // user had already pressed play in the app.
      const restored = usePlayerStore.getState()
      const track = restored.queue[restored.currentIndex]
      if (track) {
        ensureMediaHandlers()
        setPlaybackState('paused')
        void updateMediaSession(track)
      }
    }
  } catch {
    // No session to restore; start fresh.
  }

  let lastPositionWrite = 0
  usePlayerStore.subscribe((s, prev) => {
    const structural =
      s.queue !== prev.queue ||
      s.currentIndex !== prev.currentIndex ||
      s.repeat !== prev.repeat ||
      s.shuffle !== prev.shuffle ||
      s.radioMode !== prev.radioMode
    if (structural) {
      lastPositionWrite = Date.now()
      void persistSession(s)
      return
    }
    if (s.positionSec !== prev.positionSec && Date.now() - lastPositionWrite > POSITION_WRITE_MS) {
      lastPositionWrite = Date.now()
      void persistPosition(s)
    }
  })

  // Final flush so at most a moment of position is lost on tab close. The
  // queue row is already current: structural changes are saved immediately.
  window.addEventListener('pagehide', () => {
    void persistPosition(usePlayerStore.getState())
  })
}
