// @vitest-environment jsdom
import { beforeAll, describe, expect, it, vi } from 'vitest'
import type { Track } from '../types/model'

vi.mock('../lib/platform', () => ({ isIOS: true }))
vi.mock('./resolveSource', () => ({
  resolvePlayableUrl: vi.fn(async (track: Track) => ({
    url: `https://example.test/${track.id}.mp3`,
    isObjectUrl: false,
  })),
  resolveArtworkUrl: vi.fn(async () => undefined),
}))
vi.mock('../services/db/recents', () => ({ recordPlay: vi.fn(async () => {}) }))

import { getMainElements } from './audioEngine'
import { usePlayerStore } from './playerStore'

function track(id: string): Track {
  return { id, source: 'archive', title: id, artist: 'Composer', album: 'Work', durationSec: 100, addedAt: 0 }
}

const play = vi.fn(async () => {})
const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

beforeAll(() => {
  // jsdom implements none of these.
  HTMLMediaElement.prototype.play = play
  HTMLMediaElement.prototype.pause = () => {}
  HTMLMediaElement.prototype.load = () => {}
  // Past the engine's position-write throttle from the first event.
  vi.spyOn(performance, 'now').mockReturnValue(60_000)
})

/** Put the element 5s from the end of a 100s track and tick it. */
function nearEnd(el: HTMLAudioElement) {
  Object.defineProperty(el, 'duration', { configurable: true, value: 100 })
  Object.defineProperty(el, 'currentTime', { configurable: true, writable: true, value: 95 })
  el.dispatchEvent(new Event('timeupdate'))
}

describe('auto-advance on iOS: one element, advanced in place', () => {
  it('starts the next track in the same task as the ended event', async () => {
    const [first, second] = getMainElements()
    usePlayerStore.getState().playQueue([track('a'), track('b')], 0)
    await flush()
    expect(first.src).toContain('a.mp3')

    nearEnd(first)
    await flush()
    // Resolved ahead of time, but never loaded into the other element.
    expect(second.getAttribute('src')).toBeNull()

    play.mockClear()
    first.dispatchEvent(new Event('ended'))
    // No awaits allowed between 'ended' and play(): a locked phone suspends
    // a page that has gone quiet.
    expect(first.src).toContain('b.mp3')
    expect(play).toHaveBeenCalledTimes(1)
    expect(play.mock.contexts[0]).toBe(first)
    expect(second.getAttribute('src')).toBeNull()
    expect(usePlayerStore.getState().currentIndex).toBe(1)
  })
})
