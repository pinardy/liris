// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Track } from '../types/model'

vi.mock('./resolveSource', () => ({
  resolveArtworkUrl: vi.fn(async () => 'blob:art'),
}))
vi.mock('./playerStore', () => ({ usePlayerStore: { getState: () => ({}) } }))

import { updateMediaSession } from './mediaSession'

class FakeMetadata {
  title: string
  artist: string
  album: string
  artwork: { src: string }[]
  constructor(init: { title: string; artist: string; album: string; artwork: { src: string }[] }) {
    this.title = init.title
    this.artist = init.artist
    this.album = init.album
    this.artwork = init.artwork
  }
}

const session = {
  metadata: null as FakeMetadata | null,
  playbackState: 'none',
  setActionHandler: vi.fn(),
}

beforeEach(() => {
  session.metadata = null
  vi.stubGlobal('MediaMetadata', FakeMetadata)
  Object.defineProperty(navigator, 'mediaSession', { configurable: true, value: session })
  URL.revokeObjectURL = vi.fn()
})

function track(over: Partial<Track>): Track {
  return { id: 't', source: 'archive', title: 'II. Andante', artist: 'Nobody Known', durationSec: 60, addedAt: 0, ...over }
}

describe('updateMediaSession', () => {
  it('sets the metadata before returning, with nothing awaited', () => {
    updateMediaSession(track({ album: 'Symphony No. 5', artworkUrl: 'https://example.test/a.jpg' }))
    expect(session.metadata?.title).toBe('Symphony No. 5: II. Andante')
    expect(session.metadata?.artist).toBe('Nobody Known')
    expect(session.metadata?.artwork).toEqual([{ src: 'https://example.test/a.jpg' }])
  })

  it('shows an imported file at once and adds its stored artwork when read', async () => {
    updateMediaSession(track({ source: 'local', title: 'Track 1' }))
    expect(session.metadata?.title).toBe('Track 1')
    expect(session.metadata?.artwork).toEqual([])
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(session.metadata?.artwork).toEqual([{ src: 'blob:art' }])
  })

  it('drops artwork that arrives after the track has changed', async () => {
    updateMediaSession(track({ source: 'local', title: 'Track 1' }))
    updateMediaSession(track({ title: 'Next', artworkUrl: 'https://example.test/n.jpg' }))
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(session.metadata?.title).toBe('Next')
    expect(session.metadata?.artwork).toEqual([{ src: 'https://example.test/n.jpg' }])
  })
})
