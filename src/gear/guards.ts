import { CONTROL_KINDS, GEAR_LIMITS, GEAR_TYPES, KNOB_MAX, KNOB_MIN, KNOB_STEP } from './types'
import type { Combo, ComboItem, Control, Equipment, GearLibrary } from './types'

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isStr = (v: unknown, max = Infinity): v is string => typeof v === 'string' && v.length <= max

export function isControl(v: unknown): v is Control {
  if (!isObj(v) || !isStr(v.id) || !isStr(v.label, GEAR_LIMITS.maxLabel)) return false
  if (!(CONTROL_KINDS as readonly unknown[]).includes(v.kind)) return false
  if (v.positions === undefined) return true
  const count = v.kind === 'switch2' ? 2 : v.kind === 'switch3' ? 3 : 0
  return Array.isArray(v.positions) && v.positions.length === count && v.positions.every((p) => isStr(p, GEAR_LIMITS.maxLabel))
}

export function isEquipment(v: unknown): v is Equipment {
  return (
    isObj(v) && isStr(v.id) && (GEAR_TYPES as readonly unknown[]).includes(v.type) && isStr(v.name, GEAR_LIMITS.maxName) &&
    isStr(v.maker, GEAR_LIMITS.maxName) && Array.isArray(v.controls) && v.controls.length <= GEAR_LIMITS.maxControls &&
    v.controls.every(isControl) && new Set(v.controls.map((c: Control) => c.id)).size === v.controls.length &&
    isStr(v.createdAt) && isStr(v.updatedAt)
  )
}

/** Any value a setting could hold; whether it suits its control is checked by `isValidSetting`. */
const isSettingValue = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

export function isComboItem(v: unknown): v is ComboItem {
  return isObj(v) && isStr(v.equipmentId) && isObj(v.settings) && Object.values(v.settings).every(isSettingValue)
}

export function isCombo(v: unknown): v is Combo {
  return (
    isObj(v) && isStr(v.id) && isStr(v.name, GEAR_LIMITS.maxName) && Array.isArray(v.chain) && v.chain.length <= GEAR_LIMITS.maxChain &&
    v.chain.every(isComboItem) && Array.isArray(v.songIds) && v.songIds.every((s) => isStr(s)) && isStr(v.createdAt) && isStr(v.updatedAt)
  )
}

/** Whether a stored setting fits its control. */
export function isValidSetting(control: Control, value: number): boolean {
  switch (control.kind) {
    case 'knob':
      return value >= KNOB_MIN && value <= KNOB_MAX && Number.isInteger((value - KNOB_MIN) / KNOB_STEP)
    case 'switch2':
    case 'button':
      return value === 0 || value === 1
    case 'switch3':
      return value === 0 || value === 1 || value === 2
  }
}

/**
 * Reads a stored library, keeping every valid item and skipping broken ones, so one bad entry
 * never hides the rest. Returns null when the value isn't a library at all.
 */
export function readLibrary(v: unknown): GearLibrary | null {
  if (!isObj(v)) return null
  const equipment = Array.isArray(v.equipment) ? v.equipment.filter(isEquipment) : []
  const combos = Array.isArray(v.combos) ? v.combos.filter(isCombo) : []
  return { equipment, combos }
}
