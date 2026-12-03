import { describe, expect, it } from 'vitest'
import { defaultLength, describeLength, snapToBeat, describePosition, eventAt, fits, gapAround, minBarsFor, moveEvent, placeEvent, removeEvent, resizeEnd, resizeStart, setStrum, strumOptions, totalSteps } from './grid'
import type { ChordEvent } from './types'

const ev = (id: string, start: number, length: number): ChordEvent => ({ id, chordId: 'c', start, length })
// Two bars (32 steps): A at 0–7, B at 16–23.
const events = [ev('A', 0, 8), ev('B', 16, 8)]
const TOTAL = totalSteps(2)

describe('grid', () => {
  it('counts 16 steps per bar', () => {
    expect(totalSteps(2)).toBe(32)
  })

  it('finds the event under a step', () => {
    expect(eventAt(events, 7)?.id).toBe('A')
    expect(eventAt(events, 8)).toBeUndefined()
  })

  it('finds the free gap around a step', () => {
    expect(gapAround(events, 10, TOTAL)).toEqual({ from: 8, to: 16 })
    expect(gapAround(events, 30, TOTAL)).toEqual({ from: 24, to: 32 })
    expect(gapAround(events, 3, TOTAL)).toBeNull()
    expect(gapAround(events, 3, TOTAL, 'A')).toEqual({ from: 0, to: 16 })
    expect(gapAround(events, 32, TOTAL)).toBeNull()
  })

  it('checks fit against neighbours and edges', () => {
    expect(fits(events, 8, 8, TOTAL)).toBe(true)
    expect(fits(events, 8, 9, TOTAL)).toBe(false)
    expect(fits(events, 28, 5, TOTAL)).toBe(false)
    expect(fits(events, -1, 2, TOTAL)).toBe(false)
    expect(fits(events, 4, 8, TOTAL, 'A')).toBe(true)
  })

  describe('placeEvent', () => {
    it('shortens a new chord to the free space', () => {
      const next = placeEvent(events, ev('C', 10, 16), TOTAL)!
      expect(next.map((e) => [e.id, e.start, e.length])).toEqual([
        ['A', 0, 8],
        ['C', 10, 6],
        ['B', 16, 8],
      ])
    })

    it('refuses a taken step', () => {
      expect(placeEvent(events, ev('C', 4, 4), TOTAL)).toBeNull()
    })
  })

  describe('moveEvent', () => {
    it('moves into free space', () => {
      expect(moveEvent(events, 'A', 8, TOTAL)!.find((e) => e.id === 'A')!.start).toBe(8)
    })

    it('can move a chord partly over its own old position', () => {
      expect(moveEvent(events, 'A', 4, TOTAL)!.find((e) => e.id === 'A')!.start).toBe(4)
    })

    it('refuses overlaps and the song edges', () => {
      expect(moveEvent(events, 'A', 12, TOTAL)).toBeNull()
      expect(moveEvent(events, 'B', 26, TOTAL)).toBeNull()
      expect(moveEvent(events, 'A', -1, TOTAL)).toBeNull()
    })

    it('keeps events sorted', () => {
      expect(moveEvent(events, 'A', 24, TOTAL)!.map((e) => e.id)).toEqual(['B', 'A'])
    })
  })

  describe('resizing', () => {
    it('stretches the end up to the next chord', () => {
      expect(resizeEnd(events, 'A', 12, TOTAL)[0].length).toBe(12)
      expect(resizeEnd(events, 'A', 20, TOTAL)[0].length).toBe(16)
      expect(resizeEnd(events, 'B', 99, TOTAL)[1].length).toBe(16)
    })

    it('never shrinks below one step', () => {
      expect(resizeEnd(events, 'A', -5, TOTAL)[0].length).toBe(1)
    })

    it('moves the start while keeping the end', () => {
      const next = resizeStart(events, 'B', 12, TOTAL)
      expect(next[1]).toMatchObject({ start: 12, length: 12 })
      expect(resizeStart(events, 'B', 2, TOTAL)[1]).toMatchObject({ start: 8, length: 16 })
      expect(resizeStart(events, 'B', 30, TOTAL)[1]).toMatchObject({ start: 23, length: 1 })
    })

    it('returns the same array when nothing changes', () => {
      expect(resizeEnd(events, 'A', 8, TOTAL)).toBe(events)
      expect(resizeStart(events, 'A', 0, TOTAL)).toBe(events)
    })
  })

  it('removes events', () => {
    expect(removeEvent(events, 'A').map((e) => e.id)).toEqual(['B'])
  })

  it('knows how many bars the chords need', () => {
    expect(minBarsFor([])).toBe(1)
    expect(minBarsFor(events)).toBe(2)
    expect(minBarsFor([ev('A', 0, 17)])).toBe(2)
  })

  it('sizes new chords to the end of the bar or the free space', () => {
    expect(defaultLength([], 0, TOTAL)).toBe(16)
    expect(defaultLength([], 20, TOTAL)).toBe(12)
    expect(defaultLength(events, 10, TOTAL)).toBe(6)
    expect(defaultLength(events, 24, TOTAL)).toBe(8)
    expect(defaultLength(events, 3, TOTAL)).toBeNull()
  })

  it('gives a new chord at least one beat when there is room', () => {
    // Clicked on the last sixteenth of bar 1: runs one beat into bar 2.
    expect(defaultLength([], 15, TOTAL)).toBe(4)
    // Only 2 steps free before B (at 16): takes what fits.
    expect(defaultLength(events, 14, TOTAL)).toBe(2)
  })

  it('snaps clicks to the beat, but not into the chord before', () => {
    expect(snapToBeat([], 7, TOTAL)).toBe(4)
    expect(snapToBeat([], 4, TOTAL)).toBe(4)
    // A ends at 8; a click at 9 snaps to 8.
    expect(snapToBeat([ev('A', 0, 9)], 10, TOTAL)).toBe(9)
    // A taken step is left alone.
    expect(snapToBeat(events, 3, TOTAL)).toBe(3)
  })

  it('describes lengths in musical terms', () => {
    expect(describeLength(16)).toBe('1 bar')
    expect(describeLength(8)).toBe('2 beats')
    expect(describeLength(20)).toBe('1 bar and 1 beat')
    expect(describeLength(6)).toBe('1 beat and 2 sixteenths')
    expect(describeLength(1)).toBe('1 sixteenth')
  })

  it('describes positions in musical terms', () => {
    expect(describePosition(0)).toBe('bar 1, beat 1')
    expect(describePosition(20)).toBe('bar 2, beat 2')
    expect(describePosition(22)).toBe('bar 2, beat 2 and')
    expect(describePosition(21)).toBe('bar 2, beat 2, sixteenth 2')
    expect(describePosition(21)).toBe('bar 2, beat 2, sixteenth 2')
  })

  it('offers only strum rates that fit inside the chord', () => {
    expect(strumOptions(16)).toEqual([2, 4, 8, 16])
    expect(strumOptions(8)).toEqual([2, 4, 8, 16])
    expect(strumOptions(7)).toEqual([4, 8, 16])
    expect(strumOptions(3)).toEqual([8, 16])
    expect(strumOptions(1)).toEqual([16])
  })

  it('sets and clears a strum rate, refusing one longer than the chord', () => {
    const withStrum = setStrum(events, 'A', 4)
    expect(withStrum.find((e) => e.id === 'A')?.strum).toBe(4)
    expect(setStrum(withStrum, 'A', undefined).find((e) => e.id === 'A')).not.toHaveProperty('strum')
    expect(setStrum(events, 'A', 2)).not.toBe(events) // 8 steps: a half note fits exactly
    const short = [ev('S', 0, 3)]
    expect(setStrum(short, 'S', 4)).toBe(short)
  })

  it('drops a strum rate when a resize makes the chord too short for it', () => {
    const halves = setStrum(events, 'A', 2)
    expect(resizeEnd(halves, 'A', 6, TOTAL).find((e) => e.id === 'A')).not.toHaveProperty('strum')
    expect(resizeStart(halves, 'A', 1, TOTAL).find((e) => e.id === 'A')).not.toHaveProperty('strum')
    const eighths = setStrum(events, 'A', 8)
    expect(resizeEnd(eighths, 'A', 4, TOTAL).find((e) => e.id === 'A')?.strum).toBe(8)
  })
})
