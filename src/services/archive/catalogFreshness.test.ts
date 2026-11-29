import { describe, expect, it } from 'vitest'
import type { Work } from '../../lib/classical'
import {
  CATALOG_REFRESH_MS,
  catalogNeedsRefresh,
  catalogShouldReplace,
} from './classicalIndex'

const works = [{ id: 'w' } as Work]
const now = 1_000_000_000_000

describe('catalogNeedsRefresh', () => {
  it('trusts a complete catalog for a day', () => {
    expect(catalogNeedsRefresh({ failed: [], savedAt: now - 1000 }, now)).toBe(false)
    expect(catalogNeedsRefresh({ failed: [], savedAt: now - CATALOG_REFRESH_MS - 1 }, now)).toBe(
      true,
    )
  })

  it('refreshes straight away when the stored copy has gaps', () => {
    expect(catalogNeedsRefresh({ failed: ['Chopin'], savedAt: now }, now)).toBe(true)
  })

  it('treats a row with no timestamp as stale', () => {
    expect(catalogNeedsRefresh({ failed: [], savedAt: 0 }, now)).toBe(true)
  })
})

describe('catalogShouldReplace', () => {
  it('never stores an empty fetch', () => {
    expect(catalogShouldReplace(null, { works: [], failed: ['all'] })).toBe(false)
  })

  it('never trades a complete copy for one with more gaps', () => {
    expect(catalogShouldReplace({ failed: [] }, { works, failed: ['Chopin'] })).toBe(false)
    expect(catalogShouldReplace({ failed: ['Chopin'] }, { works, failed: [] })).toBe(true)
    expect(catalogShouldReplace({ failed: [] }, { works, failed: [] })).toBe(true)
    expect(catalogShouldReplace(null, { works, failed: ['Chopin'] })).toBe(true)
  })
})
