import { describe, expect, it } from 'vitest'
import { finderSymbol, isFinderChord, toFinderChord } from './finderChord'

describe('finderChord', () => {
  it('splits detected names into root, type and bass', () => {
    expect(toFinderChord({ symbol: 'Am7/G', root: 'A' })).toEqual({ root: 'A', suffix: 'm7', bass: 'G' })
    expect(toFinderChord({ symbol: 'C', root: 'C' })).toEqual({ root: 'C', suffix: '', bass: '' })
    expect(toFinderChord({ symbol: 'C6/9', root: 'C' })).toEqual({ root: 'C', suffix: '6/9', bass: '' })
    expect(toFinderChord({ symbol: 'F#m7b5', root: 'F#' })).toEqual({ root: 'F#', suffix: 'm7b5', bass: '' })
  })

  it('rejects roots outside the picker spelling', () => {
    expect(toFinderChord({ symbol: 'A#m', root: 'A#' })).toBeNull()
  })

  it('builds symbols, dropping a bass equal to the root', () => {
    expect(finderSymbol({ root: 'D', suffix: 'sus4', bass: '' })).toBe('Dsus4')
    expect(finderSymbol({ root: 'C', suffix: '', bass: 'E' })).toBe('C/E')
    expect(finderSymbol({ root: 'C', suffix: '', bass: 'C' })).toBe('C')
  })

  it('validates stored values', () => {
    expect(isFinderChord({ root: 'C', suffix: 'm', bass: '' })).toBe(true)
    expect(isFinderChord({ root: 'H', suffix: 'm', bass: '' })).toBe(false)
    expect(isFinderChord(null)).toBe(false)
  })
})
