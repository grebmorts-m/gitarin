import { Note } from 'tonal'
import type { Frets, Tuning } from './types'

/**
 * Pitch-class spelling used for display: sharps for C#/F#, flats for the
 * rest, which is how most guitar charts spell them.
 */
const PITCH_CLASS_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']

export function pitchClassName(chroma: number): string {
  return PITCH_CLASS_NAMES[((chroma % 12) + 12) % 12]
}

/** MIDI number of an open string, or throws if the note is not valid. */
export function openStringMidi(note: string): number {
  const midi = Note.midi(note)
  if (midi == null) throw new Error(`Invalid string note: ${note}`)
  return midi
}

/** MIDI numbers of each string at the given frets (null for muted strings). */
export function fretsToMidi(frets: Frets, tuning: Tuning): (number | null)[] {
  return frets.map((fret, i) => (fret == null ? null : openStringMidi(tuning[i]) + fret))
}

/** Note names (with octave) of the sounded strings, lowest string first. */
export function soundedNotes(frets: Frets, tuning: Tuning): string[] {
  return fretsToMidi(frets, tuning)
    .filter((m): m is number => m != null)
    .map(midiToNote)
}

/** Chroma (0–11, C = 0) of a note or pitch-class name. */
export function chromaOf(note: string): number {
  const chroma = Note.chroma(note)
  if (chroma == null || Number.isNaN(chroma)) throw new Error(`Invalid note: ${note}`)
  return chroma
}

/** "E2"-style note name for a MIDI number, using the chart spelling. */
export function midiToNote(midi: number): string {
  return pitchClassName(midi % 12) + (Math.floor(midi / 12) - 1)
}
