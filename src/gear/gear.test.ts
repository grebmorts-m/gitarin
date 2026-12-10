import { describe, expect, it } from 'vitest'
import {
  clampKnob,
  combosForSong,
  combosUsing,
  createCombo,
  createEquipment,
  EMPTY_LIBRARY,
  formatClock,
  formatSetting,
  isCombo,
  isEquipment,
  mergeLibraries,
  newComboItem,
  newControl,
  readLibrary,
  removeEquipment,
  saveCombo,
  saveEquipment,
} from '.'
import type { GearLibrary } from '.'

function rig() {
  const gain = newControl('knob', 'Gain')
  const voice = { ...newControl('switch2', 'Voice'), positions: ['Bright', 'Dark'] }
  const boost = newControl('button', 'Boost')
  const drive = createEquipment({ name: 'Blue drive', maker: 'Acme', controls: [gain, voice, boost] })
  const amp = createEquipment({ type: 'amp', name: 'Combo amp', controls: [newControl('switch3', 'Channel')] })
  let lib: GearLibrary = saveEquipment(saveEquipment(EMPTY_LIBRARY, drive), amp)
  const combo = { ...createCombo('Lead'), chain: [newComboItem(drive), newComboItem(amp)], songIds: ['song-1'] }
  lib = saveCombo(lib, combo)
  return { lib, drive: lib.equipment[0], amp: lib.equipment[1], combo: lib.combos[0], gain, voice, boost }
}

describe('clock positions', () => {
  it('formats knob hours like a clock', () => {
    expect(formatClock(7)).toBe('7:00')
    expect(formatClock(7.5)).toBe('7:30')
    expect(formatClock(12)).toBe('12:00')
    expect(formatClock(14.5)).toBe('2:30')
    expect(formatClock(17)).toBe('5:00')
  })

  it('snaps to half hours between 7:00 and 5:00', () => {
    expect(clampKnob(9.2)).toBe(9)
    expect(clampKnob(9.3)).toBe(9.5)
    expect(clampKnob(3)).toBe(7)
    expect(clampKnob(20)).toBe(17)
  })
})

describe('equipment', () => {
  it('starts combos at noon, off or the first position', () => {
    const { combo, drive, gain, voice, boost } = rig()
    expect(combo.chain[0]).toEqual({ equipmentId: drive.id, settings: { [gain.id]: 12, [voice.id]: 0, [boost.id]: 0 } })
  })

  it('tidies names and drops empty position names on save', () => {
    const c = { ...newControl('switch3', '  Mode '), positions: ['', ' ', ''] }
    const lib = saveEquipment(EMPTY_LIBRARY, createEquipment({ name: '  Fuzz  ', controls: [c] }))
    expect(lib.equipment[0].name).toBe('Fuzz')
    expect(lib.equipment[0].controls[0]).toEqual({ id: c.id, label: 'Mode', kind: 'switch3' })
  })

  it('keeps combos in step when controls change', () => {
    const { lib, drive, gain, voice } = rig()
    const set = saveCombo(lib, { ...lib.combos[0], chain: [{ ...lib.combos[0].chain[0], settings: { ...lib.combos[0].chain[0].settings, [gain.id]: 15.5 } }, lib.combos[0].chain[1]] })
    const level = newControl('knob', 'Level')
    // Voice becomes a 3-way toggle (its 0 still fits), Boost is removed, Level is new.
    const edited = { ...drive, controls: [gain, { ...voice, kind: 'switch3' as const, positions: undefined }, level] }
    const after = saveEquipment(set, edited)
    expect(after.combos[0].chain[0].settings).toEqual({ [gain.id]: 15.5, [voice.id]: 0, [level.id]: 12 })
  })

  it('takes deleted equipment out of every combo', () => {
    const { lib, drive, amp } = rig()
    expect(combosUsing(lib, drive.id)).toHaveLength(1)
    const after = removeEquipment(lib, drive.id)
    expect(after.equipment.map((e) => e.id)).toEqual([amp.id])
    expect(after.combos[0].chain.map((i) => i.equipmentId)).toEqual([amp.id])
  })
})

describe('combos', () => {
  it('summarises settings in words', () => {
    const { voice, boost, gain } = rig()
    expect(formatSetting(gain, 14)).toBe('2:00')
    expect(formatSetting(voice, 1)).toBe('Dark')
    expect(formatSetting(boost, 1)).toBe('On')
    expect(formatSetting(newControl('switch3', 'Mode'), 2)).toBe('III')
  })

  it('drops missing gear, repeated gear and unknown songs on save', () => {
    const { lib, drive } = rig()
    const combo = { ...lib.combos[0], chain: [...lib.combos[0].chain, newComboItem(drive), { equipmentId: 'gone', settings: {} }], songIds: ['song-1', 'deleted'] }
    const saved = saveCombo(lib, combo, ['song-1']).combos[0]
    expect(saved.chain).toHaveLength(2)
    expect(saved.songIds).toEqual(['song-1'])
  })

  it('finds the combos linked to a song', () => {
    const { lib } = rig()
    expect(combosForSong(lib, 'song-1').map((c) => c.name)).toEqual(['Lead'])
    expect(combosForSong(lib, 'song-2')).toEqual([])
  })
})

describe('stored libraries', () => {
  it('validates equipment and combos', () => {
    const { lib } = rig()
    expect(lib.equipment.every(isEquipment)).toBe(true)
    expect(lib.combos.every(isCombo)).toBe(true)
    expect(isEquipment({ ...lib.equipment[0], type: 'synth' })).toBe(false)
    expect(isEquipment({ ...lib.equipment[0], controls: [{ id: 'a', label: 'X', kind: 'switch2', positions: ['a', 'b', 'c'] }] })).toBe(false)
    expect(isCombo({ ...lib.combos[0], chain: [{ equipmentId: 'x', settings: { a: 'loud' } }] })).toBe(false)
  })

  it('keeps the good items and skips broken ones', () => {
    const { lib } = rig()
    const read = readLibrary({ equipment: [lib.equipment[0], { nope: true }], combos: 'broken' })
    expect(read).toEqual({ equipment: [lib.equipment[0]], combos: [] })
    expect(readLibrary(null)).toBeNull()
    expect(readLibrary([1, 2])).toBeNull()
  })

  it('merges a guest library into an account with fresh ids and remapped song links', () => {
    const { lib } = rig()
    const merged = mergeLibraries(EMPTY_LIBRARY, lib, new Map([['song-1', 'song-1-copy']]))
    expect(merged.equipment).toHaveLength(2)
    expect(merged.equipment[0].id).not.toBe(lib.equipment[0].id)
    expect(merged.combos[0].chain.map((i) => i.equipmentId)).toEqual(merged.equipment.map((e) => e.id))
    expect(merged.combos[0].songIds).toEqual(['song-1-copy'])
  })
})
