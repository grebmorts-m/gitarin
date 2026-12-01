import { describe, expect, it } from 'vitest'
import { addToPalette, createSong, isSong, setPartEvents } from '../songs'
import type { Song } from '../songs'
import type { SongRepository } from './SongRepository'
import { importSongs } from './importSongs'

class MemoryRepo implements SongRepository {
  songs: Song[]
  failOnSave: number
  constructor(songs: Song[] = [], failOnSave = Infinity) {
    this.songs = songs
    this.failOnSave = failOnSave
  }
  async list() {
    return [...this.songs]
  }
  async save(song: Song) {
    if (this.songs.length >= this.failOnSave) throw new Error('quota')
    this.songs = [...this.songs.filter((s) => s.id !== song.id), song]
  }
  async remove(id: string) {
    this.songs = this.songs.filter((s) => s.id !== id)
  }
}

function songWithChord(title: string) {
  const { song, chord } = addToPalette(createSong({ title, now: new Date('2026-05-01') }), { name: 'C', frets: [null, 3, 2, 0, 1, 0] })
  return setPartEvents(song, song.parts[0].id, [{ id: 'e', chordId: chord.id, start: 0, length: 16 }])
}

describe('importSongs', () => {
  it('moves every song, with fresh ids and intact content', async () => {
    const a = songWithChord('A')
    const local = new MemoryRepo([a, songWithChord('B')])
    const remote = new MemoryRepo()
    expect(await importSongs(local, remote)).toBe(2)
    expect(local.songs).toEqual([])
    expect(remote.songs.map((s) => s.title).sort()).toEqual(['A', 'B'])
    const copy = remote.songs.find((s) => s.title === 'A')!
    expect(copy.id).not.toBe(a.id)
    expect(copy.createdAt).toBe(a.createdAt)
    expect(isSong(copy)).toBe(true)
    expect(copy.parts[0].events[0].chordId).toBe(copy.palette[0].id)
  })

  it('keeps unsaved songs locally when the target fails part-way', async () => {
    const local = new MemoryRepo([songWithChord('A'), songWithChord('B')])
    const remote = new MemoryRepo([], 1)
    await expect(importSongs(local, remote)).rejects.toThrow('quota')
    expect(local.songs).toHaveLength(1)
    expect(remote.songs).toHaveLength(1)
  })
})
