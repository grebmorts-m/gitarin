import type { Song } from '../songs'

/**
 * Where songs live. Guests use browser storage; logged-in users (phase 6)
 * use Supabase. The UI only ever talks to this interface.
 */
export interface SongRepository {
  /** Every song, most recently updated first. */
  list(): Promise<Song[]>
  /** Creates or replaces a song. */
  save(song: Song): Promise<void>
  remove(id: string): Promise<void>
  /** Optional: calls back when songs change outside this page (e.g. in another tab). Returns an unsubscribe. */
  subscribe?(onChange: () => void): () => void
}
