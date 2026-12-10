import { describe, expect, it } from 'vitest'
import { describeChange } from './describeChange'
import { isSong } from './guards'
import { minBarsForPart, moveNote, noteAt, notesCovering, placeNote, removeNote, resizeNoteEnd, setNoteFret, stringNames } from './melody'
import { createSong, duplicatePart, duplicateSong, playablePart, setMixLevel, setPartBars, setPartNotes, setSongGear } from './songOps'
import type { MelodyNote } from './types'

const n = (id: string, string: number, fret: number, start: number, length = 2): MelodyNote => ({ id, string, fret, start, length })
const TOTAL = 64

describe('melody editing', () => {
  const notes = [n('a', 5, 0, 0), n('b', 5, 1, 4), n('c', 4, 1, 0, 8)]

  it('places a note, shortened to the free space on its string', () => {
    expect(placeNote(notes, n('d', 5, 3, 2, 4), TOTAL)?.find((x) => x.id === 'd')?.length).toBe(2)
    expect(placeNote(notes, n('d', 3, 2, 0), TOTAL)).toHaveLength(4)
  })

  it('refuses a busy step, a fret off the neck and a step past the end', () => {
    expect(placeNote(notes, n('d', 5, 3, 1), TOTAL)).toBeNull()
    expect(placeNote(notes, n('d', 2, 16, 0), TOTAL)).toBeNull()
    expect(placeNote(notes, n('d', 2, 0, TOTAL), TOTAL)).toBeNull()
  })

  it('lets different strings overlap but not the same string', () => {
    expect(moveNote(notes, 'a', 4, 0, TOTAL)).toBeNull()
    expect(moveNote(notes, 'a', 3, 0, TOTAL)?.find((x) => x.id === 'a')?.string).toBe(3)
    expect(moveNote(notes, 'a', 5, 2, TOTAL)?.find((x) => x.id === 'a')?.start).toBe(2)
  })

  it('changes a fret, resizes to the next note and removes', () => {
    expect(setNoteFret(notes, 'a', 12).find((x) => x.id === 'a')?.fret).toBe(12)
    expect(setNoteFret(notes, 'a', 99)).toBe(notes)
    expect(resizeNoteEnd(notes, 'a', 10, TOTAL).find((x) => x.id === 'a')?.length).toBe(4)
    expect(resizeNoteEnd(notes, 'b', 100, TOTAL).find((x) => x.id === 'b')?.length).toBe(TOTAL - 4)
    expect(removeNote(notes, 'a')).toHaveLength(2)
  })

  it('finds notes at and covering a step', () => {
    expect(noteAt(notes, 4, 7)?.id).toBe('c')
    expect(noteAt(notes, 4, 8)).toBeUndefined()
    expect(notesCovering(notes, 1).map((x) => x.id).sort()).toEqual(['a', 'c'])
  })
})

describe('melody in songs', () => {
  const song = createSong()
  const partId = song.parts[0].id
  const withMelody = setPartNotes(song, partId, [n('a', 5, 0, 0), n('b', 4, 3, 40)])

  it('is valid, optional, and dropped when emptied', () => {
    expect(isSong(withMelody)).toBe(true)
    expect('notes' in song.parts[0]).toBe(false)
    expect('notes' in setPartNotes(withMelody, partId, []).parts[0]).toBe(false)
  })

  it('rejects overlapping notes on a string, bad frets and notes past the end', () => {
    const bad = (notes: MelodyNote[]) => isSong({ ...song, parts: [{ ...song.parts[0], notes }] })
    expect(bad([n('a', 5, 0, 0, 4), n('b', 5, 2, 2)])).toBe(false)
    expect(bad([n('a', 5, 0, 0, 4), n('b', 4, 2, 2)])).toBe(true)
    expect(bad([n('a', 6, 0, 0)])).toBe(false)
    expect(bad([n('a', 5, 16, 0)])).toBe(false)
    expect(bad([n('a', 5, 0, 127)])).toBe(false)
  })

  it('keeps bars long enough for the melody', () => {
    expect(minBarsForPart(withMelody.parts[0])).toBe(3)
    expect(setPartBars(withMelody, partId, 1).parts[0].bars).toBe(3)
  })

  it('copies melodies with fresh ids', () => {
    const dup = duplicatePart(withMelody, partId).part!
    expect(dup.notes?.map((x) => x.fret)).toEqual([0, 3])
    expect(dup.notes?.[0].id).not.toBe('a')
    expect(duplicateSong(withMelody).parts[0].notes?.[0].id).not.toBe('a')
  })

  it('hands notes to the player', () => {
    expect(playablePart(withMelody, withMelody.parts[0]).notes).toHaveLength(2)
    expect(playablePart(song, song.parts[0]).notes).toEqual([])
  })

  it('names melody edits for undo', () => {
    const notes = withMelody.parts[0].notes!
    const edit = (next: MelodyNote[]) => describeChange(withMelody, setPartNotes(withMelody, partId, next))
    expect(describeChange(song, setPartNotes(song, partId, [n('a', 5, 0, 0)]))).toBe('add note')
    expect(edit([notes[0]])).toBe('remove note')
    expect(edit([])).toBe('remove melody')
    expect(edit([{ ...notes[0], start: 4 }, notes[1]])).toBe('move note')
    expect(edit([{ ...notes[0], fret: 5 }, notes[1]])).toBe('change note')
    expect(edit([{ ...notes[0], length: 4 }, notes[1]])).toBe('resize note')
  })
})

describe('stringNames', () => {
  it('names strings from the tuning, with the high e in lower case', () => {
    expect(stringNames(['E2', 'A2', 'D3', 'G3', 'B3', 'E4'])).toEqual(['E', 'A', 'D', 'G', 'B', 'e'])
    expect(stringNames(['D2', 'A2', 'D3', 'G3', 'A3', 'D4'])).toEqual(['D', 'A', 'd', 'G', 'a', 'd'])
  })
})

describe('song mix', () => {
  const song = createSong()

  it('sets levels, clamps them and drops a mix back at full', () => {
    const quiet = setMixLevel(song, 'chords', 40)
    expect(quiet.mix).toEqual({ chords: 40, melody: 100 })
    expect(setMixLevel(song, 'melody', 140).mix).toBeUndefined()
    expect(setMixLevel(quiet, 'chords', 100).mix).toBeUndefined()
    expect(setMixLevel(song, 'melody', -5).mix).toEqual({ chords: 100, melody: 0 })
  })

  it('is validated, reaches the player and names its undo step', () => {
    expect(isSong(setMixLevel(song, 'chords', 40))).toBe(true)
    expect(isSong({ ...song, mix: { chords: 101, melody: 50 } })).toBe(false)
    expect(isSong({ ...song, mix: { chords: 50 } })).toBe(false)
    expect(playablePart(song, song.parts[0]).mix).toEqual({ chords: 100, melody: 100 })
    expect(describeChange(song, setMixLevel(song, 'chords', 40))).toBe('change chord volume')
    expect(describeChange(song, setMixLevel(song, 'melody', 40))).toBe('change melody volume')
  })
})

describe('song gear setup', () => {
  const song = createSong()
  const setup = [{ equipmentId: 'drive', settings: { gain: 14.5, voice: 1 } }]

  it('sets and clears the setup, dropping it when empty', () => {
    const withGear = setSongGear(song, setup)
    expect(withGear.gear).toEqual(setup)
    expect('gear' in setSongGear(withGear, [])).toBe(false)
    expect(setSongGear(song, [])).toBe(song)
  })

  it('is validated and names its undo step', () => {
    expect(isSong(setSongGear(song, setup))).toBe(true)
    expect(isSong({ ...song, gear: [...setup, ...setup] })).toBe(false)
    expect(isSong({ ...song, gear: [{ equipmentId: 'x', settings: { a: 'loud' } }] })).toBe(false)
    expect(describeChange(song, setSongGear(song, setup))).toBe('change gear setup')
  })
})
