import { Chord } from 'tonal'
import { chordFormula } from './formula'
import { fretsToMidi, pitchClassName } from './notes'
import type { Frets, Tuning } from './types'

export interface ChordMatch {
  /** Display symbol, e.g. "C", "Am7/G", "D7sus4". */
  symbol: string
  /** Chord root, e.g. "A" for "Am7/G". */
  root: string
  /** Lowest sounded note's pitch class. */
  bass: string
  /** Formula relative to the root, e.g. ["1", "b3", "5", "b7"]. */
  formula: string[]
}

/** tonal writes major chords as "CM" and "CMadd9"; guitarists write "C" and "Cadd9". */
export function displaySymbol(symbol: string): string {
  return symbol.replace(/^([A-G][#b]*)M(?=\/|$|add)/, '$1')
}

/** "3m" → "b3", "5A" → "#5", "7d" → "bb7", "8P" → "1". */
export function intervalLabel(interval: string): string {
  const match = /^(\d+)([PMmAd]+)$/.exec(interval)
  if (!match) return interval
  let num = Number(match[1])
  const quality = match[2]
  if (num === 8) num = 1
  // Unisons, 4ths and 5ths (and their octaves) are "perfect"; the rest are major/minor.
  const perfectType = [0, 3, 4].includes((num - 1) % 7)
  let accidental = ''
  if (quality === 'm') accidental = 'b'
  else if (quality.startsWith('A')) accidental = '#'.repeat(quality.length)
  else if (quality.startsWith('d')) accidental = 'b'.repeat(perfectType ? quality.length : quality.length + 1)
  return accidental + num
}

/**
 * Pitch classes of the sounded strings, lowest note first, without repeats.
 * The first entry is the bass note.
 */
export function pitchClassesFromFrets(frets: Frets, tuning: Tuning): string[] {
  const midi = fretsToMidi(frets, tuning)
    .filter((m): m is number => m != null)
    .sort((a, b) => a - b)
  const seen = new Set<number>()
  const result: string[] = []
  for (const m of midi) {
    const chroma = m % 12
    if (!seen.has(chroma)) {
      seen.add(chroma)
      result.push(pitchClassName(chroma))
    }
  }
  return result
}

/**
 * Every chord name that fits the pressed frets, best match first.
 * Returns [] for fewer than two distinct notes or when nothing matches.
 */
export function detectChords(frets: Frets, tuning: Tuning): ChordMatch[] {
  const pcs = pitchClassesFromFrets(frets, tuning)
  if (pcs.length < 2) return []
  const bass = pcs[0]

  const names = Chord.detect(pcs)
  // tonal offers "minor #5" readings of plain triads (C → "Em#5/C"); nobody means those.
  const useful = names.filter((raw, i) => i === 0 || Chord.get(raw).aliases[0] !== 'm#5')

  return useful.map((raw) => {
    const chord = Chord.get(raw)
    // Formula of the chord type, ignoring any slash bass: "Am7/G" gives 1 b3 5 b7.
    const formula = chordFormula(raw).intervals.map(intervalLabel)
    return {
      symbol: displaySymbol(raw),
      root: chord.tonic ?? bass,
      bass,
      formula,
    }
  })
}
