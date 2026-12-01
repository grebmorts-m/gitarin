import { Note } from 'tonal'
import type { Tuning } from './types'

export interface TuningPreset {
  id: string
  name: string
  notes: Tuning
}

export const STANDARD_TUNING: Tuning = ['E2', 'A2', 'D3', 'G3', 'B3', 'E4']

export const TUNING_PRESETS: TuningPreset[] = [
  { id: 'standard', name: 'Standard (EADGBE)', notes: STANDARD_TUNING },
  { id: 'drop-d', name: 'Drop D (DADGBE)', notes: ['D2', 'A2', 'D3', 'G3', 'B3', 'E4'] },
  { id: 'half-down', name: 'Half step down (Eb)', notes: ['Eb2', 'Ab2', 'Db3', 'Gb3', 'Bb3', 'Eb4'] },
  { id: 'full-down', name: 'Full step down (D)', notes: ['D2', 'G2', 'C3', 'F3', 'A3', 'D4'] },
  { id: 'drop-c', name: 'Drop C (CGCFAD)', notes: ['C2', 'G2', 'C3', 'F3', 'A3', 'D4'] },
  { id: 'dadgad', name: 'DADGAD', notes: ['D2', 'A2', 'D3', 'G3', 'A3', 'D4'] },
  { id: 'open-g', name: 'Open G (DGDGBD)', notes: ['D2', 'G2', 'D3', 'G3', 'B3', 'D4'] },
  { id: 'open-d', name: 'Open D (DADF#AD)', notes: ['D2', 'A2', 'D3', 'F#3', 'A3', 'D4'] },
  { id: 'open-e', name: 'Open E (EBEG#BE)', notes: ['E2', 'B2', 'E3', 'G#3', 'B3', 'E4'] },
]

/** True if every string is a valid note with an octave (e.g. "E2"). */
export function isValidTuning(tuning: Tuning): boolean {
  return (
    tuning.length === 6 &&
    tuning.every((n) => {
      const note = Note.get(n)
      return !note.empty && note.oct != null
    })
  )
}

/** The preset matching a tuning (enharmonics count as equal), if any. */
export function findPreset(tuning: Tuning): TuningPreset | undefined {
  const key = tuning.map((n) => Note.midi(n)).join(',')
  return TUNING_PRESETS.find((p) => p.notes.map((n) => Note.midi(n)).join(',') === key)
}

/** Short label like "EADGBE" or "DADF#AD". */
export function tuningLabel(tuning: Tuning): string {
  return tuning.map((n) => Note.pitchClass(n)).join('')
}
