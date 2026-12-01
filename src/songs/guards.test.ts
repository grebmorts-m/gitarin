import { describe, expect, it } from 'vitest'
import { isSong } from './guards'
import { addToPalette, createSong } from './songOps'

function valid() {
  const { song, chord } = addToPalette(createSong(), { name: 'C', frets: [null, 3, 2, 0, 1, 0] })
  return { ...song, events: [{ id: 'e', chordId: chord.id, start: 0, length: 4 }] }
}

describe('isSong', () => {
  it('accepts a valid song', () => {
    expect(isSong(valid())).toBe(true)
  })

  it('accepts a chord with a strum rate', () => {
    const s = valid()
    expect(isSong({ ...s, events: [{ ...s.events[0], strum: 8 }] })).toBe(true)
  })

  it.each([
    ['missing title', (s: ReturnType<typeof valid>) => ({ ...s, title: undefined })],
    ['bad tuning', (s: ReturnType<typeof valid>) => ({ ...s, tuning: ['E', 'A'] })],
    ['bpm out of range', (s: ReturnType<typeof valid>) => ({ ...s, bpm: 1000 })],
    ['unknown chord id', (s: ReturnType<typeof valid>) => ({ ...s, events: [{ ...s.events[0], chordId: 'nope' }] })],
    ['event past the end', (s: ReturnType<typeof valid>) => ({ ...s, events: [{ ...s.events[0], start: 127, length: 4 }] })],
    ['overlapping events', (s: ReturnType<typeof valid>) => ({ ...s, events: [...s.events, { ...s.events[0], id: 'e2', start: 2 }] })],
    ['unknown strum rate', (s: ReturnType<typeof valid>) => ({ ...s, events: [{ ...s.events[0], strum: 3 }] })],
    ['bad frets', (s: ReturnType<typeof valid>) => ({ ...s, palette: [{ ...s.palette[0], frets: [1, 2] }] })],
  ])('rejects %s', (_label, mutate) => {
    expect(isSong(mutate(valid()))).toBe(false)
  })

  it('rejects non-objects', () => {
    expect(isSong(null)).toBe(false)
    expect(isSong('song')).toBe(false)
  })
})
