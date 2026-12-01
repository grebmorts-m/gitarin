import { Chord } from 'tonal'
import { describe, expect, it } from 'vitest'
import { CHORD_TYPES, fingeringsFor, ROOTS } from './fingerings'
import { chromaOf, fretsToMidi } from './notes'
import { STANDARD_TUNING as STD, TUNING_PRESETS } from './tunings'
import type { Frets } from './types'

const shapes = (symbol: string, tuning = STD) => fingeringsFor(symbol, tuning).map((f) => f.frets)
const dropD = TUNING_PRESETS.find((p) => p.id === 'drop-d')!.notes

describe('fingeringsFor: common chords', () => {
  it.each<[string, Frets]>([
    ['C', [null, 3, 2, 0, 1, 0]],
    ['G', [3, 2, 0, 0, 0, 3]],
    ['D', [null, null, 0, 2, 3, 2]],
    ['A', [null, 0, 2, 2, 2, 0]],
    ['E', [0, 2, 2, 1, 0, 0]],
    ['Am', [null, 0, 2, 2, 1, 0]],
    ['Em', [0, 2, 2, 0, 0, 0]],
    ['Dm', [null, null, 0, 2, 3, 1]],
    ['F', [1, 3, 3, 2, 1, 1]],
    ['F#m', [2, 4, 4, 2, 2, 2]],
    ['Cmaj7', [null, 3, 2, 0, 0, 0]],
    ['C/E', [0, 3, 2, 0, 1, 0]],
  ])('suggests the standard %s shape first', (symbol, expected) => {
    expect(shapes(symbol)[0]).toEqual(expected)
  })

  it('includes the familiar Bm barre', () => {
    expect(shapes('Bm')).toContainEqual([null, 2, 4, 4, 3, 2])
  })

  it('marks barres', () => {
    const [f] = fingeringsFor('F', STD)
    expect(f.barre).toEqual({ fret: 1, fromString: 0, toString: 5 })
    expect(f.baseFret).toBe(1)
    expect(fingeringsFor('C', STD)[0].barre).toBeNull()
  })

  it('follows the tuning', () => {
    expect(shapes('D', dropD)[0]).toEqual([0, 0, 0, 2, 3, 2])
  })

  it('returns nothing for unknown chords', () => {
    expect(fingeringsFor('Hmaj7', STD)).toEqual([])
  })

  it('respects maxResults, maxFret and handSpan', () => {
    const res = fingeringsFor('G', STD, { maxResults: 3, maxFret: 5, handSpan: 3 })
    expect(res).toHaveLength(3)
    for (const f of res) {
      const fretted = f.frets.filter((x): x is number => x != null && x > 0)
      expect(Math.max(...fretted)).toBeLessThanOrEqual(5)
      expect(Math.max(...fretted) - Math.min(...fretted)).toBeLessThanOrEqual(2)
    }
  })
})

describe('fingeringsFor: every result is a correct, playable voicing', () => {
  const tunings = [STD, dropD, TUNING_PRESETS.find((p) => p.id === 'open-g')!.notes]
  const symbols = ROOTS.flatMap((root) => CHORD_TYPES.map((t) => root + t.suffix))

  it.each(tunings.map((t) => [t.join(' '), t] as const))('in %s', (_label, tuning) => {
    for (const symbol of symbols) {
      const chord = Chord.get(symbol)
      const tones = new Set(chord.notes.map(chromaOf))
      const results = fingeringsFor(symbol, tuning)
      expect(results.length, symbol).toBeGreaterThan(0)

      for (const { frets, barre } of results) {
        const midi = fretsToMidi(frets, tuning).filter((m): m is number => m != null)
        const label = `${symbol} [${frets.join(',')}]`
        // Only chord tones, root in the bass.
        for (const m of midi) expect(tones.has(m % 12), label).toBe(true)
        expect(Math.min(...midi) % 12, label).toBe(chromaOf(chord.tonic!))
        // Root and third (or sus tone) are always present.
        const present = new Set(midi.map((m) => m % 12))
        expect(present.has(chromaOf(chord.notes[0])), label).toBe(true)
        if (chord.notes.length >= 3) expect(present.has(chromaOf(chord.notes[1])) || chord.intervals[1] === '5P', label).toBe(true)
        // Hand span of 4 frets.
        const fretted = frets.filter((x): x is number => x != null && x > 0)
        if (fretted.length) expect(Math.max(...fretted) - Math.min(...fretted), label).toBeLessThanOrEqual(3)
        // Four fingers, a barre counting as one.
        const fingers = barre
          ? 1 + frets.filter((x, i) => x != null && x > 0 && (x > barre.fret || i < barre.fromString || i > barre.toString)).length
          : fretted.length
        expect(fingers, label).toBeLessThanOrEqual(4)
      }
    }
    // Exhaustive (every root × chord type): ~2 s locally, ~7 s on GitHub runners, so the 5 s default is too tight.
  }, 30_000)
})
