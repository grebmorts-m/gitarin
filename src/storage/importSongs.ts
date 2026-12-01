import { duplicateSong } from '../songs'
import type { SongRepository } from './SongRepository'

/**
 * Moves songs from one repository to another (guest browser storage → account).
 * Copies get fresh ids so they can never clash with existing rows, but keep
 * their title and dates. Each song is removed from the source only after it
 * was saved, so a failure part-way loses nothing.
 */
export async function importSongs(from: SongRepository, to: SongRepository): Promise<number> {
  const songs = await from.list()
  let moved = 0
  for (const song of songs) {
    const copy = { ...duplicateSong(song), title: song.title, createdAt: song.createdAt, updatedAt: song.updatedAt }
    await to.save(copy)
    await from.remove(song.id)
    moved++
  }
  return moved
}
