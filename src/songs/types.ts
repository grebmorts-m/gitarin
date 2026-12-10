import type { ComboItem } from '../gear/types'
import type { ChordShape, Tuning } from '../theory'

/** Sixteenth-note steps in one 4/4 bar. */
export const STEPS_PER_BAR = 16

/** A chord placed on the grid. Positions are in sixteenth-note steps from the song start. */
export interface ChordEvent {
  id: string
  /** Id of a chord in the song's palette. */
  chordId: string
  start: number
  length: number
  /**
   * How often the chord is re-strummed while it lasts, as a note value
   * (4 = every quarter note). Omitted means it's strummed once.
   */
  strum?: StrumRate
}

/** Strum repeat rates: half, quarter, eighth and sixteenth notes. */
export const STRUM_RATES = [2, 4, 8, 16] as const
export type StrumRate = (typeof STRUM_RATES)[number]

/**
 * One melody note, written as guitar tab: a fret on a string. Notes on the same string never
 * overlap (a string sounds one note at a time); notes on different strings may (double stops).
 */
export interface MelodyNote {
  id: string
  /** String index into the tuning, 0 = the lowest string (as in `Frets`). */
  string: number
  fret: number
  start: number
  length: number
}

/** One arrangement of the song (a verse, a chorus, a lead or rhythm line…), with its own length and chords. */
export interface Part {
  id: string
  name: string
  bars: number
  events: ChordEvent[]
  /** The part's melody as tab. Missing in parts saved before melodies, and in parts without one. */
  notes?: MelodyNote[]
}

/** All parts share the song's tempo, tuning and chord palette. There is always at least one part. */
export interface Song {
  id: string
  title: string
  bpm: number
  tuning: Tuning
  palette: ChordShape[]
  parts: Part[]
  /** How loud chords and melody play, for the whole song. Missing means both at full level. */
  mix?: Mix
  /** This song's gear setup: equipment in signal order with every control set. A note for the player; it doesn't affect playback. */
  gear?: ComboItem[]
  /** Free-text lyric sheet for the whole song, not tied to bars or parts. Missing in songs saved before lyrics. */
  lyrics?: string
  createdAt: string
  updatedAt: string
}

/** Song-wide playback levels, in percent (0 silent, 100 full). */
export interface Mix {
  chords: number
  melody: number
}

export const DEFAULT_MIX: Mix = { chords: 100, melody: 100 }

/** What the player needs to play one part. The id changes per part, so switching parts restarts playback. */
export interface PlayablePart {
  id: string
  bpm: number
  tuning: Tuning
  palette: ChordShape[]
  bars: number
  events: ChordEvent[]
  notes: MelodyNote[]
  mix: Mix
}

export const LIMITS = {
  minBpm: 30,
  maxBpm: 300,
  minBars: 1,
  maxBars: 128,
  maxTitle: 100,
  maxParts: 32,
  maxPartName: 40,
  maxLyrics: 20000,
} as const

export const DEFAULT_PART_NAME = 'Part 1'
