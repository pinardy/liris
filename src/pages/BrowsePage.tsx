import { useParams } from 'react-router'
import { PlayIcon } from '../components/common/icons'
import AboutBlurb from '../components/common/AboutBlurb'
import BackLink from '../components/common/BackLink'
import Button from '../components/common/Button'
import StartRadioButton from '../components/common/StartRadioButton'
import { AsyncGate, EmptyState } from '../components/common/Status'
import WorkRow from '../components/classical/WorkRow'
import { useClassicalIndex } from '../hooks/useClassicalIndex'
import { formBySlug, workTracks, type Work } from '../lib/classical'
import { periods } from '../lib/composers'
import { essentialWorks } from '../lib/essentials'
import { instrumentBySlug, roleLabels } from '../lib/performers'
import { usePlayerStore } from '../player/playerStore'
import { searchSummary } from '../services/wikipedia'

type Mode = 'period' | 'form' | 'performer' | 'instrument' | 'essentials'

const MODE_LABELS: Record<Mode, string> = {
  period: 'Period',
  form: 'Form',
  performer: 'Performer',
  instrument: 'Instrument',
  essentials: 'Start here',
}

/** Where each browse dimension came from, for back and not-found recovery.
 *  Only periods have a dedicated index page; the rest are entered from Home. */
const PARENT: Record<Mode, { to: string; label: string }> = {
  period: { to: '/composers', label: 'Composers' },
  form: { to: '/', label: 'Home' },
  performer: { to: '/', label: 'Home' },
  instrument: { to: '/', label: 'Home' },
  essentials: { to: '/', label: 'Home' },
}

/** Shared list page for the secondary browse dimensions. */
export default function BrowsePage({ mode }: { mode: Mode }) {
  const { slug } = useParams()
  const { data: index, error, loading } = useClassicalIndex()
  const playQueue = usePlayerStore((s) => s.playQueue)

  if (loading || error) return <AsyncGate loading={loading} error={error} />
  if (!index || (!slug && mode !== 'essentials')) {
    return (
      <EmptyState
        title="Catalog unavailable"
        action={{ label: 'Reload', onClick: () => window.location.reload() }}
      >
        The classical catalog couldn't be loaded. Downloads and your imported
        library still play.
      </EmptyState>
    )
  }

  /** Every not-found branch here is a dead end otherwise — always offer the
   *  list this page belongs to. */
  const notFound = (label: string) => (
    <>
      <BackLink fallback={PARENT[mode].to} fallbackLabel={PARENT[mode].label} />
      <EmptyState title={label} action={PARENT[mode]}>
        It may have been renamed, or the link may be out of date.
      </EmptyState>
    </>
  )

  let title = ''
  let subtitle = ''
  let works: Work[] = []
  /** Set for performers only: their name, to look up a Wikipedia intro. */
  let blurbQuery: string | undefined

  if (mode === 'essentials') {
    title = 'Essentials'
    subtitle =
      'The famous ones: every work in this catalog that Open Opus, the open classical database, lists as popular.'
    works = essentialWorks(index.works)
  } else if (mode === 'period') {
    const period = periods.find((p) => p.slug === slug)
    if (!period) return notFound('Period not found')
    title = period.name
    subtitle = `${period.range} — ${period.blurb}`
    works = index.byPeriod.get(period.name) ?? []
  } else if (mode === 'form') {
    const form = formBySlug(slug!)
    if (!form) return notFound('Form not found')
    title = form.label
    subtitle = form.blurb
    works = index.byForm.get(form.slug) ?? []
  } else if (mode === 'instrument') {
    const instrument = instrumentBySlug(slug!)
    if (!instrument) return notFound('Instrument not found')
    title = instrument.label
    subtitle = instrument.blurb
    works = index.byInstrument.get(instrument.slug) ?? []
  } else {
    const performer = index.performers.find((p) => p.slug === slug)
    if (!performer) return notFound('Performer not found')
    title = performer.name
    subtitle = roleLabels[performer.role]
    works = performer.works
    blurbQuery = performer.name
  }

  const allTracks = works.flatMap(workTracks)

  return (
    <>
      <BackLink fallback={PARENT[mode].to} fallbackLabel={PARENT[mode].label} />
      <div className="mb-6">
        <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">
          {MODE_LABELS[mode]}
        </p>
        <h1 className="mt-1 text-3xl font-extrabold md:text-4xl">{title}</h1>
        <p className="mt-2 max-w-2xl text-sm text-zinc-400">{subtitle}</p>
        <p className="mt-1 text-sm text-zinc-400">
          {works.length} {works.length === 1 ? 'work' : 'works'}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={() => playQueue(allTracks, 0)} disabled={allTracks.length === 0}>
            <PlayIcon width="16" height="16" />
            Play all
          </Button>
          <StartRadioButton groups={works.map(workTracks)} />
        </div>
      </div>

      {blurbQuery !== undefined &&
        (() => {
          // Captured as a const so the narrowing survives into the closure.
          const name = blurbQuery
          return (
            <AboutBlurb
              cacheKey={`wiki:performer:${slug}`}
              // mustMention the full name: a summary that never says the name
              // is the wrong article — an absent blurb beats a wrong one.
              load={() => searchSummary(name, name)}
            />
          )
        })()}

      {works.length > 0 ? (
        <div className="flex flex-col">
          {works.map((work) => (
            <WorkRow key={work.id} work={work} showComposer />
          ))}
        </div>
      ) : (
        <EmptyState
          title="Nothing here yet"
          action={{ label: 'Browse composers', to: '/composers' }}
        >
          No indexed recording matches this yet.
        </EmptyState>
      )}
    </>
  )
}
