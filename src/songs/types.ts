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

export interface Song {
  id: string
  title: string
  bpm: number
  tuning: Tuning
  bars: number
  palette: ChordShape[]
  events: ChordEvent[]
  createdAt: string
  updatedAt: string
}

export const LIMITS = {
  minBpm: 30,
  maxBpm: 300,
  minBars: 1,
  maxBars: 128,
  maxTitle: 100,
} as const
