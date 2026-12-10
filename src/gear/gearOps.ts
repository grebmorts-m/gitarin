import { isValidSetting } from './guards'
import { GEAR_LIMITS, KNOB_MAX, KNOB_MIN, KNOB_STEP } from './types'
import type { Combo, ComboItem, Control, ControlKind, Equipment, GearLibrary, GearType, Setting } from './types'

export const newGearId = (): string => crypto.randomUUID()
const now = () => new Date().toISOString()

/** 12:00, the middle of a knob's travel. */
export const KNOB_NOON = 12

export function defaultSetting(control: Control): Setting {
  return control.kind === 'knob' ? KNOB_NOON : 0
}

/** Clock hours as a time: 7.5 → "7:30", 14 → "2:00", 17 → "5:00". */
export function formatClock(hours: number): string {
  const h = Math.floor(hours)
  const m = Math.round((hours - h) * 60)
  const h12 = ((h + 11) % 12) + 1
  return `${h12}:${String(m).padStart(2, '0')}`
}

/** Snaps any number to a knob position (7:00–5:00 in half hours). */
export function clampKnob(hours: number): Setting {
  const snapped = Math.round((hours - KNOB_MIN) / KNOB_STEP) * KNOB_STEP + KNOB_MIN
  return Math.min(KNOB_MAX, Math.max(KNOB_MIN, snapped))
}

/** A switch position's display name: its given name, or I / II / III. */
export function positionName(control: Control, index: number): string {
  const given = control.positions?.[index]?.trim()
  return given || ['I', 'II', 'III'][index]
}

/** How a setting reads in a summary: "2:30", "Bright", "On". */
export function formatSetting(control: Control, value: Setting): string {
  if (control.kind === 'knob') return formatClock(value)
  if (control.kind === 'button') return value === 1 ? 'On' : 'Off'
  return positionName(control, value)
}

export function positionCount(kind: ControlKind): number {
  return kind === 'switch2' ? 2 : kind === 'switch3' ? 3 : 0
}

export function newControl(kind: ControlKind = 'knob', label = ''): Control {
  return { id: newGearId(), label, kind }
}

/** Tidies a control for saving: trimmed label, position names only for switches and only if any were given. */
export function cleanControl(control: Control): Control {
  const count = positionCount(control.kind)
  const names = (control.positions ?? []).slice(0, count).map((p) => p.trim().slice(0, GEAR_LIMITS.maxLabel))
  while (names.length < count) names.push('')
  const base = { id: control.id, label: control.label.trim().slice(0, GEAR_LIMITS.maxLabel), kind: control.kind }
  return count && names.some(Boolean) ? { ...base, positions: names } : base
}

export function createEquipment(init: { type?: GearType; name?: string; maker?: string; controls?: Control[] } = {}): Equipment {
  const t = now()
  return { id: newGearId(), type: init.type ?? 'pedal', name: init.name ?? '', maker: init.maker ?? '', controls: init.controls ?? [], createdAt: t, updatedAt: t }
}

/** Keeps a combo item's settings in step with its equipment: drops settings for removed controls, fills in new ones. */
export function reconcileItem(item: ComboItem, equipment: Equipment): ComboItem {
  const settings: Record<string, Setting> = {}
  for (const c of equipment.controls) {
    const v = item.settings[c.id]
    settings[c.id] = v !== undefined && isValidSetting(c, v) ? v : defaultSetting(c)
  }
  return { ...item, settings }
}

/** Adds or replaces equipment, bringing every combo that uses it into line with its controls. */
export function saveEquipment(lib: GearLibrary, equipment: Equipment): GearLibrary {
  const cleaned: Equipment = {
    ...equipment,
    name: equipment.name.trim().slice(0, GEAR_LIMITS.maxName),
    maker: equipment.maker.trim().slice(0, GEAR_LIMITS.maxName),
    controls: equipment.controls.slice(0, GEAR_LIMITS.maxControls).map(cleanControl),
    updatedAt: now(),
  }
  const exists = lib.equipment.some((e) => e.id === cleaned.id)
  const list = exists ? lib.equipment.map((e) => (e.id === cleaned.id ? cleaned : e)) : [...lib.equipment, cleaned]
  const combos = lib.combos.map((c) =>
    c.chain.some((i) => i.equipmentId === cleaned.id)
      ? { ...c, chain: c.chain.map((i) => (i.equipmentId === cleaned.id ? reconcileItem(i, cleaned) : i)) }
      : c,
  )
  return { equipment: list, combos }
}

/** The combos that include this equipment. */
export function combosUsing(lib: GearLibrary, equipmentId: string): Combo[] {
  return lib.combos.filter((c) => c.chain.some((i) => i.equipmentId === equipmentId))
}

/** Removes equipment and takes it out of every combo. */
export function removeEquipment(lib: GearLibrary, equipmentId: string): GearLibrary {
  return {
    equipment: lib.equipment.filter((e) => e.id !== equipmentId),
    combos: lib.combos.map((c) =>
      c.chain.some((i) => i.equipmentId === equipmentId) ? { ...c, chain: c.chain.filter((i) => i.equipmentId !== equipmentId) } : c,
    ),
  }
}

export function createCombo(name = ''): Combo {
  const t = now()
  return { id: newGearId(), name, chain: [], songIds: [], createdAt: t, updatedAt: t }
}

/** A chain item for this equipment, every control at its default. */
export function newComboItem(equipment: Equipment): ComboItem {
  return reconcileItem({ equipmentId: equipment.id, settings: {} }, equipment)
}

/**
 * Adds or replaces a combo. Gear that no longer exists and songs not in `songIds`
 * (when given, the user's current songs) are dropped.
 */
export function saveCombo(lib: GearLibrary, combo: Combo, knownSongIds?: string[]): GearLibrary {
  const byId = new Map(lib.equipment.map((e) => [e.id, e]))
  const seen = new Set<string>()
  const chain = combo.chain
    .filter((i) => byId.has(i.equipmentId) && !seen.has(i.equipmentId) && seen.add(i.equipmentId))
    .slice(0, GEAR_LIMITS.maxChain)
    .map((i) => reconcileItem(i, byId.get(i.equipmentId)!))
  const songIds = [...new Set(combo.songIds)].filter((id) => !knownSongIds || knownSongIds.includes(id))
  const cleaned: Combo = { ...combo, name: combo.name.trim().slice(0, GEAR_LIMITS.maxName), chain, songIds, updatedAt: now() }
  const exists = lib.combos.some((c) => c.id === cleaned.id)
  return { ...lib, combos: exists ? lib.combos.map((c) => (c.id === cleaned.id ? cleaned : c)) : [...lib.combos, cleaned] }
}

export function removeCombo(lib: GearLibrary, comboId: string): GearLibrary {
  return { ...lib, combos: lib.combos.filter((c) => c.id !== comboId) }
}

/** Combos linked to a song, by name. */
export function combosForSong(lib: GearLibrary, songId: string): Combo[] {
  return lib.combos.filter((c) => c.songIds.includes(songId))
}

/**
 * Adds a guest's library to an account's. Items get fresh ids so they can't clash; combos follow
 * their gear's new ids, and song links follow `songIdMap` (old song id → imported copy's id).
 */
export function mergeLibraries(into: GearLibrary, from: GearLibrary, songIdMap: Map<string, string> = new Map()): GearLibrary {
  const gearIds = new Map(from.equipment.map((e) => [e.id, newGearId()]))
  const equipment = from.equipment.map((e) => ({ ...e, id: gearIds.get(e.id)! }))
  const combos = from.combos.map((c) => ({
    ...c,
    id: newGearId(),
    chain: c.chain.filter((i) => gearIds.has(i.equipmentId)).map((i) => ({ ...i, equipmentId: gearIds.get(i.equipmentId)! })),
    songIds: c.songIds.map((id) => songIdMap.get(id) ?? id),
  }))
  return { equipment: [...into.equipment, ...equipment], combos: [...into.combos, ...combos] }
}
