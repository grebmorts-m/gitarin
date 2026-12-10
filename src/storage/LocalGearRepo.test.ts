import { describe, expect, it } from 'vitest'
import { createEquipment, EMPTY_LIBRARY, saveEquipment } from '../gear'
import { LocalGearRepo } from './LocalGearRepo'
import { importGear } from './importGear'

function memory() {
  const data = new Map<string, string>()
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  }
}

describe('LocalGearRepo', () => {
  it('saves and loads a library', async () => {
    const repo = new LocalGearRepo(memory())
    expect(await repo.load()).toEqual(EMPTY_LIBRARY)
    const lib = saveEquipment(EMPTY_LIBRARY, createEquipment({ name: 'Fuzz' }))
    await repo.save(lib)
    expect(await repo.load()).toEqual(lib)
  })

  it('treats corrupt storage as empty', async () => {
    const store = memory()
    store.setItem('gitarin.gear.v1', '{not json')
    expect(await new LocalGearRepo(store).load()).toEqual(EMPTY_LIBRARY)
  })
})

describe('importGear', () => {
  it('adds guest gear to the account and clears the browser copy', async () => {
    const guest = new LocalGearRepo(memory())
    const account = new LocalGearRepo(memory())
    await guest.save(saveEquipment(EMPTY_LIBRARY, createEquipment({ name: 'Fuzz' })))
    await account.save(saveEquipment(EMPTY_LIBRARY, createEquipment({ name: 'Amp' })))
    expect(await importGear(guest, account, new Map())).toBe(1)
    expect((await account.load()).equipment.map((e) => e.name)).toEqual(['Amp', 'Fuzz'])
    expect(await guest.load()).toEqual(EMPTY_LIBRARY)
    expect(await importGear(guest, account, new Map())).toBe(0)
  })
})
