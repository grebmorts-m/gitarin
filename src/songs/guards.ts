import { isFrets, isTuning } from '../theory'
import type { ChordShape } from '../theory'
import type { ChordEvent, Song } from './types'
import { LIMITS, STEPS_PER_BAR, STRUM_RATES } from './types'

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
const isInt = (v: unknown): v is number => Number.isInteger(v)

function isChordShape(v: unknown): v is ChordShape {
  return isObj(v) && typeof v.id === 'string' && typeof v.name === 'string' && isFrets(v.frets)
}

function isChordEvent(v: unknown): v is ChordEvent {
  return isObj(v) && typeof v.id === 'string' && typeof v.chordId === 'string' && isInt(v.start) && isInt(v.length) && v.start >= 0 && v.length >= 1 &&
    (v.strum === undefined || (STRUM_RATES as readonly unknown[]).includes(v.strum))
}

/**
 * Checks a stored song from browser storage or the database, including that
 * events point at palette chords, stay inside the song and don't overlap.
 */
export function isSong(v: unknown): v is Song {
  if (!isObj(v)) return false
  if (typeof v.id !== 'string' || typeof v.title !== 'string') return false
  if (!isInt(v.bpm) || v.bpm < LIMITS.minBpm || v.bpm > LIMITS.maxBpm) return false
  if (!isInt(v.bars) || v.bars < LIMITS.minBars || v.bars > LIMITS.maxBars) return false
  if (!isTuning(v.tuning)) return false
  if (typeof v.createdAt !== 'string' || typeof v.updatedAt !== 'string') return false
  if (!Array.isArray(v.palette) || !v.palette.every(isChordShape)) return false
  if (!Array.isArray(v.events) || !v.events.every(isChordEvent)) return false

  const chordIds = new Set(v.palette.map((c) => c.id))
  const total = v.bars * STEPS_PER_BAR
  const events = [...v.events].sort((a, b) => a.start - b.start)
  return events.every(
    (e, i) => chordIds.has(e.chordId) && e.start + e.length <= total && (i === 0 || events[i - 1].start + events[i - 1].length <= e.start),
  )
}
