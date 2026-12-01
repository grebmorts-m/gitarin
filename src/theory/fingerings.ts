import { Chord } from 'tonal'
import { chordFormula } from './formula'
import { chromaOf, openStringMidi } from './notes'
import type { Frets, Tuning } from './types'

/** Chord types offered in the "name → fingerings" picker. Suffix '' = major. */
export const CHORD_TYPES: { suffix: string; label: string }[] = [
  { suffix: '', label: 'major' },
  { suffix: 'm', label: 'minor' },
  { suffix: '5', label: '5 (power)' },
  { suffix: '7', label: '7' },
  { suffix: 'maj7', label: 'maj7' },
  { suffix: 'm7', label: 'm7' },
  { suffix: '6', label: '6' },
  { suffix: 'm6', label: 'm6' },
  { suffix: 'sus2', label: 'sus2' },
  { suffix: 'sus4', label: 'sus4' },
  { suffix: '7sus4', label: '7sus4' },
  { suffix: 'add9', label: 'add9' },
  { suffix: 'madd9', label: 'madd9' },
  { suffix: '9', label: '9' },
  { suffix: 'maj9', label: 'maj9' },
  { suffix: 'm9', label: 'm9' },
  { suffix: '6/9', label: '6/9' },
  { suffix: '7b9', label: '7b9' },
  { suffix: '7#9', label: '7#9' },
  { suffix: '11', label: '11' },
  { suffix: 'm11', label: 'm11' },
  { suffix: '13', label: '13' },
  { suffix: 'dim', label: 'dim' },
  { suffix: 'dim7', label: 'dim7' },
  { suffix: 'm7b5', label: 'm7b5 (ø)' },
  { suffix: 'aug', label: 'aug' },
  { suffix: 'mMaj7', label: 'm(maj7)' },
]

export const ROOTS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']

export interface Barre {
  fret: number
  /** String indexes (0 = lowest string) the barre covers, inclusive. */
  fromString: number
  toString: number
}

export interface Fingering {
  frets: Frets
  /** Lowest fretted fret, or 0 for an all-open shape. Diagrams start here. */
  baseFret: number
  barre: Barre | null
  /** Lower is better. */
  score: number
}

export interface FingeringOptions {
  /** Highest fret to search. */
  maxFret: number
  /** Number of frets one hand covers (4 = up to 3 frets between lowest and highest). */
  handSpan: number
  maxResults: number
}

const DEFAULTS: FingeringOptions = { maxFret: 15, handSpan: 4, maxResults: 12 }

interface ChordSpec {
  /** Every chord tone as chroma. */
  tones: number[]
  /** Tones that a voicing may leave out (5th, and inner 9/11 on big chords). */
  optional: Set<number>
  /** Chroma the lowest sounded note must have. */
  bass: number
}

function chordSpec(symbol: string): ChordSpec | null {
  const chord = Chord.get(symbol)
  if (chord.empty || !chord.tonic) return null
  const { intervals, notes } = chordFormula(symbol)
  const tones = notes.map(chromaOf)
  const optional = new Set<number>()
  intervals.forEach((ivl, i) => {
    const isLast = i === intervals.length - 1
    if (ivl === '5P' && intervals.length >= 4) optional.add(tones[i])
    if ((ivl === '9M' || ivl === '11P') && !isLast && intervals.length >= 5) optional.add(tones[i])
  })
  const bass = chromaOf(chord.bass || chord.tonic)
  return { tones, optional, bass }
}

/** Finds the barre (if any) needed to play a shape with at most four fingers. */
function fingerPlan(frets: Frets): { fingers: number; barre: Barre | null } | null {
  const fretted = frets.map((f, i) => ({ f, i })).filter((s): s is { f: number; i: number } => s.f != null && s.f > 0)
  if (fretted.length <= 4) return { fingers: fretted.length, barre: null }

  // Too many fretted strings for four fingers: try barring the lowest fret.
  const low = Math.min(...fretted.map((s) => s.f))
  const atLow = fretted.filter((s) => s.f === low).map((s) => s.i)
  const from = Math.min(...atLow)
  const to = Math.max(...atLow)
  if (from === to) return null
  for (let i = from; i <= to; i++) {
    const f = frets[i]
    // A barre presses every string under it, so none may be open or muted.
    if (f == null || f < low) return null
  }
  const fingers = 1 + fretted.filter((s) => s.f > low || s.i < from || s.i > to).length
  if (fingers > 4) return null
  return { fingers, barre: { fret: low, fromString: from, toString: to } }
}

function scoreShape(frets: Frets, spec: ChordSpec, tuning: Tuning, barre: Barre | null, fingers: number): number | null {
  const sounded: { midi: number; chroma: number; i: number }[] = []
  frets.forEach((f, i) => {
    if (f != null) {
      const midi = openStringMidi(tuning[i]) + f
      sounded.push({ midi, chroma: midi % 12, i })
    }
  })

  const minStrings = spec.tones.length <= 2 ? 2 : 3
  if (sounded.length < minStrings) return null

  const lowest = sounded.reduce((a, b) => (b.midi < a.midi ? b : a))
  if (lowest.chroma !== spec.bass) return null

  const present = new Set(sounded.map((s) => s.chroma))
  let missingOptional = 0
  for (const tone of spec.tones) {
    if (!present.has(tone)) {
      if (!spec.optional.has(tone)) return null
      missingOptional++
    }
  }

  const fretted = frets.filter((f): f is number => f != null && f > 0)
  const minFret = fretted.length ? Math.min(...fretted) : 0
  const maxFret = fretted.length ? Math.max(...fretted) : 0
  const firstSounded = sounded[0].i
  const lastSounded = sounded[sounded.length - 1].i
  const interiorMutes = frets.filter((f, i) => f == null && i > firstSounded && i < lastSounded).length
  if (interiorMutes > 1) return null
  const mutes = frets.filter((f) => f == null).length
  const opens = frets.filter((f) => f === 0).length

  let score = 0
  score += minFret * 0.8 // prefer lower positions
  score += mutes * 1.5 // prefer fuller voicings
  score += interiorMutes * 5 // muting an inner string is awkward
  score += missingOptional * 2
  score += (maxFret - minFret) * 0.5 // stretch
  score += fingers * 0.3
  if (barre) score += 1.5
  if (frets[frets.length - 1] == null) score += 1 // strummed chords want the top string
  // Open chords are the friendliest; open strings mixed with high frets are unusual.
  if (maxFret <= 3) score -= opens * 0.6
  else score += opens * 1
  return score
}

/**
 * Playable shapes for a chord symbol (e.g. "Am7", "C/E") in a tuning, best first.
 * Returns [] for an unknown symbol.
 */
export function fingeringsFor(symbol: string, tuning: Tuning, options: Partial<FingeringOptions> = {}): Fingering[] {
  const opts = { ...DEFAULTS, ...options }
  const spec = chordSpec(symbol)
  if (!spec) return []
  const toneSet = new Set(spec.tones)
  const openMidi = tuning.map(openStringMidi)

  const found = new Map<string, Fingering>()
  const lastWindow = Math.max(1, opts.maxFret - opts.handSpan + 1)

  for (let start = 1; start <= lastWindow; start++) {
    const end = Math.min(opts.maxFret, start + opts.handSpan - 1)
    // Per string: muted, open (if a chord tone), or any chord tone inside the window.
    const choices: Frets[] = openMidi.map((open) => {
      const c: Frets = [null]
      if (toneSet.has(open % 12)) c.push(0)
      for (let f = start; f <= end; f++) if (toneSet.has((open + f) % 12)) c.push(f)
      return c
    })

    const current: Frets = []
    const walk = (s: number) => {
      if (s === choices.length) {
        const key = current.join(',')
        if (found.has(key)) return
        const plan = fingerPlan(current)
        if (!plan) return
        const score = scoreShape(current, spec, tuning, plan.barre, plan.fingers)
        if (score == null) return
        const fretted = current.filter((f): f is number => f != null && f > 0)
        found.set(key, {
          frets: [...current],
          baseFret: fretted.length ? Math.min(...fretted) : 0,
          barre: plan.barre,
          score,
        })
        return
      }
      for (const c of choices[s]) {
        current[s] = c
        walk(s + 1)
      }
    }
    walk(0)
  }

  return [...found.values()]
    .sort((a, b) => a.score - b.score || a.baseFret - b.baseFret)
    .slice(0, opts.maxResults)
}
