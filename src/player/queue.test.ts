import { describe, expect, it } from 'vitest'
import type { Track } from '../types/model'
import { nextIndex, prevIndex, shuffleQueue, shuffleUnits, shuffled } from './queue'

function track(id: string, album?: string, source: Track['source'] = 'archive'): Track {
  return {
    id,
    source,
    title: id,
    artist: 'Composer',
    album,
    durationSec: 60,
    addedAt: 0,
  }
}

describe('nextIndex', () => {
  it('advances through the queue', () => {
    expect(nextIndex(5, 2, 'off', true)).toBe(3)
  })

  it('stops at the end on auto-advance with repeat off', () => {
    expect(nextIndex(5, 4, 'off', true)).toBeNull()
  })

  it('wraps to the start on manual next at the end', () => {
    expect(nextIndex(5, 4, 'off', false)).toBe(0)
  })

  it('wraps on auto-advance with repeat all', () => {
    expect(nextIndex(5, 4, 'all', true)).toBe(0)
  })

  it('repeats the same track on auto-advance with repeat one', () => {
    expect(nextIndex(5, 2, 'one', true)).toBe(2)
  })

  it('lets manual next escape repeat one', () => {
    expect(nextIndex(5, 2, 'one', false)).toBe(3)
  })

  it('returns null for an empty queue', () => {
    expect(nextIndex(0, -1, 'all', true)).toBeNull()
  })
})

describe('prevIndex', () => {
  it('steps back', () => {
    expect(prevIndex(5, 3, 'off')).toBe(2)
  })

  it('stays at the start with repeat off', () => {
    expect(prevIndex(5, 0, 'off')).toBe(0)
  })

  it('wraps to the end with repeat all', () => {
    expect(prevIndex(5, 0, 'all')).toBe(4)
  })
})

describe('shuffleQueue', () => {
  const queue = ['a', 'b', 'c', 'd', 'e'].map((id) => track(id))

  it('puts the current track first', () => {
    const result = shuffleQueue(queue, 2)
    expect(result.queue[0].id).toBe('c')
    expect(result.index).toBe(0)
  })

  it('keeps every track exactly once', () => {
    const ids = shuffleQueue(queue, 2)
      .queue.map((t) => t.id)
      .sort()
    expect(ids).toEqual(['a', 'b', 'c', 'd', 'e'])
  })

  // Two symphonies and a lone piece between them.
  const works = [
    track('a1', 'Symphony A'),
    track('a2', 'Symphony A'),
    track('a3', 'Symphony A'),
    track('x'),
    track('b1', 'Symphony B'),
    track('b2', 'Symphony B'),
  ]

  it('never splits a work or reorders its movements', () => {
    for (let run = 0; run < 25; run++) {
      const ids = shuffleQueue(works, 3).queue.map((t) => t.id)
      expect([...ids].sort()).toEqual(['a1', 'a2', 'a3', 'b1', 'b2', 'x'])
      const a = ids.indexOf('a1')
      expect(ids.slice(a, a + 3)).toEqual(['a1', 'a2', 'a3'])
      const b = ids.indexOf('b1')
      expect(ids.slice(b, b + 2)).toEqual(['b1', 'b2'])
    }
  })

  it('leads with the whole current work and points at the current movement', () => {
    const result = shuffleQueue(works, 5)
    expect(result.queue.slice(0, 2).map((t) => t.id)).toEqual(['b1', 'b2'])
    expect(result.index).toBe(1)
    expect(result.queue[result.index].id).toBe('b2')
  })

  it('leaves a single work in order', () => {
    const symphony = works.slice(0, 3)
    expect(shuffleQueue(symphony, 0)).toEqual({ queue: symphony, index: 0 })
  })

  it('does not mutate the input', () => {
    const before = [...queue]
    shuffleQueue(queue, 0)
    expect(queue).toEqual(before)
  })
})

describe('shuffleUnits', () => {
  it('groups consecutive movements of a catalog work', () => {
    const units = shuffleUnits([
      track('a1', 'Symphony A'),
      track('a2', 'Symphony A'),
      track('x'),
      track('b1', 'Symphony B'),
    ])
    expect(units.map((u) => u.map((t) => t.id))).toEqual([['a1', 'a2'], ['x'], ['b1']])
  })

  it('does not group imported files, whose album is a disc rather than a work', () => {
    const units = shuffleUnits([
      track('1', 'Greatest Hits', 'local'),
      track('2', 'Greatest Hits', 'local'),
    ])
    expect(units).toHaveLength(2)
  })
})

describe('shuffled', () => {
  it('preserves the multiset', () => {
    const input = [1, 2, 2, 3]
    expect([...shuffled(input)].sort()).toEqual([1, 2, 2, 3])
  })
})
