import { isValidTuning } from './tunings'
import type { Frets, Tuning } from './types'

export const MAX_FRET = 15

export function isFrets(value: unknown): value is Frets {
  return (
    Array.isArray(value) &&
    value.length === 6 &&
    value.every((f) => f === null || (Number.isInteger(f) && f >= 0 && f <= MAX_FRET))
  )
}

export function isTuning(value: unknown): value is Tuning {
  return Array.isArray(value) && value.every((n) => typeof n === 'string') && isValidTuning(value)
}

export const MUTED: Frets = [null, null, null, null, null, null]
