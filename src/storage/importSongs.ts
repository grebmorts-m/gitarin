import { duplicateSong } from '../songs'
import type { SongRepository } from './SongRepository'

/**
 * Moves songs from one repository to another (guest browser storage → account).
 * Copies get fresh ids so they can never clash with existing rows, but keep
 * their title and dates; `idMap` collects old id → new id so gear links can follow. Each song is removed from the source only after it
 * was saved, so a failure part-way loses nothing.
 */
export async function importSongs(from: SongRepository, to: SongRepository, idMap: Map<string, string> = new Map()): Promise<number> {
  const songs = await from.list()
  let moved = 0
  for (const song of songs) {
    const copy = { ...duplicateSong(song), title: song.title, createdAt: song.createdAt, updatedAt: song.updatedAt }
    await to.save(copy)
    idMap.set(song.id, copy.id)
    await from.remove(song.id)
    moved++
  }
  return moved
}
