import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { useDialogBehavior } from '../../hooks/useDialogBehavior'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { useSwipe } from '../../hooks/useSwipe'
import { useTrackArtwork } from '../../hooks/useTrackArtwork'
import { workIdForTrack, workSlice } from '../../lib/classical'
import { findComposer } from '../../lib/composers'
import { formatDuration } from '../../lib/format'
import { useUiStore } from '../../lib/uiStore'
import { usePlayerStore, selectCurrentTrack } from '../../player/playerStore'
import { getFavoriteIds, toggleFavorite } from '../../services/db/favorites'
import TermChips from '../classical/TermChips'
import PlaylistPickerModal from '../playlists/PlaylistPickerModal'
import EqualizerPanel from './EqualizerPanel'
import PlaybackSpeedMenu from './PlaybackSpeedMenu'
import SleepTimerMenu from './SleepTimerMenu'
import AboutBlurb from '../common/AboutBlurb'
import ArtworkImage from '../common/ArtworkImage'
import {
  CloseIcon,
  HeartIcon,
  InfoIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  QueueIcon,
  RepeatIcon,
  ShuffleIcon,
  SkipNextIcon,
  SkipPrevIcon,
} from '../common/icons'
import { searchSummary } from '../../services/wikipedia'
import BookmarkButton from './BookmarkButton'
import SeekBar from './SeekBar'

const topButton = 'flex size-11 items-center justify-center text-zinc-300 hover:text-white'

/**
 * Full-screen now-playing view. A multi-movement work shows its movements
 * right here — where you are in the piece is the first thing a listener
 * wants — with program notes alongside on a wide screen, and behind the (i)
 * button otherwise.
 */
export default function NowPlayingSheet({ onClose }: { onClose: () => void }) {
  const track = usePlayerStore(selectCurrentTrack)
  const queue = usePlayerStore((s) => s.queue)
  const currentIndex = usePlayerStore((s) => s.currentIndex)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const isLoading = usePlayerStore((s) => s.isLoading)
  const audioQuality = usePlayerStore((s) => s.audioQuality)
  const resumeAt = usePlayerStore((s) =>
    s.restoredFromSession && s.positionSec > 1 ? s.positionSec : null,
  )
  const shuffle = usePlayerStore((s) => s.shuffle)
  const repeat = usePlayerStore((s) => s.repeat)
  const togglePlay = usePlayerStore((s) => s.togglePlay)
  const next = usePlayerStore((s) => s.next)
  const prev = usePlayerStore((s) => s.prev)
  const nextWork = usePlayerStore((s) => s.nextWork)
  const prevWork = usePlayerStore((s) => s.prevWork)
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle)
  const cycleRepeat = usePlayerStore((s) => s.cycleRepeat)
  const playFromQueue = usePlayerStore((s) => s.playFromQueue)
  const setQueueOpen = useUiStore((s) => s.setQueueOpen)
  const [showNotes, setShowNotes] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const favoriteIds = useLiveQuery(getFavoriteIds, [])
  // Decides what is rendered (and so whether the notes are fetched), not just
  // how it is laid out — hence a query in JS rather than responsive classes.
  const wide = useMediaQuery('(min-width: 768px)')
  const artworkUrl = useTrackArtwork(track)
  const workId = track ? workIdForTrack(track) : undefined

  const sheetRef = useRef<HTMLDivElement>(null)
  useDialogBehavior(sheetRef, onClose)
  // Flick down to dismiss — the counterpart to the flick up that opened it.
  // Attached only to the non-scrolling regions, never the movement list.
  const swipeDown = useSwipe({ onSwipeDown: onClose })

  // Keep the playing movement in view as the work advances.
  const currentMovementRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    currentMovementRef.current?.scrollIntoView({ block: 'nearest' })
  }, [currentIndex, showNotes])

  if (!track) return null

  const { start, end } = workSlice(queue, currentIndex)
  const movements = queue.slice(start, end)
  const hasMovements = movements.length > 1
  const isRadio = track.id.startsWith('radio:')
  const isWork = Boolean(track.album) && track.album !== track.title
  const hasNotes = isWork || Boolean(workId)
  const surname = findComposer(track.artist)?.surname ?? track.artist
  const isFavorite = favoriteIds?.has(track.id) ?? false
  // A wide screen shows a multi-movement work in two columns, artwork beside
  // movements and notes. Everything else is one column, where the notes
  // replace the artwork on request: a second column holding only a blurb that
  // may not exist would leave the artwork stranded off-centre.
  const sideBySide = wide && hasMovements
  const notesVisible = hasNotes && (sideBySide || showNotes)
  const artVisible = sideBySide || !notesVisible
  const hasPane = hasMovements || notesVisible
  // Skipping by work only means something when this work has several
  // movements and there is another work in the queue to go to.
  const canSkipWork = hasMovements && (start > 0 || end < queue.length)

  const workLink = workId ? (
    <Link to={`/work/${workId}`} onClick={onClose} className="hover:underline">
      {track.album}
    </Link>
  ) : (
    track.album
  )

  return (
    <>
    <div
      ref={sheetRef}
      role="dialog"
      aria-modal="true"
      aria-label="Now playing"
      tabIndex={-1}
      className="p-6-safe fixed inset-0 z-50 flex flex-col bg-gradient-to-b from-zinc-800 to-zinc-950 focus:outline-none"
    >
      <div {...swipeDown}>
        {/* Grabber: the affordance for the flick-down dismiss. */}
        <div
          aria-hidden="true"
          className="mx-auto mb-3 h-1 w-10 rounded-full bg-zinc-600 md:hidden"
        />
      </div>
      <div {...swipeDown} className="-mx-2 flex items-center justify-end">
        {/* Everything a row's heart and overflow menu offer, for the track
            that is actually playing — the one place a phone had no way to
            reach them. Radio streams aren't tracks you can keep. */}
        {!isRadio && (
          <>
            <button
              type="button"
              onClick={() => void toggleFavorite(track)}
              aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
              aria-pressed={isFavorite}
              className={`flex size-11 items-center justify-center ${
                isFavorite ? 'text-accent' : 'text-zinc-300 hover:text-white'
              }`}
            >
              <HeartIcon width="20" height="20" fill={isFavorite ? 'currentColor' : 'none'} />
            </button>
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              aria-label="Add to playlist"
              title="Add to playlist"
              className={topButton}
            >
              <PlusIcon width="22" height="22" />
            </button>
          </>
        )}
        <BookmarkButton className="text-zinc-300 hover:text-white" />
        <button
          type="button"
          onClick={() => {
            // The queue is a side panel over the page, not over this sheet.
            onClose()
            setQueueOpen(true)
          }}
          aria-label="Open queue"
          title="Queue"
          // Splits the row on a phone: actions left, view controls right.
          className={`${topButton} mr-auto md:mr-0`}
        >
          <QueueIcon width="20" height="20" />
        </button>
        {hasNotes && !sideBySide && (
          <button
            type="button"
            onClick={() => setShowNotes((s) => !s)}
            aria-label="About this work"
            aria-pressed={showNotes}
            className={`flex size-11 items-center justify-center ${
              showNotes ? 'text-accent' : 'text-zinc-300 hover:text-white'
            }`}
          >
            <InfoIcon width="22" height="22" />
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close now playing"
          className={topButton}
        >
          <CloseIcon width="24" height="24" />
        </button>
      </div>

      <div className="mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col gap-4 py-2 md:max-w-4xl md:flex-row md:items-stretch md:gap-12">
        {artVisible && (
          <div
            {...swipeDown}
            className={`flex flex-col items-center justify-center md:flex-1 md:gap-8 ${
              hasPane ? 'shrink-0 gap-4' : 'flex-1 gap-8'
            }`}
          >
            <ArtworkImage
              src={artworkUrl}
              // Beside a movement list the portrait gives up most of its
              // height on a phone (and more on a short one); alone it fills.
              className={`aspect-square ${
                hasPane
                  ? 'w-32 md:w-full md:max-w-xs [@media(max-height:700px)]:max-md:w-20'
                  : 'w-full max-w-xs'
              }`}
              rounded="rounded-xl"
            />
            <div className="w-full max-w-xs text-center">
              <p className="line-clamp-2 text-xl font-bold">{track.title}</p>
              {isWork && <p className="mt-1 truncate text-sm text-zinc-300">{workLink}</p>}
              <p className="truncate text-sm text-zinc-400">
                {track.artist}
                {isWork && hasMovements && (
                  <>
                    {' '}
                    · Movement {currentIndex - start + 1} of {movements.length}
                  </>
                )}
              </p>
              {audioQuality && (
                <p className="mt-2">
                  <span
                    className="rounded border border-accent/50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-accent"
                    title="Playing the lossless master"
                  >
                    {audioQuality}
                  </span>
                </p>
              )}
              {/* The queue came back from the last session; say so, otherwise a
                  pre-filled position looks like a bug rather than a resume. */}
              {resumeAt !== null && (
                <p className="mt-2 text-xs text-accent">
                  Picks up where you left off · {formatDuration(resumeAt)}
                </p>
              )}
            </div>
          </div>
        )}

        {hasPane && (
          <div
            className={`min-h-0 w-full flex-1 overflow-y-auto md:my-auto md:max-h-full md:max-w-md ${
              artVisible ? '' : 'md:mx-auto'
            }`}
          >
            {/* With the artwork gone (phone, notes open) the pane has to say
                what it is about; otherwise the column beside it already does. */}
            {!artVisible && (
              <div className="mb-4">
                <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">
                  About this work
                </p>
                <h2 className="mt-1 text-lg font-bold">{workLink}</h2>
                <p className="text-sm text-zinc-400">{track.artist}</p>
              </div>
            )}

            {hasMovements && (
              <div className="mb-5">
                <h3 className="mb-1 px-2 text-xs font-semibold uppercase tracking-wide text-zinc-400">
                  Movements
                </h3>
                {movements.map((m, i) => {
                  const qIndex = start + i
                  const isCurrent = qIndex === currentIndex
                  return (
                    <button
                      key={`${m.id}-${qIndex}`}
                      ref={isCurrent ? currentMovementRef : undefined}
                      type="button"
                      onClick={() => playFromQueue(qIndex)}
                      aria-current={isCurrent ? 'true' : undefined}
                      className={`flex min-h-11 w-full items-baseline gap-3 rounded-md px-2 py-2.5 text-left hover:bg-zinc-800/70 md:min-h-0 md:py-1.5 ${
                        isCurrent ? 'bg-white/5 text-accent' : 'text-zinc-200'
                      }`}
                    >
                      <span className="w-5 shrink-0 text-right text-xs tabular-nums text-zinc-400">
                        {i + 1}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-sm">{m.title}</span>
                      <span className="shrink-0 text-xs tabular-nums text-zinc-400">
                        {formatDuration(m.durationSec)}
                      </span>
                    </button>
                  )
                })}
              </div>
            )}

            {notesVisible && (
              <>
                <AboutBlurb
                  cacheKey={`wiki:work:${workId ?? track.album}`}
                  load={() => searchSummary(`${track.album} ${surname}`, surname)}
                />
                <TermChips texts={[track.album ?? '', ...movements.map((m) => m.title)]} />
              </>
            )}
          </div>
        )}
      </div>

      <div className="mx-auto w-full max-w-md pb-6 pt-4">
        <SeekBar />
        <div className="mt-4 flex items-center justify-center gap-3 sm:gap-6">
          <button
            type="button"
            onClick={toggleShuffle}
            aria-label={shuffle ? 'Shuffle on' : 'Shuffle off'}
            aria-pressed={shuffle}
            title="Shuffle — works stay whole, movements in order"
            // An underline carries the on-state alongside the accent colour,
            // which on its own is invisible to a colourblind listener.
            className={`relative flex size-11 items-center justify-center ${
              shuffle
                ? 'text-accent after:absolute after:bottom-1.5 after:h-0.5 after:w-4 after:rounded-full after:bg-accent'
                : 'text-zinc-400'
            }`}
          >
            <ShuffleIcon width="20" height="20" />
          </button>
          <button type="button" onClick={prev} aria-label="Previous track" className="flex size-11 items-center justify-center text-white">
            <SkipPrevIcon width="30" height="30" />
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
            className="flex size-16 items-center justify-center rounded-full bg-white text-black"
          >
            {isLoading ? (
              <span
                aria-hidden="true"
                className="size-6 animate-spin rounded-full border-[3px] border-black/25 border-t-black"
              />
            ) : isPlaying ? (
              <PauseIcon width="26" height="26" />
            ) : (
              <PlayIcon width="26" height="26" className="translate-x-0.5" />
            )}
          </button>
          <button type="button" onClick={() => next()} aria-label="Next track" className="flex size-11 items-center justify-center text-white">
            <SkipNextIcon width="30" height="30" />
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
            className={`relative flex size-11 items-center justify-center ${
              repeat !== 'off'
                ? 'text-accent after:absolute after:bottom-1.5 after:h-0.5 after:w-4 after:rounded-full after:bg-accent'
                : 'text-zinc-400'
            }`}
          >
            <RepeatIcon width="20" height="20" />
            {repeat === 'one' && (
              <span className="absolute right-1.5 top-1.5 text-[10px] font-bold">1</span>
            )}
          </button>
        </div>
        {/* The bar's secondary controls. The sheet covers the bar, so on a
            phone this row is the only way to the equalizer and sleep timer.
            Work skips flank it when the queue holds more than this work. */}
        <div className="mt-2 flex items-center justify-center gap-1">
          {canSkipWork && (
            <button
              type="button"
              onClick={prevWork}
              title="Back to the start of this work, then to the one before"
              className="flex h-11 w-[5.5rem] items-center justify-center gap-1 rounded-full text-xs font-medium text-zinc-300 hover:text-white"
            >
              <SkipPrevIcon width="14" height="14" />
              Prev work
            </button>
          )}
          <PlaybackSpeedMenu align="start" />
          <EqualizerPanel align="center" />
          <SleepTimerMenu align="end" />
          {canSkipWork && (
            <button
              type="button"
              onClick={nextWork}
              title="Skip the rest of this work"
              className="flex h-11 w-[5.5rem] items-center justify-center gap-1 rounded-full text-xs font-medium text-zinc-300 hover:text-white"
            >
              Next work
              <SkipNextIcon width="14" height="14" />
            </button>
          )}
        </div>
      </div>
    </div>
    {/* A sibling, not a child: inside the sheet its controls would join the
        sheet's own focus loop and Tab could wander out from under the modal. */}
    {pickerOpen && <PlaylistPickerModal track={track} onClose={() => setPickerOpen(false)} />}
    </>
  )
}
