import { isSameWork } from '../lib/classical'
import type { Track } from '../types/model'

export type RepeatMode = 'off' | 'all' | 'one'

/** Fisher–Yates. Returns a new array; does not mutate the input. */
export function shuffled<T>(items: T[]): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/**
 * The units shuffle moves around: a catalog work's movements stay together and
 * in order, everything else is a unit of one. Only catalog tracks group —
 * there `album` is the work, whereas an imported file's `album` is a whole
 * disc, and "shuffle" on one imported album must still shuffle its tracks.
 */
export function shuffleUnits(queue: Track[]): Track[][] {
  const units: Track[][] = []
  for (const track of queue) {
    const last = units[units.length - 1]
    if (last && track.source === 'archive' && isSameWork(last[last.length - 1], track)) {
      last.push(track)
    } else {
      units.push([track])
    }
  }
  return units
}

/**
 * Shuffle a queue by work: the work containing `currentIndex` comes first and
 * the rest follow in random order, each with its movements intact. Returns the
 * new queue and where the current track now sits in it (its place within its
 * own work — not always 0, since a work can be entered mid-way).
 */
export function shuffleQueue(
  queue: Track[],
  currentIndex: number,
): { queue: Track[]; index: number } {
  const units = shuffleUnits(queue)
  let offset = 0
  for (let u = 0; u < units.length; u++) {
    const unit = units[u]
    if (currentIndex >= offset && currentIndex < offset + unit.length) {
      const rest = units.filter((_, i) => i !== u)
      return { queue: [unit, ...shuffled(rest)].flat(), index: currentIndex - offset }
    }
    offset += unit.length
  }
  return { queue: shuffled(units).flat(), index: 0 }
}

/**
 * Next index to play, or null to stop.
 * `auto` = advance caused by track ending (vs. user pressing next).
 */
export function nextIndex(
  queueLength: number,
  currentIndex: number,
  repeat: RepeatMode,
  auto: boolean,
): number | null {
  if (queueLength === 0) return null
  if (auto && repeat === 'one') return currentIndex
  if (currentIndex + 1 < queueLength) return currentIndex + 1
  if (repeat === 'all') return 0
  return auto ? null : 0
}

export function prevIndex(queueLength: number, currentIndex: number, repeat: RepeatMode): number {
  if (currentIndex > 0) return currentIndex - 1
  return repeat === 'all' ? Math.max(0, queueLength - 1) : 0
}
