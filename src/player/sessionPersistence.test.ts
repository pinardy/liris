import { describe, expect, it, vi } from 'vitest'
import type { Track } from '../types/model'

// The module wires itself to Dexie and the player store; only the pure
// restore merge is under test here.
vi.mock('../services/db/db', () => ({ db: {} }))
vi.mock('./mediaSession', () => ({}))
vi.mock('./playerStore', () => ({ usePlayerStore: {} }))

import { mergeRestored } from './sessionPersistence'

const t = (id: string): Track => ({
  id,
  source: 'archive',
  title: id,
  artist: 'x',
  durationSec: 600,
  addedAt: 0,
})

const session = {
  queue: [t('a'), t('b')],
  currentIndex: 1,
  originalQueue: null,
  positionSec: 12,
  shuffle: false,
  repeat: 'off' as const,
  radioMode: false,
}

describe('mergeRestored', () => {
  it('takes the newer playhead when it belongs to the current track', () => {
    expect(mergeRestored(session, { trackId: 'b', positionSec: 342 }).positionSec).toBe(342)
  })

  it('ignores a playhead saved for a different track', () => {
    expect(mergeRestored(session, { trackId: 'a', positionSec: 342 }).positionSec).toBe(12)
  })

  it('restores sessions saved before the split, which have no position row', () => {
    expect(mergeRestored(session, undefined)).toBe(session)
  })

  it('rejects a corrupt position', () => {
    expect(mergeRestored(session, { trackId: 'b', positionSec: -1 }).positionSec).toBe(12)
    expect(mergeRestored(session, { trackId: 'b', positionSec: NaN }).positionSec).toBe(12)
  })
})
