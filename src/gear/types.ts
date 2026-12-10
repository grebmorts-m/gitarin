/** What kind of gear a piece of equipment is. */
export const GEAR_TYPES = ['pedal', 'amp', 'guitar', 'multi', 'other'] as const
export type GearType = (typeof GEAR_TYPES)[number]

export const GEAR_TYPE_LABELS: Record<GearType, string> = {
  pedal: 'Pedal',
  amp: 'Amp',
  guitar: 'Guitar',
  multi: 'Multi-effects',
  other: 'Other',
}

/** The kinds of control a piece of equipment can have. */
export const CONTROL_KINDS = ['knob', 'switch2', 'switch3', 'button'] as const
export type ControlKind = (typeof CONTROL_KINDS)[number]

export const CONTROL_KIND_LABELS: Record<ControlKind, string> = {
  knob: 'Knob',
  switch2: '2-way switch',
  switch3: '3-way toggle',
  button: 'Button (on/off)',
}

export interface Control {
  id: string
  label: string
  kind: ControlKind
  /** Optional names for a switch's positions: 2 for a 2-way switch, 3 for a 3-way toggle. Empty names fall back to I / II / III. */
  positions?: string[]
}

export interface Equipment {
  id: string
  type: GearType
  name: string
  /** Manufacturer; may be empty. */
  maker: string
  controls: Control[]
  createdAt: string
  updatedAt: string
}

/**
 * A control's position in a combo.
 * - knob: clock hours from 7 (7:00, all the way down) to 17 (5:00, all the way up), in half-hour steps
 * - 2-way switch: 0 or 1; 3-way toggle: 0, 1 or 2
 * - button: 0 off, 1 on
 */
export type Setting = number

export interface ComboItem {
  equipmentId: string
  /** Keyed by control id. */
  settings: Record<string, Setting>
}

export interface Combo {
  id: string
  name: string
  /** Gear in signal order: guitar first, amp last. */
  chain: ComboItem[]
  /** Songs this combo is used in. */
  songIds: string[]
  createdAt: string
  updatedAt: string
}

/** All of one user's gear and combos, saved as one document. */
export interface GearLibrary {
  equipment: Equipment[]
  combos: Combo[]
}

export const EMPTY_LIBRARY: GearLibrary = { equipment: [], combos: [] }

export const KNOB_MIN = 7
export const KNOB_MAX = 17
export const KNOB_STEP = 0.5

export const GEAR_LIMITS = {
  maxName: 60,
  maxLabel: 30,
  maxControls: 24,
  maxChain: 16,
  maxEquipment: 500,
  maxCombos: 500,
} as const
