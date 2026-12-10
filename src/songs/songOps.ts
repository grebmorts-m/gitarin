import { detectChords, pitchClassesFromFrets, STANDARD_TUNING } from '../theory'
import type { ChordShape, Frets, Tuning } from '../theory'
import { minBarsForPart } from './melody'
import type { ChordEvent, MelodyNote, Mix, Part, PlayablePart, Song } from './types'
import type { ComboItem } from '../gear/types'
import { DEFAULT_MIX, DEFAULT_PART_NAME, LIMITS } from './types'

export const newId = (): string => crypto.randomUUID()

export function createSong(init: { title?: string; tuning?: Tuning; now?: Date } = {}): Song {
  const now = (init.now ?? new Date()).toISOString()
  return {
    id: newId(),
    title: init.title ?? 'Untitled song',
    bpm: 90,
    tuning: [...(init.tuning ?? STANDARD_TUNING)],
    palette: [],
    parts: [newPart(DEFAULT_PART_NAME)],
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
    parts: song.parts.map((p) => ({
      ...p,
      id: newId(),
      events: p.events.map((e) => ({ ...e, id: newId(), chordId: chordIds.get(e.chordId)! })),
      ...(p.notes ? { notes: p.notes.map((n) => ({ ...n, id: newId() })) } : {}),
    })),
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
      parts: mapEvents(song.parts, (events) => events.map((e) => (e.chordId === chordId ? { ...e, chordId: twin.id } : e))),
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
    parts: mapEvents(song.parts, (events) => events.filter((e) => e.chordId !== chordId)),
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

/** How many times each palette chord is placed, across all parts. */
export function chordUses(song: Song): Map<string, number> {
  const uses = new Map<string, number>()
  for (const p of song.parts) for (const e of p.events) uses.set(e.chordId, (uses.get(e.chordId) ?? 0) + 1)
  return uses
}

// --- Parts ---

export function newPart(name: string, bars = 8): Part {
  return { id: newId(), name, bars, events: [] }
}

/** Applies a change to every part's events, keeping parts whose events didn't change. */
function mapEvents(parts: Part[], change: (events: ChordEvent[]) => ChordEvent[]): Part[] {
  return parts.map((p) => {
    const events = change(p.events)
    return events.length === p.events.length && events.every((e, i) => e === p.events[i]) ? p : { ...p, events }
  })
}

function updatePart(song: Song, partId: string, change: (part: Part) => Part): Song {
  let changed = false
  const parts = song.parts.map((p) => {
    if (p.id !== partId) return p
    const next = change(p)
    changed = next !== p
    return next
  })
  return changed ? { ...song, parts } : song
}

export function setPartEvents(song: Song, partId: string, events: ChordEvent[]): Song {
  return updatePart(song, partId, (p) => (p.events === events ? p : { ...p, events }))
}

/** Sets a part's melody; an empty melody is dropped from the part. */
export function setPartNotes(song: Song, partId: string, notes: MelodyNote[]): Song {
  return updatePart(song, partId, (p) => {
    if (p.notes === notes) return p
    if (notes.length === 0) {
      if (!p.notes) return p
      const { notes: _, ...rest } = p
      return rest
    }
    return { ...p, notes }
  })
}

export function setPartBars(song: Song, partId: string, bars: number): Song {
  return updatePart(song, partId, (p) => {
    const clamped = Math.round(Math.min(LIMITS.maxBars, Math.max(minBarsForPart(p), LIMITS.minBars, bars)))
    return clamped === p.bars ? p : { ...p, bars: clamped }
  })
}

/** Renames a part. Any text is allowed (trimmed to the length limit); an empty name is shown as a placeholder. */
export function renamePart(song: Song, partId: string, name: string): Song {
  const next = name.slice(0, LIMITS.maxPartName)
  return updatePart(song, partId, (p) => (p.name === next ? p : { ...p, name: next }))
}

/** "Part 3", or the next free number. */
function nextPartName(song: Song): string {
  const names = new Set(song.parts.map((p) => p.name))
  let n = song.parts.length + 1
  while (names.has(`Part ${n}`)) n++
  return `Part ${n}`
}

/** Adds an empty part at the end, as long as the last one. Unchanged at the part limit. */
export function addPart(song: Song, name?: string): { song: Song; part: Part | null } {
  if (song.parts.length >= LIMITS.maxParts) return { song, part: null }
  const last = song.parts[song.parts.length - 1]
  const part = newPart((name ?? nextPartName(song)).slice(0, LIMITS.maxPartName), last?.bars ?? 8)
  return { song: { ...song, parts: [...song.parts, part] }, part }
}

/** Copies a part (with fresh ids) right after the original. */
export function duplicatePart(song: Song, partId: string): { song: Song; part: Part | null } {
  const i = song.parts.findIndex((p) => p.id === partId)
  if (i < 0 || song.parts.length >= LIMITS.maxParts) return { song, part: null }
  const src = song.parts[i]
  const part: Part = {
    ...src,
    id: newId(),
    name: `${src.name} (copy)`.slice(0, LIMITS.maxPartName),
    events: src.events.map((e) => ({ ...e, id: newId() })),
    ...(src.notes ? { notes: src.notes.map((n) => ({ ...n, id: newId() })) } : {}),
  }
  const parts = [...song.parts]
  parts.splice(i + 1, 0, part)
  return { song: { ...song, parts }, part }
}

/** Removes a part; the last remaining part can't be removed. */
export function removePart(song: Song, partId: string): Song {
  if (song.parts.length <= 1 || !song.parts.some((p) => p.id === partId)) return song
  return { ...song, parts: song.parts.filter((p) => p.id !== partId) }
}

/** Moves a part one place up (-1) or down (+1). */
export function movePart(song: Song, partId: string, dir: -1 | 1): Song {
  const i = song.parts.findIndex((p) => p.id === partId)
  const j = i + dir
  if (i < 0 || j < 0 || j >= song.parts.length) return song
  const parts = [...song.parts]
  ;[parts[i], parts[j]] = [parts[j], parts[i]]
  return { ...song, parts }
}

/** One part with the song settings the player needs. */
export function playablePart(song: Song, part: Part): PlayablePart {
  return { id: `${song.id}:${part.id}`, bpm: song.bpm, tuning: song.tuning, palette: song.palette, bars: part.bars, events: part.events, notes: part.notes ?? [], mix: song.mix ?? DEFAULT_MIX }
}

/** Sets one song-wide level (0–100); a mix back at full on both is dropped from the song. */
export function setMixLevel(song: Song, which: keyof Mix, level: number): Song {
  if (!Number.isFinite(level)) return song
  const clamped = Math.round(Math.min(100, Math.max(0, level)))
  const mix = song.mix ?? DEFAULT_MIX
  if (mix[which] === clamped) return song
  const next = { ...mix, [which]: clamped }
  if (next.chords === DEFAULT_MIX.chords && next.melody === DEFAULT_MIX.melody) {
    const { mix: _, ...rest } = song
    return rest
  }
  return { ...song, mix: next }
}

/** Sets the song's gear setup; an empty setup is dropped from the song. */
export function setSongGear(song: Song, gear: ComboItem[]): Song {
  if (gear.length === 0) {
    if (song.gear === undefined) return song
    const { gear: _, ...rest } = song
    return rest
  }
  return { ...song, gear }
}

export function setBpm(song: Song, bpm: number): Song {
  if (!Number.isFinite(bpm)) return song
  const clamped = Math.round(Math.min(LIMITS.maxBpm, Math.max(LIMITS.minBpm, bpm)))
  return clamped === song.bpm ? song : { ...song, bpm: clamped }
}
