import { describe, expect, it } from 'vitest'
import { detectChords, displaySymbol, intervalLabel, pitchClassesFromFrets } from './detect'
import { STANDARD_TUNING as STD, TUNING_PRESETS } from './tunings'
import type { Frets } from './types'

const names = (frets: Frets, tuning = STD) => detectChords(frets, tuning).map((m) => m.symbol)
const dropD = TUNING_PRESETS.find((p) => p.id === 'drop-d')!.notes

describe('displaySymbol', () => {
  it('drops the "M" tonal uses for major triads', () => {
    expect(displaySymbol('CM')).toBe('C')
    expect(displaySymbol('F#M/C#')).toBe('F#/C#')
    expect(displaySymbol('CM7')).toBe('CM7')
    expect(displaySymbol('Cm')).toBe('Cm')
    expect(displaySymbol('CMadd9')).toBe('Cadd9')
  })
})

describe('intervalLabel', () => {
  it('turns tonal intervals into chord formula degrees', () => {
    expect(['1P', '3M', '3m', '5P', '5d', '5A', '7m', '7M', '7d', '9m', '9A', '11P', '13M', '8P'].map(intervalLabel)).toEqual([
      '1', '3', 'b3', '5', 'b5', '#5', 'b7', '7', 'bb7', 'b9', '#9', '11', '13', '1',
    ])
  })
})

describe('pitchClassesFromFrets', () => {
  it('orders from the lowest sounding note and removes repeats', () => {
    expect(pitchClassesFromFrets([null, 3, 2, 0, 1, 0], STD)).toEqual(['C', 'E', 'G'])
  })
})

describe('detectChords', () => {
  it.each<[string, Frets, string]>([
    ['C', [null, 3, 2, 0, 1, 0], 'C'],
    ['G', [3, 2, 0, 0, 0, 3], 'G'],
    ['Am', [null, 0, 2, 2, 1, 0], 'Am'],
    ['Em', [0, 2, 2, 0, 0, 0], 'Em'],
    ['D7', [null, null, 0, 2, 1, 2], 'D7'],
    ['Cmaj7', [null, 3, 2, 0, 0, 0], 'Cmaj7'],
    ['Am7', [null, 0, 2, 0, 1, 0], 'Am7'],
    ['F barre', [1, 3, 3, 2, 1, 1], 'F'],
    ['Bm7b5', [null, 2, 3, 2, 3, null], 'Bm7b5'],
    ['E5 power chord', [0, 2, 2, null, null, null], 'E5'],
    ['C/E slash', [0, 3, 2, 0, 1, 0], 'C/E'],
    ['Dsus4', [null, null, 0, 2, 3, 3], 'Dsus4'],
  ])('names %s first', (_label, frets, expected) => {
    expect(names(frets)[0]).toBe(expected)
  })

  it('offers every reading of ambiguous shapes', () => {
    // C E A (no G) is A minor over C.
    expect(names([null, 3, 2, 2, 1, 0])).toEqual(['Am/C'])
    // C E G A is both C6 and Am7 over C.
    expect(names([null, 3, 2, 2, 1, 3])).toEqual(expect.arrayContaining(['C6', 'Am7/C']))
  })

  it('does not suggest minor #5 readings of plain triads', () => {
    expect(names([null, 3, 2, 0, 1, 0])).toEqual(['C'])
  })

  it('reports root, bass and formula', () => {
    // G A C E: C6 over G, or Am7 over G.
    const matches = detectChords([3, 0, 2, 2, 1, 0], STD)
    expect(matches.map((m) => m.symbol)).toContain('Am7/G')
    expect(matches.find((m) => m.symbol === 'Am7/G')).toEqual({ symbol: 'Am7/G', root: 'A', bass: 'G', formula: ['1', 'b3', '5', 'b7'] })
    expect(detectChords([null, 3, 2, 0, 3, 3], STD)[0]).toMatchObject({ symbol: 'Cadd9', formula: ['1', '3', '5', '9'] })
  })

  it('uses the tuning', () => {
    expect(names([0, 0, 0, 2, 3, 2], dropD)[0]).toBe('D')
    expect(names([0, 0, 0, 2, 3, 2], STD)[0]).not.toBe('D')
  })

  it('returns nothing for silence or a single pitch class', () => {
    expect(detectChords([null, null, null, null, null, null], STD)).toEqual([])
    expect(detectChords([0, 2, 2, null, null, 0], STD).map((m) => m.symbol)).toEqual(['E5'])
    expect(detectChords([0, null, 2, null, null, 0], STD)).toEqual([]) // E E E
  })
})
