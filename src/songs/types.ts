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

/** One arrangement of the song (a verse, a chorus, a lead or rhythm line…), with its own length and chords. */
export interface Part {
  id: string
  name: string
  bars: number
  events: ChordEvent[]
}

/** All parts share the song's tempo, tuning and chord palette. There is always at least one part. */
export interface Song {
  id: string
  title: string
  bpm: number
  tuning: Tuning
  palette: ChordShape[]
  parts: Part[]
  /** Free-text lyric sheet for the whole song, not tied to bars or parts. Missing in songs saved before lyrics. */
  lyrics?: string
  createdAt: string
  updatedAt: string
}

/** What the player needs to play one part. The id changes per part, so switching parts restarts playback. */
export interface PlayablePart {
  id: string
  bpm: number
  tuning: Tuning
  palette: ChordShape[]
  bars: number
  events: ChordEvent[]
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
