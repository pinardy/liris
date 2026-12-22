import { fold } from './composers'

/**
 * Break a query into the words that must ALL be found: runs of letters and
 * runs of digits, punctuation dropped. So 'beethoven symphony 5', 'op.55' and
 * 'BWV988' each become separate, order-free terms — a whole-query substring
 * test would need the catalog to spell them exactly the way the listener did.
 */
export function queryTokens(query: string): string[] {
  return fold(query).match(/\p{L}+|\d+/gu) ?? []
}

/**
 * Whether every token occurs in `text`. Words match anywhere ('symph' finds
 * Symphony); numbers match only as whole numbers, so '5' finds 'No. 5' but not
 * 'Op. 55'. No tokens matches nothing — an empty query is not a search.
 */
export function matchesTokens(text: string, tokens: string[]): boolean {
  if (tokens.length === 0) return false
  const haystack = fold(text)
  return tokens.every((token) =>
    /^\d+$/.test(token)
      ? new RegExp(`(?<!\\d)${token}(?!\\d)`).test(haystack)
      : haystack.includes(token),
  )
}
