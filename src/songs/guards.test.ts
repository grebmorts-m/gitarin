import { describe, expect, it } from 'vitest'
import { isSong, upgradeSong } from './guards'
import { addToPalette, createSong, setPartEvents } from './songOps'

type S = ReturnType<typeof valid>
const withEvents = (s: S, events: unknown[]) => ({ ...s, parts: [{ ...s.parts[0], events }] })
const ev0 = (s: S) => s.parts[0].events[0]

function valid() {
  const { song, chord } = addToPalette(createSong(), { name: 'C', frets: [null, 3, 2, 0, 1, 0] })
  return setPartEvents(song, song.parts[0].id, [{ id: 'e', chordId: chord.id, start: 0, length: 4 }])
}

describe('isSong', () => {
  it('accepts a valid song', () => {
    expect(isSong(valid())).toBe(true)
  })

  it('accepts a chord with a strum rate', () => {
    const s = valid()
    expect(isSong(withEvents(s, [{ ...ev0(s), strum: 8 }]))).toBe(true)
  })

  it('accepts lyrics, and a song saved before lyrics existed', () => {
    expect(isSong({ ...valid(), lyrics: '[Verse]\nLa la' })).toBe(true)
    expect('lyrics' in valid()).toBe(false)
  })

  it.each([
    ['lyrics not text', (s: S) => ({ ...s, lyrics: 42 })],
    ['lyrics too long', (s: S) => ({ ...s, lyrics: 'x'.repeat(20001) })],
    ['missing title', (s: S) => ({ ...s, title: undefined })],
    ['bad tuning', (s: S) => ({ ...s, tuning: ['E', 'A'] })],
    ['bpm out of range', (s: S) => ({ ...s, bpm: 1000 })],
    ['unknown chord id', (s: S) => withEvents(s, [{ ...ev0(s), chordId: 'nope' }])],
    ['event past the end', (s: S) => withEvents(s, [{ ...ev0(s), start: 127, length: 4 }])],
    ['overlapping events', (s: S) => withEvents(s, [ev0(s), { ...ev0(s), id: 'e2', start: 2 }])],
    ['unknown strum rate', (s: S) => withEvents(s, [{ ...ev0(s), strum: 3 }])],
    ['no parts', (s: S) => ({ ...s, parts: [] })],
    ['part name too long', (s: S) => ({ ...s, parts: [{ ...s.parts[0], name: 'x'.repeat(41) }] })],
    ['bad frets', (s: S) => ({ ...s, palette: [{ ...s.palette[0], frets: [1, 2] }] })],
  ])('rejects %s', (_label, mutate) => {
    expect(isSong(mutate(valid()))).toBe(false)
  })

  it('upgrades a song saved before parts into one part', () => {
    const s = valid()
    const { parts, ...rest } = s
    const old = { ...rest, bars: parts[0].bars, events: parts[0].events }
    expect(isSong(old)).toBe(false)
    const up = upgradeSong(old)
    expect(isSong(up)).toBe(true)
    expect((up as S).parts).toEqual([{ id: 'main', name: 'Part 1', bars: parts[0].bars, events: parts[0].events }])
    expect(upgradeSong(s)).toBe(s)
  })

  it('rejects non-objects', () => {
    expect(isSong(null)).toBe(false)
    expect(isSong('song')).toBe(false)
  })
})
