import { detectChords, pitchClassesFromFrets, STANDARD_TUNING } from '../theory'
import type { ChordShape, Frets, Tuning } from '../theory'
import { minBarsFor } from './grid'
import type { Song } from './types'
import { LIMITS } from './types'

export const newId = (): string => crypto.randomUUID()

export function createSong(init: { title?: string; tuning?: Tuning; now?: Date } = {}): Song {
  const now = (init.now ?? new Date()).toISOString()
  return {
    id: newId(),
    title: init.title ?? 'Untitled song',
    bpm: 90,
    tuning: [...(init.tuning ?? STANDARD_TUNING)],
    bars: 8,
    palette: [],
    events: [],
    createdAt: now,
    updatedAt: now,
  }
}

/** A full copy with fresh ids, so the copy can be edited independently. */
export function duplicateSong(song: Song, now = new Date()): Song {
  const chordIds = new Map(song.palette.map((c) => [c.id, newId()]))
  return {
    ...song,
    id: newId(),
    title: `${song.title} (copy)`.slice(0, LIMITS.maxTitle),
    palette: song.palette.map((c) => ({ ...c, id: chordIds.get(c.id)!, frets: [...c.frets] })),
    events: song.events.map((e) => ({ ...e, id: newId(), chordId: chordIds.get(e.chordId)! })),
    tuning: [...song.tuning],
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  }
}

const sameFrets = (a: Frets, b: Frets) => a.length === b.length && a.every((f, i) => f === b[i])

/**
 * Adds a chord to the palette, or returns the existing entry when the same
 * name and shape is already there.
 */
export function addToPalette(song: Song, chord: { name: string; frets: Frets }): { song: Song; chord: ChordShape } {
  const existing = song.palette.find((c) => c.name === chord.name && sameFrets(c.frets, chord.frets))
  if (existing) return { song, chord: existing }
  const created: ChordShape = { id: newId(), name: chord.name, frets: [...chord.frets] }
  return { song: { ...song, palette: [...song.palette, created] }, chord: created }
}

/**
 * Changes a palette chord's name and shape; every placement follows. If the
 * result matches another palette chord exactly, the two are merged into that one.
 */
export function editPaletteChord(song: Song, chordId: string, chord: { name: string; frets: Frets }): Song {
  if (!song.palette.some((c) => c.id === chordId)) return song
  const twin = song.palette.find((c) => c.id !== chordId && c.name === chord.name && sameFrets(c.frets, chord.frets))
  if (twin) {
    return {
      ...song,
      palette: song.palette.filter((c) => c.id !== chordId),
      events: song.events.map((e) => (e.chordId === chordId ? { ...e, chordId: twin.id } : e)),
    }
  }
  return {
    ...song,
    palette: song.palette.map((c) => (c.id === chordId ? { ...c, name: chord.name, frets: [...chord.frets] } : c)),
  }
}

/** Removes a palette chord and every place it is used. */
export function removeFromPalette(song: Song, chordId: string): Song {
  return {
    ...song,
    palette: song.palette.filter((c) => c.id !== chordId),
    events: song.events.filter((e) => e.chordId !== chordId),
  }
}

/** Best name for a shape in a tuning: the top detected chord, or its notes. */
export function nameForShape(frets: Frets, tuning: Tuning): string {
  const [best] = detectChords(frets, tuning)
  if (best) return best.symbol
  const pcs = pitchClassesFromFrets(frets, tuning)
  return pcs.length ? pcs.join('·') : '—'
}

/**
 * Changes the song's tuning. Shapes keep their frets (that's what the player
 * holds), so their names are recalculated for the new tuning.
 */
export function retune(song: Song, tuning: Tuning): Song {
  return {
    ...song,
    tuning: [...tuning],
    palette: song.palette.map((c) => ({ ...c, name: nameForShape(c.frets, tuning) })),
  }
}

export function setBars(song: Song, bars: number): Song {
  const clamped = Math.round(Math.min(LIMITS.maxBars, Math.max(minBarsFor(song.events), LIMITS.minBars, bars)))
  return clamped === song.bars ? song : { ...song, bars: clamped }
}

export function setBpm(song: Song, bpm: number): Song {
  if (!Number.isFinite(bpm)) return song
  const clamped = Math.round(Math.min(LIMITS.maxBpm, Math.max(LIMITS.minBpm, bpm)))
  return clamped === song.bpm ? song : { ...song, bpm: clamped }
}
