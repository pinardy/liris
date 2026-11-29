import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { beforeAll, describe, expect, it } from 'vitest'
import type { Track } from '../../types/model'

// Real IndexedDB semantics (fake-indexeddb) for the code paths that only
// exist against a database: schema upgrades, index queries, cursor scans.

const NAME = 'music-player'

function track(id: string, artist: string, album = 'Work'): Track {
  return { id, source: 'archive', title: id, artist, album, durationSec: 60, addedAt: 0 }
}

/** The database exactly as version 6 of the app left it on users' devices. */
async function seedVersion6() {
  const old = new Dexie(NAME)
  old.version(1).stores({
    tracks: 'id, source, title, artist, album, addedAt',
    files: 'key',
    artwork: 'key',
    playlists: 'id, name, updatedAt',
    favorites: 'trackId, addedAt',
    recentlyPlayed: 'trackId, playedAt',
  })
  old.version(2).stores({ plays: '++id, playedAt' })
  old.version(3).stores({ cache: 'key' })
  old.version(4).stores({ smartPlaylists: 'id, name, updatedAt' })
  old.version(5).stores({ bookmarks: 'id, createdAt' })
  old.version(6).stores({ recentlyPlayed: null })
  await old.open()
  const play = (trackId: string, composer: string, playedAt: number) => ({
    trackId,
    composer,
    work: 'Work',
    durationSec: 60,
    playedAt,
  })
  await old.table('plays').bulkAdd([
    play('b1', 'Ludwig van Beethoven', 1),
    play('b2', 'Beethoven', 2),
    play('c1', 'Bach , Oboe Concerto in D minor', 3),
    play('x1', 'Unknown artist', 4),
  ])
  old.close()
}

let db: typeof import('./db').db
let stats: typeof import('./stats')
let recents: typeof import('./recents')

beforeAll(async () => {
  await seedVersion6()
  ;({ db } = await import('./db'))
  stats = await import('./stats')
  recents = await import('./recents')
  await db.open()
})

describe('version 7 upgrade', () => {
  it('backfills the composer slug on existing plays, leaving unknown names unset', async () => {
    const plays = await db.plays.orderBy('playedAt').toArray()
    expect(plays.map((p) => p.composerSlug)).toEqual(['beethoven', 'beethoven', 'bach', undefined])
  })

  it('answers per-composer counts from the index', async () => {
    expect(await stats.getComposerPlayCount('beethoven')).toBe(2)
    expect(await stats.getComposerPlayCount('bach')).toBe(1)
    expect(await stats.getComposerPlayCount('mozart')).toBe(0)
  })
})

describe('recordPlay and recents', () => {
  it('stores the slug on new plays and lists distinct tracks newest first', async () => {
    await recents.recordPlay(track('m1', 'Wolfgang Amadeus Mozart'))
    await recents.recordPlay(track('b1', 'Ludwig van Beethoven'))
    await recents.recordPlay(track('m1', 'Wolfgang Amadeus Mozart'))
    expect(await stats.getComposerPlayCount('mozart')).toBe(2)

    // b2, c1 and x1 have no stored snapshot (seeded as bare plays), so only
    // tracks that were really played through recordPlay can be returned.
    const recent = await recents.getRecentTracks(10)
    expect(recent.map((t) => t.id)).toEqual(['m1', 'b1'])
    expect((await recents.getRecentTracks(1)).map((t) => t.id)).toEqual(['m1'])
  })

  it('resolves stats from the stored slug and still matches older rows by name', async () => {
    const s = await stats.getListeningStats()
    const byName = Object.fromEntries(s.topComposers.map((c) => [c.slug ?? c.name, c.plays]))
    expect(byName).toMatchObject({ beethoven: 3, mozart: 2, bach: 1, 'Unknown artist': 1 })
  })
})
