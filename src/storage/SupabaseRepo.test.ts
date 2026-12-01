import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { createSong } from '../songs'
import { SupabaseRepo } from './SupabaseRepo'

/** Records calls made through the tiny part of the query builder the repo uses. */
function fakeClient(rows: { id: string; data: unknown }[], error: { message: string } | null = null) {
  const calls: unknown[][] = []
  const result = { data: rows, error }
  const builder = {
    select: (...a: unknown[]) => (calls.push(['select', ...a]), builder),
    order: (...a: unknown[]) => (calls.push(['order', ...a]), Promise.resolve(result)),
    upsert: (...a: unknown[]) => (calls.push(['upsert', ...a]), Promise.resolve({ error })),
    delete: () => (calls.push(['delete']), builder),
    eq: (...a: unknown[]) => (calls.push(['eq', ...a]), Promise.resolve({ error })),
  }
  const client = { from: (table: string) => (calls.push(['from', table]), builder) }
  return { client: client as unknown as SupabaseClient, calls }
}

describe('SupabaseRepo', () => {
  it('lists newest first and drops invalid documents', async () => {
    const good = createSong({ title: 'Good' })
    const { client, calls } = fakeClient([
      { id: good.id, data: good },
      { id: 'x', data: { title: 'broken' } },
    ])
    const songs = await new SupabaseRepo(client, 'user-1').list()
    expect(songs.map((s) => s.title)).toEqual(['Good'])
    expect(calls).toEqual([
      ['from', 'songs'],
      ['select', 'id, data'],
      ['order', 'updated_at', { ascending: false }],
    ])
  })

  it('upserts the whole song with denormalized columns', async () => {
    const song = { ...createSong(), title: 'T'.repeat(150) }
    const { client, calls } = fakeClient([])
    await new SupabaseRepo(client, 'user-1').save(song)
    const [, payload] = calls.find((c) => c[0] === 'upsert')!
    expect(payload).toMatchObject({ id: song.id, user_id: 'user-1', data: song, created_at: song.createdAt, updated_at: song.updatedAt })
    expect((payload as { title: string }).title).toHaveLength(100)
  })

  it('deletes by id', async () => {
    const { client, calls } = fakeClient([])
    await new SupabaseRepo(client, 'u').remove('song-9')
    expect(calls.slice(1)).toEqual([['delete'], ['eq', 'id', 'song-9']])
  })

  it('turns Supabase errors into exceptions', async () => {
    const { client } = fakeClient([], { message: 'permission denied' })
    const repo = new SupabaseRepo(client, 'u')
    await expect(repo.list()).rejects.toThrow('permission denied')
    await expect(repo.save(createSong())).rejects.toThrow('permission denied')
    await expect(repo.remove('a')).rejects.toThrow('permission denied')
  })
})
