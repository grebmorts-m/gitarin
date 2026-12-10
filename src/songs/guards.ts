import { isFrets, isTuning, MAX_FRET } from '../theory'
import type { ChordShape } from '../theory'
import type { ChordEvent, MelodyNote, Song } from './types'
import { isComboItem } from '../gear/guards'
import { GEAR_LIMITS } from '../gear/types'
import { DEFAULT_PART_NAME, LIMITS, STEPS_PER_BAR, STRUM_RATES } from './types'

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
const isInt = (v: unknown): v is number => Number.isInteger(v)
const isLevel = (v: unknown): boolean => isInt(v) && v >= 0 && v <= 100

function isChordShape(v: unknown): v is ChordShape {
  return isObj(v) && typeof v.id === 'string' && typeof v.name === 'string' && isFrets(v.frets)
}

function isChordEvent(v: unknown): v is ChordEvent {
  return isObj(v) && typeof v.id === 'string' && typeof v.chordId === 'string' && isInt(v.start) && isInt(v.length) && v.start >= 0 && v.length >= 1 &&
    (v.strum === undefined || (STRUM_RATES as readonly unknown[]).includes(v.strum))
}

function isNote(v: unknown): v is MelodyNote {
  return isObj(v) && typeof v.id === 'string' && isInt(v.string) && v.string >= 0 && v.string <= 5 && isInt(v.fret) && v.fret >= 0 && v.fret <= MAX_FRET &&
    isInt(v.start) && isInt(v.length) && v.start >= 0 && v.length >= 1
}

/** A song's gear setup: valid chain items, each piece of equipment at most once. */
function isGearSetup(v: unknown): boolean {
  return Array.isArray(v) && v.length <= GEAR_LIMITS.maxChain && v.every(isComboItem) && new Set(v.map((i) => i.equipmentId)).size === v.length
}

/** Notes inside the part that never overlap on the same string. */
function notesValid(notes: unknown, total: number): boolean {
  if (notes === undefined) return true
  if (!Array.isArray(notes) || !notes.every(isNote)) return false
  const sorted = [...notes].sort((a, b) => a.string - b.string || a.start - b.start)
  return sorted.every((n, i) => {
    const prev = sorted[i - 1]
    return n.start + n.length <= total && (!prev || prev.string !== n.string || prev.start + prev.length <= n.start)
  })
}

function isPart(v: unknown, chordIds: Set<string>): boolean {
  if (!isObj(v) || typeof v.id !== 'string' || typeof v.name !== 'string' || v.name.length > LIMITS.maxPartName) return false
  if (!isInt(v.bars) || v.bars < LIMITS.minBars || v.bars > LIMITS.maxBars) return false
  if (!Array.isArray(v.events) || !v.events.every(isChordEvent)) return false
  const total = v.bars * STEPS_PER_BAR
  if (!notesValid(v.notes, total)) return false
  const events = [...v.events].sort((a, b) => a.start - b.start)
  return events.every(
    (e, i) => chordIds.has(e.chordId) && e.start + e.length <= total && (i === 0 || events[i - 1].start + events[i - 1].length <= e.start),
  )
}

/**
 * Checks a stored song from browser storage or the database, including that
 * each part's events point at palette chords, stay inside the part and don't overlap.
 */
export function isSong(v: unknown): v is Song {
  if (!isObj(v)) return false
  if (typeof v.id !== 'string' || typeof v.title !== 'string') return false
  if (!isInt(v.bpm) || v.bpm < LIMITS.minBpm || v.bpm > LIMITS.maxBpm) return false
  if (!isTuning(v.tuning)) return false
  if (typeof v.createdAt !== 'string' || typeof v.updatedAt !== 'string') return false
  if (v.mix !== undefined && !(isObj(v.mix) && isLevel(v.mix.chords) && isLevel(v.mix.melody))) return false
  if (v.gear !== undefined && !isGearSetup(v.gear)) return false
  if (v.lyrics !== undefined && (typeof v.lyrics !== 'string' || v.lyrics.length > LIMITS.maxLyrics)) return false
  if (!Array.isArray(v.palette) || !v.palette.every(isChordShape)) return false
  const chordIds = new Set(v.palette.map((c) => c.id))
  if (!Array.isArray(v.parts) || v.parts.length < 1 || v.parts.length > LIMITS.maxParts) return false
  return v.parts.every((p) => isPart(p, chordIds))
}

/**
 * Brings a stored song up to the current shape. Songs saved before parts
 * existed had one grid (`bars` + `events`); that becomes a single part.
 * Anything else is returned as it is, for `isSong` to judge.
 */
export function upgradeSong(v: unknown): unknown {
  if (!isObj(v) || 'parts' in v || !('events' in v)) return v
  const { bars, events, ...rest } = v
  return { ...rest, parts: [{ id: 'main', name: DEFAULT_PART_NAME, bars, events }] }
}
