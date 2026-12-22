import { describe, expect, it } from 'vitest'
import { archiveTrackInfo, mp3Files } from './api'

// Shapes copied from archive.org/metadata responses for the real items.
const files = [
  { name: 'b/02 Variatio.mp3', format: 'VBR MP3', original: 'b/02 Variatio.flac' },
  { name: 'b/02 Variatio.flac', format: '24bit Flac' },
  { name: 'b/01 Aria.mp3', format: 'VBR MP3', original: 'b/01 Aria.flac' },
  { name: 'b/01 Aria.flac', format: 'Flac' },
  { name: 'b/01 Aria.ogg', format: 'Ogg Vorbis', original: 'b/01 Aria.flac' },
  // Chopin collection: the master is Apple Lossless, which only Safari plays.
  { name: 'Ballade.mp3', format: 'VBR MP3', original: 'Ballade.m4a' },
  { name: 'Ballade.m4a', format: 'Apple Lossless Audio' },
  // An MP3 that was itself the upload has no master at all.
  { name: 'z upload.mp3', format: 'VBR MP3' },
]

describe('mp3Files', () => {
  const result = mp3Files('item', files)
  const named = (name: string) => result.find((f) => f.name === name)

  it('keeps only the MP3s, movements in order', () => {
    expect(result.map((f) => f.name).sort()).toEqual([
      'Ballade.mp3',
      'b/01 Aria.mp3',
      'b/02 Variatio.mp3',
      'z upload.mp3',
    ])
    expect(result.indexOf(named('b/01 Aria.mp3')!)).toBeLessThan(
      result.indexOf(named('b/02 Variatio.mp3')!),
    )
  })

  it('pairs each MP3 with the FLAC it was encoded from', () => {
    expect(named('b/01 Aria.mp3')?.lossless).toEqual({
      url: 'https://archive.org/download/item/b/01%20Aria.flac',
      label: 'FLAC',
    })
    expect(named('b/02 Variatio.mp3')?.lossless?.label).toBe('24-bit FLAC')
  })

  it('offers no lossless source for ALAC masters or original MP3s', () => {
    expect(named('Ballade.mp3')).toBeDefined()
    expect(named('Ballade.mp3')?.lossless).toBeUndefined()
    expect(named('z upload.mp3')?.lossless).toBeUndefined()
  })
})

describe('archiveTrackInfo', () => {
  it('omits the lossless key entirely when there is none', () => {
    expect(archiveTrackInfo('item', { name: 'a.mp3' })).toEqual({
      itemId: 'item',
      fileName: 'a.mp3',
      audioUrl: 'https://archive.org/download/item/a.mp3',
    })
  })
})
