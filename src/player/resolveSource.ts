import { downloadKey } from '../services/db/downloads'
import { getArtworkBlob, getFileBlob } from '../services/db/library'
import type { Track } from '../types/model'
import { trackArtworkUrl } from '../lib/classical'
import { losslessSource, streamLossless } from '../lib/quality'

/**
 * Resolve a Track to a URL the audio element can play.
 * Jamendo tracks stream directly; local tracks are read from IndexedDB
 * and served via an object URL (which the engine must revoke on change).
 */
export interface PlayableSource {
  url: string
  isObjectUrl: boolean
  /** Set when the source is lossless: the label to show ('FLAC'…). */
  quality?: string
  /** The ordinary stream, to drop back to if a lossless one won't load. */
  fallbackUrl?: string
}

export async function resolvePlayableUrl(track: Track): Promise<PlayableSource> {
  // A downloaded copy takes priority over streaming — works offline.
  if (track.source !== 'local' && !track.id.startsWith('radio:')) {
    const blob = await getFileBlob(downloadKey(track.id))
    if (blob) {
      return {
        url: URL.createObjectURL(blob),
        isObjectUrl: true,
        // The blob's type says what was actually saved, whatever the
        // download setting is now.
        quality: /flac/i.test(blob.type) ? (losslessSource(track)?.label ?? 'FLAC') : undefined,
      }
    }
  }
  if (track.source === 'jamendo') {
    if (!track.jamendo?.audioUrl) throw new Error('Track has no stream URL')
    return { url: track.jamendo.audioUrl, isObjectUrl: false }
  }
  if (track.source === 'archive') {
    if (!track.archive?.audioUrl) throw new Error('Track has no stream URL')
    const lossless = streamLossless() ? losslessSource(track) : undefined
    if (lossless) {
      return {
        url: lossless.url,
        isObjectUrl: false,
        quality: lossless.label,
        fallbackUrl: track.archive.audioUrl,
      }
    }
    return { url: track.archive.audioUrl, isObjectUrl: false }
  }
  if (!track.local?.fileKey) throw new Error('Track has no file reference')
  const blob = await getFileBlob(track.local.fileKey)
  if (!blob) throw new Error('Audio file missing from library storage')
  return { url: URL.createObjectURL(blob), isObjectUrl: true }
}

/** Resolve artwork for the Media Session / now-playing UI. */
export async function resolveArtworkUrl(track: Track): Promise<string | undefined> {
  const remote = trackArtworkUrl(track)
  if (remote) return remote
  if (track.source === 'local' && track.local?.artworkKey) {
    const blob = await getArtworkBlob(track.local.artworkKey)
    if (blob) return URL.createObjectURL(blob)
  }
  return undefined
}
