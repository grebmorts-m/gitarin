import { describe, expect, it } from 'vitest'
import { STANDARD_TUNING, TUNING_PRESETS } from '../theory'
import { isSong } from './guards'
import {
  addPart,
  addToPalette,
  chordUses,
  createSong,
  duplicatePart,
  duplicateSong,
  editPaletteChord,
  nameForShape,
  removeFromPalette,
  movePart,
  removePart,
  renamePart,
  retune,
  setBpm,
  setPartBars,
  setPartEvents,
} from './songOps'

const C = { name: 'C', frets: [null, 3, 2, 0, 1, 0] }
const G = { name: 'G', frets: [3, 2, 0, 0, 0, 3] }

function songWithChords() {
  let song = createSong({ title: 'Test' })
  const a = addToPalette(song, C)
  const b = addToPalette(a.song, G)
  song = setPartEvents(b.song, b.song.parts[0].id, [
    { id: 'e1', chordId: a.chord.id, start: 0, length: 16 },
    { id: 'e2', chordId: b.chord.id, start: 16, length: 16 },
  ])
  // A second part using C too, so chord changes must reach every part.
  const { song: withChorus, part } = addPart(song, 'Chorus')
  song = setPartEvents(withChorus, part!.id, [{ id: 'e3', chordId: a.chord.id, start: 0, length: 4 }])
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
    expect(next.parts.map((p) => p.events.map((e) => e.id))).toEqual([['e2'], []])
  })

  it('edits a palette chord in place, keeping its placements', () => {
    const { song, c } = songWithChords()
    const next = editPaletteChord(song, c.id, { name: 'Cmaj7', frets: [null, 3, 2, 0, 0, 0] })
    expect(next.palette.find((p) => p.id === c.id)).toMatchObject({ name: 'Cmaj7', frets: [null, 3, 2, 0, 0, 0] })
    expect(next.parts).toEqual(song.parts)
    expect(editPaletteChord(song, 'nope', G)).toBe(song)
  })

  it('merges an edited chord into an identical one', () => {
    const { song, c, g } = songWithChords()
    const next = editPaletteChord(song, c.id, G)
    expect(next.palette.map((p) => p.id)).toEqual([g.id])
    expect(next.parts.flatMap((p) => p.events).every((e) => e.chordId === g.id)).toBe(true)
  })

  it('duplicates with fresh ids and intact links', () => {
    const { song } = songWithChords()
    const copy = duplicateSong(song)
    expect(copy.id).not.toBe(song.id)
    expect(copy.title).toBe('Test (copy)')
    expect(duplicateSong({ ...song, lyrics: 'La la' }).lyrics).toBe('La la')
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

  it('clamps a part\'s bars so no chord is cut off', () => {
    const { song } = songWithChords()
    const id = song.parts[0].id
    expect(setPartBars(song, id, 1).parts[0].bars).toBe(2)
    expect(setPartBars(song, id, 500).parts[0].bars).toBe(128)
    expect(setPartBars(song, id, 12).parts[0].bars).toBe(12)
    expect(setPartBars(song, id, 8)).toBe(song)
  })

  it('counts chord uses across parts', () => {
    const { song, c, g } = songWithChords()
    expect(chordUses(song).get(c.id)).toBe(2)
    expect(chordUses(song).get(g.id)).toBe(1)
  })

  it('starts with one part and adds numbered parts as long as the last', () => {
    const song = createSong()
    expect(song.parts.map((p) => p.name)).toEqual(['Part 1'])
    const longer = setPartBars(song, song.parts[0].id, 4)
    const { song: two, part } = addPart(longer)
    expect(part).toMatchObject({ name: 'Part 2', bars: 4, events: [] })
    expect(isSong(two)).toBe(true)
  })

  it('renames parts freely, up to the length limit', () => {
    const song = createSong()
    const id = song.parts[0].id
    expect(renamePart(song, id, 'Verse 1 – rhythm').parts[0].name).toBe('Verse 1 – rhythm')
    expect(renamePart(song, id, '').parts[0].name).toBe('')
    expect(renamePart(song, id, 'x'.repeat(100)).parts[0].name).toHaveLength(40)
  })

  it('duplicates a part right after it, with fresh ids', () => {
    const { song } = songWithChords()
    const { song: next, part } = duplicatePart(song, song.parts[0].id)
    expect(next.parts.map((p) => p.name)).toEqual(['Part 1', 'Part 1 (copy)', 'Chorus'])
    expect(part!.events.map((e) => e.chordId)).toEqual(song.parts[0].events.map((e) => e.chordId))
    expect(part!.events.map((e) => e.id)).not.toEqual(song.parts[0].events.map((e) => e.id))
  })

  it('moves and removes parts, but never the last one', () => {
    const { song } = songWithChords()
    const [a, b] = song.parts
    expect(movePart(song, b.id, -1).parts.map((p) => p.id)).toEqual([b.id, a.id])
    expect(movePart(song, a.id, -1)).toBe(song)
    const one = removePart(song, a.id)
    expect(one.parts.map((p) => p.id)).toEqual([b.id])
    expect(removePart(one, b.id)).toBe(one)
  })

  it('clamps tempo', () => {
    const song = createSong()
    expect(setBpm(song, 10).bpm).toBe(30)
    expect(setBpm(song, 120.4).bpm).toBe(120)
    expect(setBpm(song, Number.NaN)).toBe(song)
  })
})
