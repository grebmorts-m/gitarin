import { describe, expect, it } from 'vitest'
import { findPreset, isValidTuning, STANDARD_TUNING, TUNING_PRESETS, tuningLabel } from './tunings'

describe('tunings', () => {
  it('has valid presets with unique ids', () => {
    for (const p of TUNING_PRESETS) expect(isValidTuning(p.notes), p.id).toBe(true)
    expect(new Set(TUNING_PRESETS.map((p) => p.id)).size).toBe(TUNING_PRESETS.length)
  })

  it('rejects tunings without octaves, bad notes or the wrong length', () => {
    expect(isValidTuning(['E', 'A', 'D', 'G', 'B', 'E'])).toBe(false)
    expect(isValidTuning(['E2', 'A2', 'D3', 'G3', 'B3'])).toBe(false)
    expect(isValidTuning(['E2', 'A2', 'D3', 'G3', 'B3', 'X4'])).toBe(false)
  })

  it('finds presets, treating enharmonic spellings as equal', () => {
    expect(findPreset(STANDARD_TUNING)?.id).toBe('standard')
    expect(findPreset(['D#2', 'G#2', 'C#3', 'F#3', 'A#3', 'D#4'])?.id).toBe('half-down')
    expect(findPreset(['C2', 'A2', 'D3', 'G3', 'B3', 'E4'])).toBeUndefined()
  })

  it('makes short labels', () => {
    expect(tuningLabel(STANDARD_TUNING)).toBe('EADGBE')
  })
})
