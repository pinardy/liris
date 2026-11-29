import type { Track } from '../../types/model'
import { db, type PlayRecord } from './db'
import { ensureTrackSnapshot, getTracksByIds } from './snapshot'
import { findComposer } from '../../lib/composers'

/** Years of listening at heavy use; a full-table scan of this stays instant. */
const MAX_PLAYS = 20_000

/** Wipe play history and the stats built from it (playlists/favorites are
 *  untouched). Used by the Settings "clear listening history" action. */
export async function clearListeningData(): Promise<void> {
  await db.plays.clear()
}

/** Append to the play log, which feeds recents, history and stats.
 *  Composer/work are denormalized on purpose so stats survive pruned
 *  snapshots. */
export async function recordPlay(track: Track): Promise<void> {
  // Live radio streams have session-ish URLs and no fixed content — don't record.
  if (track.id.startsWith('radio:')) return
  await ensureTrackSnapshot(track)
  await db.plays.add({
    trackId: track.id,
    composer: track.artist,
    composerSlug: findComposer(track.artist)?.slug,
    work: track.album ?? track.title,
    durationSec: track.durationSec,
    playedAt: Date.now(),
  })
  const playCount = await db.plays.count()
  if (playCount > MAX_PLAYS) {
    const oldestKeys = await db.plays
      .orderBy('playedAt')
      .limit(playCount - MAX_PLAYS)
      .primaryKeys()
    await db.plays.bulkDelete(oldestKeys)
  }
}

/** The most recently played distinct tracks, newest first. */
export async function getRecentTracks(limit = 10): Promise<Track[]> {
  const ids = new Set<string>()
  await db.plays
    .orderBy('playedAt')
    .reverse()
    .until(() => ids.size >= limit)
    .each((p) => ids.add(p.trackId))
  return getTracksByIds([...ids])
}

export interface HistoryEntry {
  play: PlayRecord
  /** Present for every play recorded since recordPlay snapshots tracks;
   *  absent only if the snapshot was pruned — the row still renders from
   *  the play's denormalized fields, it just can't be replayed. */
  track?: Track
}

/** The full play log, newest first, joined to playable track snapshots. */
export async function getPlayHistory(limit = 500): Promise<HistoryEntry[]> {
  const plays = await db.plays.orderBy('playedAt').reverse().limit(limit).toArray()
  const ids = [...new Set(plays.map((p) => p.trackId))]
  const tracks = await db.tracks.bulkGet(ids)
  const byId = new Map<string, Track>()
  tracks.forEach((t, i) => {
    if (t) byId.set(ids[i], t)
  })
  return plays.map((play) => ({ play, track: byId.get(play.trackId) }))
}
