import { describe, expect, it } from 'vitest'
import { STANDARD_TUNING, TUNING_PRESETS } from '../theory'
import { isSong } from './guards'
import { addToPalette, createSong, duplicateSong, editPaletteChord, nameForShape, removeFromPalette, retune, setBars, setBpm } from './songOps'

const C = { name: 'C', frets: [null, 3, 2, 0, 1, 0] }
const G = { name: 'G', frets: [3, 2, 0, 0, 0, 3] }

function songWithChords() {
  let song = createSong({ title: 'Test' })
  const a = addToPalette(song, C)
  const b = addToPalette(a.song, G)
  song = {
    ...b.song,
    events: [
      { id: 'e1', chordId: a.chord.id, start: 0, length: 16 },
      { id: 'e2', chordId: b.chord.id, start: 16, length: 16 },
    ],
  }
  return { song, c: a.chord, g: b.chord }
}

describe('songOps', () => {
  it('creates a valid empty song in standard tuning', () => {
    const song = createSong()
    expect(isSong(song)).toBe(true)
    expect(song.tuning).toEqual(STANDARD_TUNING)
    expect(song.tuning).not.toBe(STANDARD_TUNING)
  })

  it('does not add the same chord twice', () => {
    const { song, c } = songWithChords()
    const again = addToPalette(song, { name: 'C', frets: [null, 3, 2, 0, 1, 0] })
    expect(again.song).toBe(song)
    expect(again.chord.id).toBe(c.id)
    // Same name, different shape is a new entry.
    expect(addToPalette(song, { name: 'C', frets: [null, 3, 5, 5, 5, 3] }).song.palette).toHaveLength(3)
  })

  it('removes a palette chord together with its placements', () => {
    const { song, c } = songWithChords()
    const next = removeFromPalette(song, c.id)
    expect(next.palette.map((p) => p.name)).toEqual(['G'])
    expect(next.events.map((e) => e.id)).toEqual(['e2'])
  })

  it('edits a palette chord in place, keeping its placements', () => {
    const { song, c } = songWithChords()
    const next = editPaletteChord(song, c.id, { name: 'Cmaj7', frets: [null, 3, 2, 0, 0, 0] })
    expect(next.palette.find((p) => p.id === c.id)).toMatchObject({ name: 'Cmaj7', frets: [null, 3, 2, 0, 0, 0] })
    expect(next.events).toEqual(song.events)
    expect(editPaletteChord(song, 'nope', G)).toBe(song)
  })

  it('merges an edited chord into an identical one', () => {
    const { song, c, g } = songWithChords()
    const next = editPaletteChord(song, c.id, G)
    expect(next.palette.map((p) => p.id)).toEqual([g.id])
    expect(next.events.every((e) => e.chordId === g.id)).toBe(true)
  })

  it('duplicates with fresh ids and intact links', () => {
    const { song } = songWithChords()
    const copy = duplicateSong(song)
    expect(copy.id).not.toBe(song.id)
    expect(copy.title).toBe('Test (copy)')
    expect(copy.palette.map((c) => c.id)).not.toEqual(song.palette.map((c) => c.id))
    expect(isSong(copy)).toBe(true)
    copy.palette[0].frets[1] = 5
    expect(song.palette[0].frets[1]).toBe(3)
  })

  it('renames shapes for a new tuning', () => {
    const dropD = TUNING_PRESETS.find((p) => p.id === 'drop-d')!.notes
    const song = retune(createSong(), dropD)
    expect(song.tuning).toEqual(dropD)
    const withD = addToPalette(createSong(), { name: 'Dm?', frets: [0, 0, 0, 2, 3, 2] }).song
    expect(retune(withD, dropD).palette[0].name).toBe('D')
  })

  it('names unknown shapes by their notes', () => {
    expect(nameForShape([null, null, null, null, 1, 2], STANDARD_TUNING)).toBe('C·F#')
    expect(nameForShape([null, null, null, null, null, null], STANDARD_TUNING)).toBe('—')
  })

  it('clamps bars so no chord is cut off', () => {
    const { song } = songWithChords()
    expect(setBars(song, 1).bars).toBe(2)
    expect(setBars(song, 500).bars).toBe(128)
    expect(setBars(song, 12).bars).toBe(12)
  })

  it('clamps tempo', () => {
    const song = createSong()
    expect(setBpm(song, 10).bpm).toBe(30)
    expect(setBpm(song, 120.4).bpm).toBe(120)
    expect(setBpm(song, Number.NaN)).toBe(song)
  })
})
