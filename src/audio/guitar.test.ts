import { describe, expect, it } from 'vitest'
import { levelToDb, resonanceFor, SOUND } from './guitar'

describe('resonanceFor', () => {
  it('rings longer for longer chords', () => {
    expect(resonanceFor(330, 4)).toBeGreaterThan(resonanceFor(330, 1))
  })

  it('gives high strings more feedback than low ones for the same length', () => {
    expect(resonanceFor(330, 2)).toBeGreaterThan(resonanceFor(82, 2))
  })

  it('never rings shorter than the natural decay', () => {
    expect(resonanceFor(82, 0.01)).toBe(SOUND.resonance)
  })

  it('caps the feedback so a string always dies away', () => {
    expect(resonanceFor(1000, 60)).toBeLessThan(1)
    expect(resonanceFor(1000, 60)).toBe(resonanceFor(1000, 600))
  })
})

describe('levelToDb', () => {
  it('keeps the sound’s own level at 100 %, falls off evenly and is silent at 0', () => {
    expect(levelToDb(-8, 100)).toBe(-8)
    expect(levelToDb(-8, 50)).toBeCloseTo(-20.04, 1)
    expect(levelToDb(-8, 10)).toBeCloseTo(-48, 5)
    expect(levelToDb(-8, 0)).toBe(-Infinity)
  })
})
