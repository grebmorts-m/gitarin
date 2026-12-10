import { MAX_FRET } from '../theory/guards'
import type { Tuning } from '../theory/types'
import type { MelodyNote, Part } from './types'
import { STEPS_PER_BAR } from './types'

/**
 * Pure editing operations on a part's melody (tab notes). Notes stay inside [0, total) and never
 * overlap on the same string. Every operation returns a new array, or the original one unchanged
 * (or null, where noted) when the edit is not possible.
 */

export const STRING_COUNT = 6
/** A new note lasts an eighth note, or less when the string is busy sooner. */
export const DEFAULT_NOTE_LENGTH = 2

export function sortNotes(notes: MelodyNote[]): MelodyNote[] {
  return [...notes].sort((a, b) => a.start - b.start || a.string - b.string)
}

const onString = (notes: MelodyNote[], string: number, ignoreId?: string) => notes.filter((n) => n.string === string && n.id !== ignoreId)

/** The note sounding on a string at a step, if any. */
export function noteAt(notes: MelodyNote[], string: number, step: number): MelodyNote | undefined {
  return notes.find((n) => n.string === string && step >= n.start && step < n.start + n.length)
}

export function noteFits(notes: MelodyNote[], string: number, start: number, length: number, total: number, ignoreId?: string): boolean {
  if (string < 0 || string >= STRING_COUNT || start < 0 || length < 1 || start + length > total) return false
  return onString(notes, string, ignoreId).every((n) => n.start + n.length <= start || n.start >= start + length)
}

/** Where the string is free again after `step`: the next note's start, or the part's end. */
function freeUntil(notes: MelodyNote[], string: number, step: number, total: number, ignoreId?: string): number {
  return onString(notes, string, ignoreId).reduce((to, n) => (n.start > step && n.start < to ? n.start : to), total)
}

const validFret = (fret: number) => Number.isInteger(fret) && fret >= 0 && fret <= MAX_FRET

/** Adds a note, shortened to the free space on its string. Null if the string is busy at that step. */
export function placeNote(notes: MelodyNote[], note: MelodyNote, total: number): MelodyNote[] | null {
  if (!validFret(note.fret) || noteAt(notes, note.string, note.start) || !noteFits(notes, note.string, note.start, 1, total)) return null
  const length = Math.max(1, Math.min(note.length, freeUntil(notes, note.string, note.start, total) - note.start))
  return sortNotes([...notes, { ...note, length }])
}

/** Moves a note to another string and/or start, keeping its length. Null if it would collide or leave the part. */
export function moveNote(notes: MelodyNote[], id: string, string: number, start: number, total: number): MelodyNote[] | null {
  const note = notes.find((n) => n.id === id)
  if (!note) return null
  if (note.string === string && note.start === start) return notes
  if (!noteFits(notes, string, start, note.length, total, id)) return null
  return sortNotes(notes.map((n) => (n.id === id ? { ...n, string, start } : n)))
}

export function setNoteFret(notes: MelodyNote[], id: string, fret: number): MelodyNote[] {
  const note = notes.find((n) => n.id === id)
  if (!note || note.fret === fret || !validFret(fret)) return notes
  return notes.map((n) => (n.id === id ? { ...n, fret } : n))
}

/** Sets where a note ends (exclusive), clamped between one step and the next note on its string. */
export function resizeNoteEnd(notes: MelodyNote[], id: string, end: number, total: number): MelodyNote[] {
  const note = notes.find((n) => n.id === id)
  if (!note) return notes
  const clamped = Math.max(note.start + 1, Math.min(end, freeUntil(notes, note.string, note.start, total, id)))
  if (clamped === note.start + note.length) return notes
  return notes.map((n) => (n.id === id ? { ...n, length: clamped - note.start } : n))
}

export function removeNote(notes: MelodyNote[], id: string): MelodyNote[] {
  return notes.filter((n) => n.id !== id)
}

/** Smallest bar count that keeps every chord and note of a part. */
export function minBarsForPart(part: Pick<Part, 'events' | 'notes'>): number {
  const used = [...part.events, ...(part.notes ?? [])].reduce((max, x) => Math.max(max, x.start + x.length), 0)
  return Math.max(1, Math.ceil(used / STEPS_PER_BAR))
}

/** Notes sounding at a step (one per string at most), for resuming playback mid-note. */
export function notesCovering(notes: MelodyNote[], step: number): MelodyNote[] {
  return notes.filter((n) => step > n.start && step < n.start + n.length)
}

/** String names for tab, indexed like `Frets`. Two strings with one name: the higher one is lower-case (the high e). */
export function stringNames(tuning: Tuning): string[] {
  const names = tuning.map((n) => n.replace(/-?\d+$/, ''))
  return names.map((n, i) => (i > 0 && names.indexOf(n) < i ? n.toLowerCase() : n))
}
