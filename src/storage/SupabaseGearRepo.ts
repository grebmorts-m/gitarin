import type { SupabaseClient } from '@supabase/supabase-js'
import { EMPTY_LIBRARY, readLibrary } from '../gear'
import type { GearLibrary } from '../gear'
import type { GearRepository } from './GearRepository'

/** A logged-in user's gear library: one row in `gear_libraries`. Row-level security limits it to this user. */
export class SupabaseGearRepo implements GearRepository {
  private readonly client: SupabaseClient
  private readonly userId: string

  constructor(client: SupabaseClient, userId: string) {
    this.client = client
    this.userId = userId
  }

  async load(): Promise<GearLibrary> {
    const { data, error } = await this.client.from('gear_libraries').select('data').eq('user_id', this.userId).maybeSingle()
    if (error) throw new Error(error.message)
    return (data && readLibrary(data.data)) || EMPTY_LIBRARY
  }

  async save(library: GearLibrary): Promise<void> {
    const { error } = await this.client
      .from('gear_libraries')
      .upsert({ user_id: this.userId, data: library, updated_at: new Date().toISOString() })
    if (error) throw new Error(error.message)
  }
}
