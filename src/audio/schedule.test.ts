import { describe, expect, it } from 'vitest'
import { addToPalette, createSong, playablePart } from '../songs'
import type { PlayablePart } from '../songs'
import { buildSchedule, eventCovering, formatPosition, TICKS_PER_STEP } from './schedule'

function song(): PlayablePart {
  const base = createSong()
  const c = addToPalette(base, { name: 'C', frets: [null, 3, 2, 0, 1, 0] })
  const g = addToPalette(c.song, { name: 'G', frets: [3, 2, 0, 0, 0, 3] })
  return {
    ...playablePart(g.song, g.song.parts[0]),
    bars: 2,
    events: [
      // Out of order on purpose: C 0–8, G 8–16 (touching), C again 20–24 (gap before and after).
      { id: 'c2', chordId: c.chord.id, start: 20, length: 4 },
      { id: 'c1', chordId: c.chord.id, start: 0, length: 8 },
      { id: 'g1', chordId: g.chord.id, start: 8, length: 8 },
    ],
  }
}

const brief = (s: PlayablePart, metronome = false) =>
  buildSchedule(s, { metronome }).items.map((i) => `${i.tick / TICKS_PER_STEP}:${i.kind}${i.kind === 'strum' ? `(${i.eventId})` : ''}${i.kind === 'click' && i.accent ? '!' : ''}`)

describe('buildSchedule', () => {
  it('plucks melody notes and damps a string only where no note follows on it', () => {
    const s = {
      ...song(),
      events: [],
      notes: [
        { id: 'n1', string: 5, fret: 0, start: 0, length: 2 },
        { id: 'n2', string: 5, fret: 1, start: 2, length: 2 },
        { id: 'n3', string: 4, fret: 3, start: 2, length: 4 },
      ],
    }
    const items = buildSchedule(s).items.map((i) => `${i.tick / TICKS_PER_STEP}:${i.kind}${'string' in i ? i.string : ''}`)
    expect(items).toEqual(['0:note5', '2:note5', '2:note4', '4:noteRelease5', '6:noteRelease4'])
  })

  it('strums each chord and damps it only where no chord follows directly', () => {
    expect(brief(song())).toEqual(['0:strum(c1)', '8:strum(g1)', '16:release', '20:strum(c2)', '24:release'])
  })

  it('covers the whole song length', () => {
    expect(buildSchedule(song()).endTick).toBe(32 * TICKS_PER_STEP)
  })

  it('adds metronome clicks on every beat, accented on beat 1', () => {
    const clicks = brief(song(), true).filter((x) => x.includes('click'))
    expect(clicks).toEqual(['0:click!', '4:click', '8:click', '12:click', '16:click!', '20:click', '24:click', '28:click'])
  })

  it('puts releases before clicks before strums on the same tick', () => {
    const items = brief(song(), true)
    expect(items.slice(items.indexOf('16:release'), items.indexOf('16:release') + 2)).toEqual(['16:release', '16:click!'])
    expect(items.indexOf('8:click')).toBeLessThan(items.indexOf('8:strum(g1)'))
  })

  it('skips events whose chord is missing', () => {
    const s = song()
    expect(buildSchedule({ ...s, palette: [] }).items).toEqual([])
  })
})

describe('helpers', () => {
  it('finds the chord sounding mid-way, not at its start', () => {
    expect(eventCovering(song(), 3)?.id).toBe('c1')
    expect(eventCovering(song(), 0)).toBeUndefined()
    expect(eventCovering(song(), 18)).toBeUndefined()
  })

  it('formats bar.beat positions', () => {
    expect(formatPosition(0)).toBe('1.1')
    expect(formatPosition(7.9)).toBe('1.2')
    expect(formatPosition(20)).toBe('2.2')
  })

  it('re-strums a chord at its strum rate until it ends', () => {
    const s = song()
    s.events = s.events.map((e) => (e.id === 'c1' ? { ...e, strum: 4 as const } : e.id === 'c2' ? { ...e, strum: 16 as const } : e))
    expect(brief(s)).toEqual([
      '0:strum(c1)', '4:strum(c1)', '8:strum(g1)', '16:release',
      '20:strum(c2)', '21:strum(c2)', '22:strum(c2)', '23:strum(c2)', '24:release',
    ])
  })

  it('gives each strum how long it should ring', () => {
    const s = song()
    s.events = s.events.map((e) => (e.id === 'c1' ? { ...e, length: 6, strum: 4 as const } : e))
    const lengths = buildSchedule(s).items.flatMap((i) => (i.kind === 'strum' ? [`${i.eventId}:${i.length / TICKS_PER_STEP}`] : []))
    // c1 re-strums every 4 steps but ends after 6, so its last strum is shorter.
    expect(lengths).toEqual(['c1:4', 'c1:2', 'g1:8', 'c2:4'])
  })
})
