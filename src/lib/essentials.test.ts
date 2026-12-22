import { describe, expect, it } from 'vitest'
import type { Work } from './classical'
import { essentialWorks, essentialsShelf, startHere } from './essentials'

function work(id: string, movements = 1): Work {
  const composerName = id.split('--')[0]
  return {
    id,
    title: id,
    composerName,
    recordings: [
      {
        id: `${id}::c`,
        collectionId: 'c',
        collectionName: 'C',
        license: 'CC0 1.0',
        performers: [],
        durationSec: 60 * movements,
        tracks: Array.from({ length: movements }, (_, i) => ({
          id: `${id}:${i}`,
          source: 'archive' as const,
          title: `${i + 1}`,
          artist: composerName,
          durationSec: 60,
          addedAt: 0,
        })),
      },
    ],
  }
}

const ids = (works: Work[]) => works.map((w) => w.id)

describe('essentialWorks', () => {
  it('keeps popular works and leaves out recommended-only and unlisted ones', () => {
    const works = [
      work('beethoven--coriolan-overture'), // not flagged
      work('beethoven--symphony-no-3-in-e-flat-major-eroica-op-55', 4), // recommended only
      work('beethoven--fur-elise'), // popular only
      work('beethoven--symphony-no-5'), // popular and recommended
    ]
    expect(ids(essentialWorks(works))).toEqual(['beethoven--symphony-no-5', 'beethoven--fur-elise'])
  })

  it('shows one version of a work, preferring the complete one over an excerpt', () => {
    const works = [
      work('mozart--symphony-no-40'),
      work('mozart--symphony-no-40-in-g-minor-k-550', 4),
    ]
    expect(ids(essentialWorks(works))).toEqual(['mozart--symphony-no-40-in-g-minor-k-550'])
  })

  it('represents a set by its best-known piece, not by all of them', () => {
    const works = [
      work('chopin--prelude-op-28-no-1'),
      work('chopin--prelude-op-28-no-15'),
      work('chopin--prelude-op-28-no-3'),
    ]
    expect(ids(essentialWorks(works))).toEqual(['chopin--prelude-op-28-no-15'])
  })
})

describe('startHere', () => {
  it('ranks popular-and-recommended, then popular, then recommended', () => {
    const works = [
      work('beethoven--symphony-no-3-in-e-flat-major-eroica-op-55', 4),
      work('beethoven--fur-elise'),
      work('beethoven--coriolan-overture'),
      work('beethoven--symphony-no-5'),
    ]
    expect(ids(startHere(works))).toEqual([
      'beethoven--symphony-no-5',
      'beethoven--fur-elise',
      'beethoven--symphony-no-3-in-e-flat-major-eroica-op-55',
    ])
    expect(startHere(works, 1)).toHaveLength(1)
  })

  it('is empty for a composer Open Opus flags nothing of', () => {
    expect(startHere([work('suk--meditation')])).toEqual([])
  })
})

describe('essentialsShelf', () => {
  const works = [
    work('beethoven--symphony-no-5'),
    work('beethoven--fur-elise'),
    work('mozart--eine-kleine-nachtmusik'),
    work('mozart--piano-concerto-no-21-in-c'),
    work('ravel--bolero'),
  ]

  it('deals one work per composer before any second one', () => {
    const shelf = essentialsShelf(works, 10, 0)
    expect(shelf).toHaveLength(5)
    expect(new Set(shelf.slice(0, 3).map((w) => w.composerName)).size).toBe(3)
  })

  it('is stable within a day and moves on the next', () => {
    expect(ids(essentialsShelf(works, 2, 7))).toEqual(ids(essentialsShelf(works, 2, 7)))
    expect(ids(essentialsShelf(works, 2, 8))).not.toEqual(ids(essentialsShelf(works, 2, 7)))
    expect(essentialsShelf(works, 2, 8)).toHaveLength(2)
  })
})
