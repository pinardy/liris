import {
  detectCatalogue,
  detectForm,
  normalizeWorkTitle,
  slugify,
  type Recording,
  type Work,
} from '../../lib/classical'
import { findComposer, type Composer, type Period } from '../../lib/composers'
import { classifyPerformer, detectInstruments, type PerformerRole } from '../../lib/performers'
import type { Track } from '../../types/model'
import { db } from '../db/db'
import {
  archiveThumbnail,
  classicalCollections,
  fetchArchiveFiles,
  streamUrl,
  type ArchiveCollection,
} from './api'
import { parseFile } from './parse'

export interface ComposerEntry {
  composer?: Composer
  /** Falls back to the raw catalog name when the composer isn't in our table. */
  name: string
  slug: string
  works: Work[]
  trackCount: number
}

export interface PerformerEntry {
  name: string
  slug: string
  /** Heuristic: orchestras/ensembles/choirs recognised by name, else artist. */
  role: PerformerRole
  works: Work[]
}

export interface ClassicalIndex {
  works: Work[]
  composers: ComposerEntry[]
  performers: PerformerEntry[]
  byPeriod: Map<Period, Work[]>
  byForm: Map<string, Work[]>
  /** Works whose titles name an instrument ('Piano Concerto…'), by slug. */
  byInstrument: Map<string, Work[]>
  workById: Map<string, Work>
  trackCount: number
  /** Collections that failed to load, so the UI can be honest about gaps. */
  failedCollections: string[]
}

interface ParsedRow {
  collection: ArchiveCollection
  workId: string
  workTitle: string
  rawWorkTitle: string
  composerName: string
  composerSlug?: string
  period?: Period
  performers: string[]
  track: Track
  order: number
}

async function readCollection(collection: ArchiveCollection): Promise<ParsedRow[]> {
  const files = await fetchArchiveFiles(collection.itemId)
  const artworkUrl = archiveThumbnail(collection.itemId)
  const rows: ParsedRow[] = []

  files.forEach((file, fileIndex) => {
    const parsed = parseFile(collection.parser, file)
    if (!parsed) return

    const composer = findComposer(parsed.composerRaw)
    const composerName = composer?.name ?? parsed.composerRaw
    const workTitle = normalizeWorkTitle(parsed.workTitle)
    if (!workTitle) return

    // Slugifying both parts collapses punctuation differences, so
    // 'Goldberg Variations, BWV. 988' and '… BWV 988' resolve to one work —
    // which is how two performers' recordings come to sit side by side.
    const workId = `${composer?.slug ?? slugify(composerName)}--${slugify(workTitle)}`

    rows.push({
      collection,
      workId,
      workTitle,
      rawWorkTitle: parsed.workTitle,
      composerName,
      composerSlug: composer?.slug,
      period: composer?.period,
      performers: parsed.performers,
      order: parsed.movementNo ?? fileIndex + 1,
      track: {
        id: `arc:${collection.itemId}:${file.name}`,
        source: 'archive',
        title: parsed.movementTitle ?? workTitle,
        artist: composerName,
        album: workTitle,
        durationSec: file.durationSec,
        artworkUrl,
        archive: {
          itemId: collection.itemId,
          fileName: file.name,
          audioUrl: streamUrl(collection.itemId, file.name),
        },
        addedAt: 0,
      },
    })
  })

  return rows
}

function toWorks(rows: ParsedRow[]): Work[] {
  const grouped = new Map<string, ParsedRow[]>()
  for (const row of rows) {
    const list = grouped.get(row.workId) ?? []
    list.push(row)
    grouped.set(row.workId, list)
  }

  const works: Work[] = []
  for (const [workId, workRows] of grouped) {
    const first = workRows[0]

    // One recording per source collection — the same work performed twice
    // becomes two recordings rather than a jumble of movements.
    const byCollection = new Map<string, ParsedRow[]>()
    for (const row of workRows) {
      const list = byCollection.get(row.collection.itemId) ?? []
      list.push(row)
      byCollection.set(row.collection.itemId, list)
    }

    const recordings: Recording[] = [...byCollection.entries()].map(
      ([itemId, recRows]) => {
        const ordered = [...recRows].sort((a, b) => a.order - b.order)
        const performers: string[] = []
        for (const r of ordered) {
          for (const p of r.performers) if (!performers.includes(p)) performers.push(p)
        }
        return {
          id: `${workId}::${itemId}`,
          collectionId: itemId,
          collectionName: recRows[0].collection.name,
          license: recRows[0].collection.license,
          performers,
          tracks: ordered.map((r) => r.track),
          durationSec: ordered.reduce((sum, r) => sum + r.track.durationSec, 0),
          artworkUrl: archiveThumbnail(itemId),
        }
      },
    )
    // Richest recording first (most movements, then longest).
    recordings.sort(
      (a, b) => b.tracks.length - a.tracks.length || b.durationSec - a.durationSec,
    )

    // Prefer the longest title variant — it usually carries the key and opus.
    const title = workRows
      .map((r) => r.workTitle)
      .reduce((best, t) => (t.length > best.length ? t : best), first.workTitle)

    works.push({
      id: workId,
      title,
      composerName: first.composerName,
      composerSlug: first.composerSlug,
      period: first.period,
      catalogue:
        workRows.map((r) => detectCatalogue(r.rawWorkTitle)).find(Boolean) ?? undefined,
      formSlug: detectForm(title)?.slug,
      recordings,
    })
  }
  return works
}

function buildIndex(works: Work[], failed: string[]): ClassicalIndex {
  const composerMap = new Map<string, ComposerEntry>()
  const performerMap = new Map<string, PerformerEntry>()
  const byPeriod = new Map<Period, Work[]>()
  const byForm = new Map<string, Work[]>()
  const byInstrument = new Map<string, Work[]>()
  const workById = new Map<string, Work>()
  let trackCount = 0

  // Multi-movement works first — they make better entry points than fragments.
  const sorted = [...works].sort(
    (a, b) =>
      b.recordings.length - a.recordings.length ||
      b.recordings[0].tracks.length - a.recordings[0].tracks.length ||
      a.title.localeCompare(b.title),
  )

  for (const work of sorted) {
    workById.set(work.id, work)
    trackCount += work.recordings.reduce((n, r) => n + r.tracks.length, 0)

    const slug = work.composerSlug ?? slugify(work.composerName)
    let entry = composerMap.get(slug)
    if (!entry) {
      entry = {
        composer: findComposer(work.composerName),
        name: work.composerName,
        slug,
        works: [],
        trackCount: 0,
      }
      composerMap.set(slug, entry)
    }
    entry.works.push(work)
    entry.trackCount += work.recordings.reduce((n, r) => n + r.tracks.length, 0)

    if (work.period) {
      const list = byPeriod.get(work.period) ?? []
      list.push(work)
      byPeriod.set(work.period, list)
    }
    if (work.formSlug) {
      const list = byForm.get(work.formSlug) ?? []
      list.push(work)
      byForm.set(work.formSlug, list)
    }
    // Derived here (not in toWorks) so cached work snapshots stay valid.
    for (const instrument of detectInstruments(work.title)) {
      const list = byInstrument.get(instrument) ?? []
      list.push(work)
      byInstrument.set(instrument, list)
    }
    for (const recording of work.recordings) {
      for (const performer of recording.performers) {
        const pslug = slugify(performer)
        let p = performerMap.get(pslug)
        if (!p) {
          p = { name: performer, slug: pslug, role: classifyPerformer(performer), works: [] }
          performerMap.set(pslug, p)
        }
        if (!p.works.includes(work)) p.works.push(work)
      }
    }
  }

  return {
    works: sorted,
    composers: [...composerMap.values()].sort((a, b) => {
      const ab = a.composer?.born
      const bb = b.composer?.born
      if (ab && bb) return ab - bb
      return a.name.localeCompare(b.name)
    }),
    performers: [...performerMap.values()].sort(
      (a, b) => b.works.length - a.works.length || a.name.localeCompare(b.name),
    ),
    byPeriod,
    byForm,
    byInstrument,
    workById,
    trackCount,
    failedCollections: failed,
  }
}

let indexPromise: Promise<ClassicalIndex> | null = null
/** Set by a user Retry: the next load must go to the network, not the cache. */
let forceNetwork = false

/** Drop the memoised index so the next getClassicalIndex() fetches from the
 *  network (a Retry), falling back to the stored copy if that fails. */
export function resetClassicalIndex(): void {
  indexPromise = null
  forceNetwork = true
}

/** Bump when parsing/normalisation or the cached shape changes. */
const WORKS_CACHE_KEY = 'classical-works-v2'

/** Failures are cached WITH the works so a warm boot can still report the
 *  gaps the last fetch hit — otherwise failedCollections is always empty
 *  after the first visit. */
interface CachedCatalog {
  works: Work[]
  failed: string[]
}

/** How long a stored catalog is trusted before a background refresh. The
 *  collections are a fixed curated set that changes rarely, and refreshing
 *  means re-downloading every item's full archive.org metadata. */
export const CATALOG_REFRESH_MS = 24 * 60 * 60 * 1000

/** Whether a stored catalog should be refreshed in the background: when it
 *  is older than a day, or when the fetch that produced it had gaps. */
export function catalogNeedsRefresh(
  stored: { failed: string[]; savedAt: number },
  now: number,
): boolean {
  return stored.failed.length > 0 || now - stored.savedAt > CATALOG_REFRESH_MS
}

/** Whether a fresh fetch may replace the stored catalog: never trade a
 *  complete copy for one with more missing collections. */
export function catalogShouldReplace(
  stored: { failed: string[] } | null,
  fresh: CachedCatalog,
): boolean {
  if (fresh.works.length === 0) return false
  return !stored || fresh.failed.length <= stored.failed.length
}

async function loadCachedCatalog(): Promise<(CachedCatalog & { savedAt: number }) | null> {
  try {
    const row = await db.cache.get(WORKS_CACHE_KEY)
    const cached = row?.value as CachedCatalog | undefined
    return cached && Array.isArray(cached.works) && cached.works.length > 0
      ? {
          works: cached.works,
          failed: Array.isArray(cached.failed) ? cached.failed : [],
          savedAt: row?.savedAt ?? 0,
        }
      : null
  } catch {
    return null
  }
}

async function saveCachedCatalog(catalog: CachedCatalog): Promise<void> {
  try {
    await db.cache.put({ key: WORKS_CACHE_KEY, value: catalog, savedAt: Date.now() })
  } catch {
    // Cache is an optimisation only; quota errors etc. are non-fatal.
  }
}

async function fetchWorks(): Promise<{ works: Work[]; failed: string[] }> {
  const failed: string[] = []
  const results = await Promise.all(
    classicalCollections.map((c) =>
      readCollection(c).catch((err) => {
        console.error(`Failed to load ${c.itemId}`, err)
        failed.push(c.name)
        return [] as ParsedRow[]
      }),
    ),
  )
  return { works: toWorks(results.flat()), failed }
}

/**
 * Load and index the whole classical catalog. Memoised for the session, and
 * persisted to IndexedDB: later sessions boot instantly from the stored works,
 * refreshed in the background at most once a day (sooner if the stored copy
 * has gaps). A Retry (resetClassicalIndex) goes to the network first.
 */
export function getClassicalIndex(): Promise<ClassicalIndex> {
  if (!indexPromise) {
    const force = forceNetwork
    forceNetwork = false
    const promise = (async () => {
      const cached = await loadCachedCatalog()
      if (cached && !force) {
        if (catalogNeedsRefresh(cached, Date.now())) {
          void fetchWorks()
            .then((fresh) => {
              if (catalogShouldReplace(cached, fresh)) return saveCachedCatalog(fresh)
            })
            .catch(() => {})
        }
        try {
          return buildIndex(cached.works, cached.failed)
        } catch (err) {
          // A cached catalog written by an older app version can have a shape
          // this code no longer expects. Never let stale data brick a fresh
          // deploy — drop it and load from the network instead.
          console.error('Cached catalog is unusable, refetching', err)
        }
      }
      const fresh = await fetchWorks()
      if (catalogShouldReplace(cached, fresh)) void saveCachedCatalog(fresh)
      // A Retry that comes back with less than we already hold (offline,
      // archive.org down) shows the stored catalog, still reporting the gaps.
      if (cached && fresh.works.length === 0) {
        try {
          return buildIndex(cached.works, fresh.failed)
        } catch {
          // fall through to the (empty) fresh result
        }
      }
      const index = buildIndex(fresh.works, fresh.failed)
      // Every collection failing means we're offline with nothing cached —
      // don't memoise that, so a later visit can retry.
      if (index.works.length === 0) indexPromise = null
      return index
    })()
    indexPromise = promise
    promise.catch(() => {
      indexPromise = null
    })
  }
  return indexPromise
}
