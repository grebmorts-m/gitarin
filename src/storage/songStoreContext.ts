import { createContext, useContext } from 'react'
import type { createSong } from '../songs'
import type { Song } from '../songs'

export type StoreStatus = 'loading' | 'ready' | 'error'

export interface SongStore {
  status: StoreStatus
  /** Most recently updated first. */
  songs: Song[]
  /** True while an edit is waiting to be written or being written. */
  saving: boolean
  /** Set when the last save failed; cleared by the next successful save. */
  saveError: string | null
  create: (init?: Parameters<typeof createSong>[0]) => Song
  /** Applies a change to a song; saving happens shortly after (debounced). */
  update: (id: string, change: (song: Song) => Song) => void
  duplicate: (id: string) => Song | null
  remove: (id: string) => Promise<void>
  /** Reloads the list from storage (e.g. after importing songs). */
  refresh: () => void
}

export const SongStoreContext = createContext<SongStore | null>(null)

export function useSongStore(): SongStore {
  const store = useContext(SongStoreContext)
  if (!store) throw new Error('useSongStore must be used inside SongStoreProvider')
  return store
}
