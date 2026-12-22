import { useEffect } from 'react'
import { Link } from 'react-router'
import { useTrackArtwork } from '../../hooks/useTrackArtwork'
import { useSwipe } from '../../hooks/useSwipe'
import { useUiStore } from '../../lib/uiStore'
import { movementPosition, workIdForTrack } from '../../lib/classical'
import { formatDuration } from '../../lib/format'
import { usePlayerStore, selectCurrentTrack } from '../../player/playerStore'
import ArtworkImage from '../common/ArtworkImage'
import {
  MusicNoteIcon,
  PauseIcon,
  PlayIcon,
  QueueIcon,
  RepeatIcon,
  ShuffleIcon,
  SkipNextIcon,
  SkipPrevIcon,
} from '../common/icons'
import BookmarkButton from './BookmarkButton'
import EqualizerPanel from './EqualizerPanel'
import MiniProgress from './MiniProgress'
import PlaybackSpeedMenu from './PlaybackSpeedMenu'
import NowPlayingSheet from './NowPlayingSheet'
import QueuePanel from './QueuePanel'
import SeekBar from './SeekBar'
import SleepTimerMenu from './SleepTimerMenu'
import VolumeControl from './VolumeControl'

export default function PlayerBar() {
  const track = usePlayerStore(selectCurrentTrack)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const isLoading = usePlayerStore((s) => s.isLoading)
  // Null once playback starts, so this never subscribes the whole bar to the
  // ~2/sec position ticks — it only carries the pending resume point.
  const resumeAt = usePlayerStore((s) =>
    s.restoredFromSession && s.positionSec > 1 ? s.positionSec : null,
  )
  const shuffle = usePlayerStore((s) => s.shuffle)
  const repeat = usePlayerStore((s) => s.repeat)
  const togglePlay = usePlayerStore((s) => s.togglePlay)
  const next = usePlayerStore((s) => s.next)
  const prev = usePlayerStore((s) => s.prev)
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle)
  const cycleRepeat = usePlayerStore((s) => s.cycleRepeat)
  const queueOpen = useUiStore((s) => s.queueOpen)
  const setQueueOpen = useUiStore((s) => s.setQueueOpen)
  const toggleQueue = useUiStore((s) => s.toggleQueue)
  const nowPlayingOpen = useUiStore((s) => s.nowPlayingOpen)
  const setNowPlayingOpen = useUiStore((s) => s.setNowPlayingOpen)
  const artworkUrl = useTrackArtwork(track)
  const workId = track ? workIdForTrack(track) : undefined
  // Where in the work we are, which a movement title alone ('II. Andante')
  // never says. Shown as '2/4': the bar's text column is too narrow for words.
  const position = usePlayerStore((s) => {
    const p = movementPosition(s.queue, s.currentIndex)
    return p ? `${p.n}/${p.total}` : undefined
  })

  // Phone gestures on the bar itself: flick up for the full view, sideways to
  // skip — which is why 'previous' can be dropped from the cramped mobile row.
  const swipe = useSwipe({
    onSwipeUp: () => setNowPlayingOpen(true),
    onSwipeLeft: () => next(),
    onSwipeRight: () => prev(),
  })

  // The sheet unmounts when the queue empties; without this its open flag
  // would outlive it and reopen the sheet on the next play.
  const hasTrack = Boolean(track)
  useEffect(() => {
    if (!hasTrack) setNowPlayingOpen(false)
  }, [hasTrack, setNowPlayingOpen])

  if (!track) {
    return (
      <footer className="px-4-safe md:pb-safe flex h-20 items-center gap-3 border-t border-zinc-800 bg-zinc-900">
        <div className="flex size-12 items-center justify-center rounded bg-zinc-800 text-zinc-500">
          <MusicNoteIcon />
        </div>
        <p className="text-sm text-zinc-400">
          Nothing playing yet — pick a track to start listening.
        </p>
      </footer>
    )
  }

  return (
    <>
      {queueOpen && <QueuePanel onClose={() => setQueueOpen(false)} />}
      {nowPlayingOpen && <NowPlayingSheet onClose={() => setNowPlayingOpen(false)} />}
      <footer
        {...swipe}
        // z-40 keeps the transport tappable above the queue panel's scrim.
        className="px-4-safe md:pb-safe relative z-40 grid h-20 grid-cols-[1fr_auto] items-center gap-2 border-t border-zinc-800 bg-zinc-900 md:grid-cols-[1fr_2fr_1fr] md:gap-4"
      >
        {/* No scrubber fits on a phone; show progress as a hairline instead. */}
        <MiniProgress />

        {/* Now playing — artwork/title open the full-screen view (which now
            carries the program notes, so desktop gets it too); the work line
            links to its page (links can't nest in the button). */}
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => setNowPlayingOpen(true)}
            className="shrink-0"
            aria-label="Open now playing"
          >
            <ArtworkImage src={artworkUrl} className="size-12" />
          </button>
          <div className="min-w-0">
            <button
              type="button"
              onClick={() => setNowPlayingOpen(true)}
              className="block max-w-full truncate text-left text-sm font-medium"
            >
              {track.title}
            </button>
            <p className="truncate text-xs text-zinc-400">
              {/* A movement title alone ('III. Allegro') is meaningless — name the work. */}
              {track.album && track.album !== track.title ? (
                <>
                  {workId ? (
                    <Link to={`/work/${workId}`} className="hover:text-white hover:underline">
                      {track.album}
                    </Link>
                  ) : (
                    track.album
                  )}
                  {position && ` · ${position}`}
                  {' · '}
                  {track.artist}
                </>
              ) : (
                track.artist
              )}
            </p>
          </div>
        </div>

        {/* Controls + seek. On a phone only play/next/queue fit beside a
            readable title — previous lives in the sheet and on a swipe, and
            every target here is a full 44px. */}
        <div className="flex flex-col items-center gap-1">
          <div className="flex items-center md:gap-1">
            <button
              type="button"
              onClick={toggleShuffle}
              aria-label={shuffle ? 'Shuffle on' : 'Shuffle off'}
              aria-pressed={shuffle}
              title="Shuffle — works stay whole, movements in order"
              className={`relative hidden size-11 items-center justify-center md:flex ${
                shuffle
                  ? 'text-accent after:absolute after:bottom-1.5 after:h-0.5 after:w-4 after:rounded-full after:bg-accent'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <ShuffleIcon width="17" height="17" />
            </button>
            <button
              type="button"
              onClick={prev}
              aria-label="Previous track"
              title="Previous track (Shift+P: previous work)"
              className="hidden size-11 items-center justify-center text-zinc-300 hover:text-white md:flex"
            >
              <SkipPrevIcon />
            </button>
            <button
              type="button"
              onClick={togglePlay}
              aria-label={
                isLoading
                  ? 'Loading'
                  : isPlaying
                    ? 'Pause'
                    : resumeAt !== null
                      ? `Resume from ${formatDuration(resumeAt)}`
                      : 'Play'
              }
              className="flex size-11 items-center justify-center md:size-11"
            >
              <span className="flex size-9 items-center justify-center rounded-full bg-white text-black transition-transform hover:scale-105">
                {isLoading ? (
                  <span
                    aria-hidden="true"
                    className="size-4 animate-spin rounded-full border-2 border-black/25 border-t-black"
                  />
                ) : isPlaying ? (
                  <PauseIcon width="18" height="18" />
                ) : (
                  <PlayIcon width="18" height="18" className="translate-x-px" />
                )}
              </span>
            </button>
            <button
              type="button"
              onClick={() => next()}
              aria-label="Next track"
              title="Next track (Shift+N: next work)"
              className="flex size-11 items-center justify-center text-zinc-300 hover:text-white"
            >
              <SkipNextIcon />
            </button>
            <button
              type="button"
              onClick={cycleRepeat}
              aria-label={
                repeat === 'off'
                  ? 'Repeat off'
                  : repeat === 'one'
                    ? 'Repeat this track'
                    : 'Repeat the queue'
              }
              className={`relative hidden size-11 items-center justify-center md:flex ${
                repeat !== 'off'
                  ? 'text-accent after:absolute after:bottom-1.5 after:h-0.5 after:w-4 after:rounded-full after:bg-accent'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <RepeatIcon width="17" height="17" />
              {repeat === 'one' && (
                <span className="absolute right-2 top-2 text-[9px] font-bold">1</span>
              )}
            </button>
            {/* Queue is the one secondary control worth a slot on mobile. */}
            <button
              type="button"
              onClick={toggleQueue}
              aria-label="Toggle queue"
              className={`flex size-11 items-center justify-center md:hidden ${
                queueOpen ? 'text-accent' : 'text-zinc-400'
              }`}
            >
              <QueueIcon width="18" height="18" />
            </button>
          </div>
          <div className="hidden w-full max-w-xl md:block">
            <SeekBar />
          </div>
        </div>

        {/* Right side — desktop only; the sheet carries these on mobile. */}
        <div className="hidden items-center justify-end gap-1 md:flex">
          <BookmarkButton />
          <PlaybackSpeedMenu />
          <EqualizerPanel />
          <SleepTimerMenu />
          <button
            type="button"
            onClick={toggleQueue}
            aria-label="Toggle queue"
            className={`flex size-11 items-center justify-center ${
              queueOpen ? 'text-accent' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <QueueIcon width="18" height="18" />
          </button>
          <VolumeControl />
        </div>
      </footer>
    </>
  )
}
