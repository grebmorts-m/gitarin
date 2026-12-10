import { mergeLibraries } from '../gear'
import type { GearRepository } from './GearRepository'
import type { LocalGearRepo } from './LocalGearRepo'

/**
 * Moves a guest's gear library into an account, adding to what the account already has.
 * Combos' song links follow `songIdMap` (guest song id → imported copy). The guest copy is
 * cleared only after the account copy was saved. Returns how many items moved.
 */
export async function importGear(from: LocalGearRepo, to: GearRepository, songIdMap: Map<string, string>): Promise<number> {
  const guest = await from.load()
  const count = guest.equipment.length + guest.combos.length
  if (count === 0) return 0
  const account = await to.load()
  await to.save(mergeLibraries(account, guest, songIdMap))
  await from.clear()
  return count
}
