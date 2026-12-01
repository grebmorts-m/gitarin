import { describe, expect, it } from 'vitest'
import { createSong } from '../songs'
import { LocalRepo } from './LocalRepo'

function memoryStorage() {
  const map = new Map<string, string>()
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
  }
}

describe('LocalRepo', () => {
  it('saves, updates, lists newest first and removes', async () => {
    const storage = memoryStorage()
    const repo = new LocalRepo(storage, 'k')
    const a = createSong({ title: 'A', now: new Date('2026-01-01') })
    const b = createSong({ title: 'B', now: new Date('2026-02-01') })
    await repo.save(a)
    await repo.save(b)
    expect((await repo.list()).map((s) => s.title)).toEqual(['B', 'A'])

    await repo.save({ ...a, title: 'A2', updatedAt: '2026-03-01T00:00:00.000Z' })
    expect((await repo.list()).map((s) => s.title)).toEqual(['A2', 'B'])

    await repo.remove(b.id)
    expect((await repo.list()).map((s) => s.title)).toEqual(['A2'])
  })

  it('skips corrupt songs and survives corrupt JSON', async () => {
    const storage = memoryStorage()
    const repo = new LocalRepo(storage, 'k')
    storage.map.set('k', JSON.stringify([createSong({ title: 'ok' }), { title: 'broken' }]))
    expect((await repo.list()).map((s) => s.title)).toEqual(['ok'])
    storage.map.set('k', '{not json')
    expect(await repo.list()).toEqual([])
  })
})
