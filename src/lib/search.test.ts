import { describe, expect, it } from 'vitest'
import { matchesTokens, queryTokens } from './search'

const eroica = 'Symphony No. 3 in E flat major, Op. 55 "Eroica" Ludwig van Beethoven Op. 55'

describe('queryTokens', () => {
  it('splits words and numbers, dropping punctuation', () => {
    expect(queryTokens('Beethoven: Symphony No.5')).toEqual(['beethoven', 'symphony', 'no', '5'])
  })

  it('separates a catalogue prefix from its number', () => {
    expect(queryTokens('BWV988')).toEqual(['bwv', '988'])
    expect(queryTokens('op.55')).toEqual(['op', '55'])
  })

  it('folds diacritics', () => {
    expect(queryTokens('Dvořák')).toEqual(['dvorak'])
  })

  it('yields nothing for punctuation alone', () => {
    expect(queryTokens(' . - ')).toEqual([])
  })
})

describe('matchesTokens', () => {
  it('finds words spread across composer and title, in any order', () => {
    expect(matchesTokens(eroica, queryTokens('beethoven symphony'))).toBe(true)
    expect(matchesTokens(eroica, queryTokens('eroica beethoven'))).toBe(true)
  })

  it('requires every word', () => {
    expect(matchesTokens(eroica, queryTokens('beethoven concerto'))).toBe(false)
  })

  it('matches partial words', () => {
    expect(matchesTokens(eroica, queryTokens('symph beet'))).toBe(true)
  })

  it('matches numbers only as whole numbers', () => {
    expect(matchesTokens(eroica, queryTokens('symphony 3'))).toBe(true)
    expect(matchesTokens(eroica, queryTokens('symphony 5'))).toBe(false)
    expect(matchesTokens(eroica, queryTokens('op 55'))).toBe(true)
  })

  it('folds the text it searches', () => {
    expect(matchesTokens('Antonín Dvořák', queryTokens('dvorak'))).toBe(true)
  })

  it('matches nothing for an empty query', () => {
    expect(matchesTokens(eroica, [])).toBe(false)
  })
})
