// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Track } from '../types/model'

const blobs = new Map<string, Blob>()
vi.mock('../services/db/library', () => ({
  getFileBlob: vi.fn(async (key: string) => blobs.get(key)),
  getArtworkBlob: vi.fn(async () => undefined),
}))
vi.mock('../services/db/downloads', () => ({ downloadKey: (id: string) => `dl:${id}` }))

import { registerLossless, setStreamLossless } from '../lib/quality'
import { resolvePlayableUrl } from './resolveSource'

const lossless = { url: 'https://archive.org/download/i/a.flac', label: '24-bit FLAC' }

function track(withLossless: boolean, id = 'arc:i:a.mp3'): Track {
  return {
    id,
    source: 'archive',
    title: 'Aria',
    artist: 'Bach',
    durationSec: 60,
    addedAt: 0,
    archive: {
      itemId: 'i',
      fileName: 'a.mp3',
      audioUrl: 'https://archive.org/download/i/a.mp3',
      ...(withLossless && { lossless }),
    },
  }
}

beforeEach(() => {
  blobs.clear()
  localStorage.clear()
  // jsdom decodes nothing; a real browser answers 'probably' here.
  HTMLMediaElement.prototype.canPlayType = () => 'probably'
  URL.createObjectURL = () => 'blob:x'
})

describe('resolvePlayableUrl for archive tracks', () => {
  it('streams the MP3 unless lossless streaming is switched on', async () => {
    expect(await resolvePlayableUrl(track(true))).toEqual({
      url: 'https://archive.org/download/i/a.mp3',
      isObjectUrl: false,
    })
  })

  it('streams the FLAC when it is on, keeping the MP3 as the fallback', async () => {
    setStreamLossless(true)
    expect(await resolvePlayableUrl(track(true))).toEqual({
      url: lossless.url,
      isObjectUrl: false,
      quality: '24-bit FLAC',
      fallbackUrl: 'https://archive.org/download/i/a.mp3',
    })
  })

  it('stays on MP3 for a recording that has no lossless master', async () => {
    setStreamLossless(true)
    expect((await resolvePlayableUrl(track(false, 'arc:i:other.mp3'))).quality).toBeUndefined()
  })

  it('finds the master for a snapshot saved before the catalog carried it', async () => {
    setStreamLossless(true)
    registerLossless([track(true, 'arc:i:old.mp3')])
    const old = await resolvePlayableUrl(track(false, 'arc:i:old.mp3'))
    expect(old.url).toBe(lossless.url)
  })

  it('reports what a downloaded copy actually is, whatever the setting says', async () => {
    blobs.set('dl:arc:i:a.mp3', new Blob(['x'], { type: 'audio/mpeg' }))
    setStreamLossless(true)
    expect((await resolvePlayableUrl(track(true))).quality).toBeUndefined()

    blobs.set('dl:arc:i:a.mp3', new Blob(['x'], { type: 'audio/flac' }))
    setStreamLossless(false)
    expect(await resolvePlayableUrl(track(true))).toEqual({
      url: 'blob:x',
      isObjectUrl: true,
      quality: '24-bit FLAC',
    })
  })
})
