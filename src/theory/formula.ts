import { Chord, ChordType, Note } from 'tonal'

/**
 * Intervals and notes of a chord's type, measured from its root and ignoring
 * any slash bass: "Am7/G" → 1P 3m 5P 7m / A C E G.
 *
 * Looks the type up by pitch set, because some tonal chord types (e.g. madd9)
 * have an empty name and can't be found by name.
 */
export function chordFormula(symbol: string): { intervals: string[]; notes: string[] } {
  const chord = Chord.get(symbol)
  if (chord.empty || !chord.tonic) return { intervals: [], notes: [] }
  const intervals = ChordType.get(chord.chroma).intervals
  return { intervals, notes: intervals.map((i) => Note.transpose(chord.tonic!, i)) }
}
