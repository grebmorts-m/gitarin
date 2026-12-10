import { createContext, useContext } from 'react'
import type { GearLibrary } from '../gear'
import type { StoreStatus } from './songStoreContext'

export interface GearStore {
  status: StoreStatus
  /** Why loading failed, when status is 'error'. */
  loadError: string | null
  library: GearLibrary
  /** True while a change is waiting to be written or being written. */
  saving: boolean
  /** Set when the last save failed; cleared by the next successful save. */
  saveError: string | null
  /** Applies a change to the library; saving happens shortly after. */
  update: (change: (library: GearLibrary) => GearLibrary) => void
  /** Loads the library again (e.g. after importing guest gear). */
  refresh: () => void
}

export const GearStoreContext = createContext<GearStore | null>(null)

export function useGearStore(): GearStore {
  const store = useContext(GearStoreContext)
  if (!store) throw new Error('useGearStore must be used inside GearStoreProvider')
  return store
}
