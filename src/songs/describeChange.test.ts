import { describe, expect, it } from 'vitest'
import { TUNING_PRESETS } from '../theory'
import { describeChange } from './describeChange'
import { addPart, addToPalette, createSong, duplicatePart, editPaletteChord, movePart, removeFromPalette, removePart, renamePart, retune, setBpm, setPartBars, setPartEvents } from './songOps'

const C = { name: 'C', frets: [null, 3, 2, 0, 1, 0] }
const G = { name: 'G', frets: [3, 2, 0, 0, 0, 3] }

function base() {
  const a = addToPalette(createSong({ title: 'T' }), C)
  const b = addToPalette(a.song, G)
  const partId = b.song.parts[0].id
  const song = setPartEvents(b.song, partId, [{ id: 'e1', chordId: a.chord.id, start: 0, length: 16 }])
  return { song, partId, c: a.chord, g: b.chord }
}

describe('describeChange', () => {
  const { song, partId, c, g } = base()
  const events = song.parts[0].events
  const withEvent = (patch: object) => setPartEvents(song, partId, [{ ...events[0], ...patch }])

  it('names chord edits in a part', () => {
    expect(describeChange(song, withEvent({ start: 4 }))).toBe('move C')
    expect(describeChange(song, withEvent({ length: 8 }))).toBe('resize C')
    expect(describeChange(song, withEvent({ strum: 4 }))).toBe('change strum of C')
    expect(describeChange(song, withEvent({ chordId: g.id }))).toBe('replace C with G')
    expect(describeChange(song, setPartEvents(song, partId, [...events, { id: 'e2', chordId: g.id, start: 16, length: 4 }]))).toBe('add G')
    expect(describeChange(song, setPartEvents(song, partId, []))).toBe('remove C')
  })

  it('names song, part and palette edits', () => {
    expect(describeChange(song, { ...song, title: 'U' })).toBe('rename song')
    expect(describeChange(song, setBpm(song, 140))).toBe('change tempo')
    expect(describeChange(song, { ...song, lyrics: 'La la' })).toBe('edit lyrics')
    expect(describeChange(song, retune(song, TUNING_PRESETS.find((p) => p.id === 'drop-d')!.notes))).toBe('change tuning')
    const two = addPart(song).song
    expect(describeChange(song, two)).toBe('add part')
    expect(describeChange(song, duplicatePart(song, partId).song)).toBe('duplicate Part 1')
    expect(describeChange(two, removePart(two, two.parts[1].id))).toBe('delete part')
    expect(describeChange(two, movePart(two, two.parts[1].id, -1))).toBe('move part')
    expect(describeChange(song, renamePart(song, partId, 'Verse'))).toBe('rename part')
    expect(describeChange(song, setPartBars(song, partId, 4))).toBe('change bar count')
    expect(describeChange(song, removeFromPalette(song, c.id))).toBe('remove C')
    expect(describeChange(song, editPaletteChord(song, c.id, { name: 'Cmaj7', frets: [null, 3, 2, 0, 0, 0] }))).toBe('edit C')
    expect(describeChange(song, addToPalette(song, { name: 'Am', frets: [null, 0, 2, 2, 1, 0] }).song)).toBe('add chord Am')
  })
})
