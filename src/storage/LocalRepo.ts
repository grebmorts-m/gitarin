import { isSong, upgradeSong } from '../songs'
import type { Song } from '../songs'
import type { SongRepository } from './SongRepository'

export const LOCAL_SONGS_KEY = 'gitarin.songs.v1'

type KeyValueStore = Pick<Storage, 'getItem' | 'setItem'>

/** Songs saved in this browser (localStorage). Used in guest mode. */
export class LocalRepo implements SongRepository {
  private readonly storage: KeyValueStore
  private readonly key: string

  constructor(storage: KeyValueStore = localStorage, key = LOCAL_SONGS_KEY) {
    this.storage = storage
    this.key = key
  }

  /** Reads stored songs, skipping any that are corrupt instead of failing. */
  private read(): Song[] {
    try {
      const raw = this.storage.getItem(this.key)
      if (!raw) return []
      const parsed: unknown = JSON.parse(raw)
      return Array.isArray(parsed) ? parsed.map(upgradeSong).filter(isSong) : []
    } catch {
      return []
    }
  }

  private write(songs: Song[]): void {
    this.storage.setItem(this.key, JSON.stringify(songs))
  }

  async list(): Promise<Song[]> {
    return this.read().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  }

  async save(song: Song): Promise<void> {
    const songs = this.read()
    const i = songs.findIndex((s) => s.id === song.id)
    if (i >= 0) songs[i] = song
    else songs.push(song)
    this.write(songs)
  }

  async remove(id: string): Promise<void> {
    this.write(this.read().filter((s) => s.id !== id))
  }

  /** Other tabs writing the same key fire a "storage" event here (never for this tab's own writes). */
  subscribe(onChange: () => void): () => void {
    if (typeof window === 'undefined') return () => {}
    const onStorage = (e: StorageEvent) => {
      if (e.key === this.key || e.key === null) onChange()
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }
}
