import type { GearLibrary } from '../gear'

/** Where a user's gear library lives: browser storage for guests, Supabase when logged in. */
export interface GearRepository {
  load(): Promise<GearLibrary>
  save(library: GearLibrary): Promise<void>
  /** Optional: calls back when the library changes outside this page (e.g. in another tab). Returns an unsubscribe. */
  subscribe?(onChange: () => void): () => void
}
