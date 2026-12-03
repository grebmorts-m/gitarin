import type { ChordEvent, StrumRate } from './types'
import { STEPS_PER_BAR, STRUM_RATES } from './types'

/**
 * Pure editing operations on a single chord track. Events never overlap and
 * always lie inside [0, totalSteps). Every operation returns a new array, or
 * the original array unchanged when the edit is not possible.
 */

export function totalSteps(bars: number): number {
  return bars * STEPS_PER_BAR
}

export function sortEvents(events: ChordEvent[]): ChordEvent[] {
  return [...events].sort((a, b) => a.start - b.start)
}

/** The event covering a step, if any. */
export function eventAt(events: ChordEvent[], step: number): ChordEvent | undefined {
  return events.find((e) => step >= e.start && step < e.start + e.length)
}

/** Free space around a step: [from, to) bounded by neighbours and the song edges. */
export function gapAround(events: ChordEvent[], step: number, total: number, ignoreId?: string): { from: number; to: number } | null {
  const others = events.filter((e) => e.id !== ignoreId)
  if (step < 0 || step >= total || eventAt(others, step)) return null
  let from = 0
  let to = total
  for (const e of others) {
    const end = e.start + e.length
    if (end <= step && end > from) from = end
    if (e.start > step && e.start < to) to = e.start
  }
  return { from, to }
}

export function fits(events: ChordEvent[], start: number, length: number, total: number, ignoreId?: string): boolean {
  if (start < 0 || length < 1 || start + length > total) return false
  return events.every((e) => e.id === ignoreId || e.start + e.length <= start || e.start >= start + length)
}

/**
 * Places a chord at `start` with up to `length` steps, shortened to fit the
 * free space there. Returns null if the step is already taken.
 */
export function placeEvent(
  events: ChordEvent[],
  event: Omit<ChordEvent, 'length'> & { length: number },
  total: number,
): ChordEvent[] | null {
  const gap = gapAround(events, event.start, total)
  if (!gap) return null
  const length = Math.max(1, Math.min(event.length, gap.to - event.start))
  return sortEvents([...events, { ...event, length }])
}

/** Moves an event so it starts at `start`, keeping its length. Null if it would overlap or leave the song. */
export function moveEvent(events: ChordEvent[], id: string, start: number, total: number): ChordEvent[] | null {
  const ev = events.find((e) => e.id === id)
  if (!ev) return null
  if (!fits(events, start, ev.length, total, id)) return null
  return sortEvents(events.map((e) => (e.id === id ? { ...e, start } : e)))
}

/** Steps between strums at a rate (a 1/8 strum is every 2 sixteenth steps). */
export function strumSteps(rate: StrumRate): number {
  return STEPS_PER_BAR / rate
}

/** Strum rates that fit a chord of this length: never a gap longer than the chord itself. */
export function strumOptions(length: number): StrumRate[] {
  return STRUM_RATES.filter((r) => strumSteps(r) <= length)
}

/** Drops a strum rate the event has become too short for, so it falls back to one strum. */
function fitStrum(e: ChordEvent): ChordEvent {
  if (e.strum == null || strumSteps(e.strum) <= e.length) return e
  const { strum: _, ...rest } = e
  return rest
}

/** Sets how an event is strummed; undefined means once. Ignored if the rate doesn't fit the event. */
export function setStrum(events: ChordEvent[], id: string, strum: StrumRate | undefined): ChordEvent[] {
  const ev = events.find((e) => e.id === id)
  if (!ev || ev.strum === strum) return events
  if (strum != null && !strumOptions(ev.length).includes(strum)) return events
  return events.map((e) => {
    if (e.id !== id) return e
    if (strum != null) return { ...e, strum }
    const { strum: _, ...rest } = e
    return rest
  })
}

/** Sets where an event ends (exclusive), clamped between one step and the next event or song end. */
export function resizeEnd(events: ChordEvent[], id: string, end: number, total: number): ChordEvent[] {
  const ev = events.find((e) => e.id === id)
  if (!ev) return events
  const gap = gapAround(events, ev.start, total, id)!
  const clampedEnd = Math.max(ev.start + 1, Math.min(end, gap.to))
  if (clampedEnd === ev.start + ev.length) return events
  return events.map((e) => (e.id === id ? fitStrum({ ...e, length: clampedEnd - ev.start }) : e))
}

/** Sets where an event starts while keeping its end, clamped to the previous event and one step. */
export function resizeStart(events: ChordEvent[], id: string, start: number, total: number): ChordEvent[] {
  const ev = events.find((e) => e.id === id)
  if (!ev) return events
  const end = ev.start + ev.length
  const gap = gapAround(events, ev.start, total, id)!
  const clampedStart = Math.min(end - 1, Math.max(start, gap.from))
  if (clampedStart === ev.start) return events
  return sortEvents(events.map((e) => (e.id === id ? fitStrum({ ...e, start: clampedStart, length: end - clampedStart }) : e)))
}

export function removeEvent(events: ChordEvent[], id: string): ChordEvent[] {
  return events.filter((e) => e.id !== id)
}

/** Steps used up to the end of the last event. */
export function usedSteps(events: ChordEvent[]): number {
  return events.reduce((max, e) => Math.max(max, e.start + e.length), 0)
}

/** Smallest bar count that keeps every event. */
export function minBarsFor(events: ChordEvent[]): number {
  return Math.max(1, Math.ceil(usedSteps(events) / STEPS_PER_BAR))
}

export const STEPS_PER_BEAT = STEPS_PER_BAR / 4

/**
 * A new chord fills up to the end of the bar it lands in, or the free space, whichever is shorter.
 * It gets at least one beat when there is room for one. Null if the step is taken.
 */
export function defaultLength(events: ChordEvent[], step: number, total: number): number | null {
  const gap = gapAround(events, step, total)
  if (!gap) return null
  const barEnd = (Math.floor(step / STEPS_PER_BAR) + 1) * STEPS_PER_BAR
  const length = Math.min(barEnd, gap.to) - step
  return length >= STEPS_PER_BEAT ? length : Math.min(STEPS_PER_BEAT, gap.to - step)
}

/**
 * Where a click or drop on `step` should place a chord: the start of its beat, or the
 * end of the chord before it when that ends inside the beat. Empty steps only; taken steps return `step`.
 */
export function snapToBeat(events: ChordEvent[], step: number, total: number): number {
  const gap = gapAround(events, step, total)
  if (!gap) return step
  return Math.max(step - (step % STEPS_PER_BEAT), gap.from)
}

/** "bar 2, beat 3", "bar 2, beat 3 and" (the off-beat), or "bar 2, beat 3, sixteenth 2", as a musician counts. */
export function describePosition(step: number): string {
  const bar = Math.floor(step / STEPS_PER_BAR) + 1
  const inBar = step % STEPS_PER_BAR
  const beat = Math.floor(inBar / 4) + 1
  const sixteenth = (inBar % 4) + 1
  if (sixteenth === 1) return `bar ${bar}, beat ${beat}`
  if (sixteenth === 3) return `bar ${bar}, beat ${beat} and`
  return `bar ${bar}, beat ${beat}, sixteenth ${sixteenth}`
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/** "1 bar", "2 beats", "1 bar and 1 beat", "1 beat and 2 sixteenths", for screen readers and hints. */
export function describeLength(steps: number): string {
  const bars = Math.floor(steps / STEPS_PER_BAR)
  const beats = Math.floor((steps % STEPS_PER_BAR) / STEPS_PER_BEAT)
  const sixteenths = steps % STEPS_PER_BEAT
  const parts = [bars && plural(bars, 'bar'), beats && plural(beats, 'beat'), sixteenths && plural(sixteenths, 'sixteenth')].filter(Boolean)
  return parts.length ? parts.join(' and ') : '0 sixteenths'
}
