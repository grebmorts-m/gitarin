import { describe, expect, it } from 'vitest'
import { chromaOf, fretsToMidi, pitchClassName, soundedNotes } from './notes'
import { STANDARD_TUNING } from './tunings'

describe('notes', () => {
  it('spells pitch classes the guitar-chart way', () => {
    expect([1, 3, 6, 8, 10].map(pitchClassName)).toEqual(['C#', 'Eb', 'F#', 'Ab', 'Bb'])
    expect(pitchClassName(-1)).toBe('B')
    expect(pitchClassName(14)).toBe('D')
  })

  it('converts frets to MIDI numbers, keeping muted strings null', () => {
    expect(fretsToMidi([null, 3, 2, 0, 1, 0], STANDARD_TUNING)).toEqual([null, 48, 52, 55, 60, 64])
  })

  it('lists sounded notes with octaves', () => {
    expect(soundedNotes([null, 3, 2, 0, 1, 0], STANDARD_TUNING)).toEqual(['C3', 'E3', 'G3', 'C4', 'E4'])
  })

  it('reads chroma from note names, enharmonics included', () => {
    expect(chromaOf('Bb')).toBe(10)
    expect(chromaOf('A#3')).toBe(10)
    expect(() => chromaOf('H')).toThrow()
  })
})
