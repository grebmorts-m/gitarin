import type { SupabaseClient } from '@supabase/supabase-js'
import { isSong, LIMITS, upgradeSong } from '../songs'
import type { Song } from '../songs'
import type { SongRepository } from './SongRepository'

/** A logged-in user's songs in the `songs` table. Row-level security limits every query to this user. */
export class SupabaseRepo implements SongRepository {
  private readonly client: SupabaseClient
  private readonly userId: string

  constructor(client: SupabaseClient, userId: string) {
    this.client = client
    this.userId = userId
  }

  async list(): Promise<Song[]> {
    const { data, error } = await this.client.from('songs').select('id, data').order('updated_at', { ascending: false })
    if (error) throw new Error(error.message)
    // The row id is authoritative; skip documents that fail validation rather than crash the app.
    return (data ?? []).map((row: { id: string; data: unknown }) => upgradeSong({ ...(row.data as object), id: row.id })).filter(isSong)
  }

  async save(song: Song): Promise<void> {
    const { error } = await this.client.from('songs').upsert({
      id: song.id,
      user_id: this.userId,
      title: song.title.slice(0, LIMITS.maxTitle),
      data: song,
      created_at: song.createdAt,
      updated_at: song.updatedAt,
    })
    if (error) throw new Error(error.message)
  }

  async remove(id: string): Promise<void> {
    const { error } = await this.client.from('songs').delete().eq('id', id)
    if (error) throw new Error(error.message)
  }
}
