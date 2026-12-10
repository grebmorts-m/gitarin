import { STEPS_PER_BAR, strumSteps, totalSteps } from '../songs'
import type { PlayablePart } from '../songs'
import type { Frets } from '../theory'

/** Tone.js Transport resolution (pulses per quarter note). */
export const PPQ = 192
/** Ticks in one sixteenth-note step. */
export const TICKS_PER_STEP = PPQ / 4

export type ScheduleItem =
  /** `length`: ticks until this strum is re-strummed or the chord ends, i.e. how long it should ring. */
  | { tick: number; kind: 'strum'; frets: Frets; eventId: string; length: number }
  | { tick: number; kind: 'release' }
  | { tick: number; kind: 'click'; accent: boolean }
  /** A melody note; `length` in ticks, as for strums. */
  | { tick: number; kind: 'note'; string: number; fret: number; noteId: string; length: number }
  /** Damps one melody string. */
  | { tick: number; kind: 'noteRelease'; string: number }

export interface Schedule {
  items: ScheduleItem[]
  /** Song length in ticks (all bars, not just up to the last chord). */
  endTick: number
}

/**
 * What to play, in Transport ticks. Each chord is strummed at its start (and
 * again every strum interval, if it has a strum rate) and damped at its end, unless another chord starts right there (the next strum
 * takes over). With `metronome`, a click on every beat, accented on beat 1.
 */
export function buildSchedule(song: PlayablePart, options: { metronome?: boolean } = {}): Schedule {
  const shapes = new Map(song.palette.map((c) => [c.id, c.frets]))
  const events = [...song.events].sort((a, b) => a.start - b.start)
  const starts = new Set(events.map((e) => e.start))
  const items: ScheduleItem[] = []

  for (const e of events) {
    const frets = shapes.get(e.chordId)
    if (!frets) continue
    const end = e.start + e.length
    // A rate longer than the chord (shouldn't be stored) just means one strum.
    const every = e.strum != null ? strumSteps(e.strum) : e.length
    for (let step = e.start; step < end; step += every) {
      items.push({ tick: step * TICKS_PER_STEP, kind: 'strum', frets, eventId: e.id, length: Math.min(every, end - step) * TICKS_PER_STEP })
    }
    if (!starts.has(end)) items.push({ tick: end * TICKS_PER_STEP, kind: 'release' })
  }

  // Melody: each note is plucked at its start and damped at its end, unless the next note on its string starts there.
  for (const n of song.notes) {
    const end = n.start + n.length
    items.push({ tick: n.start * TICKS_PER_STEP, kind: 'note', string: n.string, fret: n.fret, noteId: n.id, length: n.length * TICKS_PER_STEP })
    if (!song.notes.some((o) => o.string === n.string && o.start === end)) items.push({ tick: end * TICKS_PER_STEP, kind: 'noteRelease', string: n.string })
  }

  const steps = totalSteps(song.bars)
  if (options.metronome) {
    for (let step = 0; step < steps; step += 4) {
      items.push({ tick: step * TICKS_PER_STEP, kind: 'click', accent: step % STEPS_PER_BAR === 0 })
    }
  }

  // Releases before strums at the same tick, so a strum is never cut short.
  const order = { release: 0, noteRelease: 0, click: 1, strum: 2, note: 2 }
  items.sort((a, b) => a.tick - b.tick || order[a.kind] - order[b.kind])
  return { items, endTick: steps * TICKS_PER_STEP }
}

/** The chord event sounding at a step, if any; used to strum it when playback resumes mid-chord. */
export function eventCovering(song: PlayablePart, step: number) {
  return song.events.find((e) => step > e.start && step < e.start + e.length)
}

/** "3.2" style position (bar.beat), 1-based, for the transport display. */
export function formatPosition(step: number): string {
  const s = Math.max(0, Math.floor(step))
  return `${Math.floor(s / STEPS_PER_BAR) + 1}.${Math.floor((s % STEPS_PER_BAR) / 4) + 1}`
}
