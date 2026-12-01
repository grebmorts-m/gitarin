import { describe, expect, it } from 'vitest'
import { resonanceFor, SOUND } from './guitar'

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
