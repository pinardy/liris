import type { ArchiveLossless, Track } from '../types/model'

/**
 * Audio quality. Some archive.org items keep the lossless FLAC master beside
 * the MP3 the catalog streams by default; these two opt-in settings choose it
 * for streaming and for downloads separately, because the costs differ — a
 * stream uses data once, a download holds 5–15× the storage for good.
 */

const STREAM_KEY = 'audio-lossless-stream'
const DOWNLOAD_KEY = 'audio-lossless-download'

function read(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1'
  } catch {
    return false
  }
}

function write(key: string, on: boolean): void {
  try {
    if (on) localStorage.setItem(key, '1')
    else localStorage.removeItem(key)
  } catch {
    // Private mode etc. — the setting just won't survive a reload.
  }
}

export const streamLossless = () => read(STREAM_KEY)
export const setStreamLossless = (on: boolean) => write(STREAM_KEY, on)
export const downloadLossless = () => read(DOWNLOAD_KEY)
export const setDownloadLossless = (on: boolean) => write(DOWNLOAD_KEY, on)

let flacSupport: boolean | undefined

/** Every current browser decodes FLAC; asked anyway so an old one gets MP3. */
export function canPlayFlac(): boolean {
  if (flacSupport === undefined) {
    flacSupport =
      typeof Audio !== 'undefined' && new Audio().canPlayType('audio/flac') !== ''
  }
  return flacSupport
}

/**
 * Lossless sources by track id, filled as the catalog loads. Tracks saved
 * before this existed (favorites, playlists, a restored queue) are stored
 * snapshots without the field, and would otherwise stay MP3-only forever.
 */
const known = new Map<string, ArchiveLossless>()

export function registerLossless(tracks: Iterable<Track>): void {
  for (const track of tracks) {
    if (track.archive?.lossless) known.set(track.id, track.archive.lossless)
  }
}

export function losslessSource(track: Track): ArchiveLossless | undefined {
  if (track.source !== 'archive' || !canPlayFlac()) return undefined
  return track.archive?.lossless ?? known.get(track.id)
}
