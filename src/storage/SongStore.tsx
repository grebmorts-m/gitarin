import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createSong, duplicateSong } from '../songs'
import type { Song } from '../songs'
import type { SongRepository } from './SongRepository'
import { SongStoreContext } from './songStoreContext'
import type { SongStore, StoreStatus } from './songStoreContext'

const SAVE_DELAY_MS = 400

const byUpdated = (a: Song, b: Song) => b.updatedAt.localeCompare(a.updatedAt)

export function SongStoreProvider({ repo, children }: { repo: SongRepository; children: ReactNode }) {
  const [status, setStatus] = useState<StoreStatus>('loading')
  const [songs, setSongs] = useState<Song[]>([])
  const [saveError, setSaveError] = useState<string | null>(null)
  // The latest songs, readable synchronously inside callbacks.
  const songsRef = useRef<Song[]>([])
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>())
  // Songs with a save waiting (debounce) or under way, so the editor can say "Saving…" honestly.
  const pending = useRef(new Map<string, number>())
  const [saving, setSaving] = useState(false)
  const track = useCallback((id: string, delta: number) => {
    const n = (pending.current.get(id) ?? 0) + delta
    if (n > 0) pending.current.set(id, n)
    else pending.current.delete(id)
    setSaving(pending.current.size > 0)
  }, [])
  // Bumped by refresh() to load the list again.
  const [loadCount, setLoadCount] = useState(0)

  const commit = useCallback((next: Song[]) => {
    songsRef.current = next
    setSongs(next)
  }, [])

  useEffect(() => {
    let cancelled = false
    repo.list().then(
      (list) => {
        if (cancelled) return
        // Songs with edits still waiting to be saved keep their in-memory version.
        const merged = list.map((s) => (timers.current.has(s.id) ? (songsRef.current.find((x) => x.id === s.id) ?? s) : s))
        commit(merged.sort(byUpdated))
        setStatus('ready')
      },
      () => !cancelled && setStatus('error'),
    )
    return () => {
      cancelled = true
    }
  }, [repo, commit, loadCount])

  const refresh = useCallback(() => setLoadCount((n) => n + 1), [])

  // Pick up changes made elsewhere, e.g. the same guest editing in another tab.
  useEffect(() => repo.subscribe?.(refresh), [repo, refresh])

  const persist = useCallback(
    (id: string) => {
      if (timers.current.delete(id)) track(id, -1)
      const song = songsRef.current.find((s) => s.id === id)
      if (!song) return
      track(id, 1)
      repo
        .save(song)
        .then(
          () => setSaveError(null),
          (e: unknown) => setSaveError(e instanceof Error ? e.message : 'Saving failed'),
        )
        .finally(() => track(id, -1))
    },
    [repo, track],
  )

  const schedule = useCallback(
    (id: string) => {
      if (timers.current.has(id)) clearTimeout(timers.current.get(id))
      else track(id, 1)
      timers.current.set(id, setTimeout(() => persist(id), SAVE_DELAY_MS))
    },
    [persist, track],
  )

  // Write pending changes right away when the tab is hidden or closed.
  useEffect(() => {
    const flush = () => {
      for (const id of [...timers.current.keys()]) {
        clearTimeout(timers.current.get(id))
        persist(id)
      }
    }
    const onVisibility = () => document.visibilityState === 'hidden' && flush()
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', flush)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [persist])

  const create = useCallback<SongStore['create']>(
    (init) => {
      const song = createSong(init)
      commit([song, ...songsRef.current])
      persist(song.id)
      return song
    },
    [commit, persist],
  )

  const update = useCallback<SongStore['update']>(
    (id, change) => {
      const current = songsRef.current.find((s) => s.id === id)
      if (!current) return
      const changed = change(current)
      if (changed === current) return
      const next = { ...changed, id, updatedAt: new Date().toISOString() }
      commit(songsRef.current.map((s) => (s.id === id ? next : s)).sort(byUpdated))
      schedule(id)
    },
    [commit, schedule],
  )

  const duplicate = useCallback<SongStore['duplicate']>(
    (id) => {
      const original = songsRef.current.find((s) => s.id === id)
      if (!original) return null
      const copy = duplicateSong(original)
      commit([copy, ...songsRef.current])
      persist(copy.id)
      return copy
    },
    [commit, persist],
  )

  const remove = useCallback<SongStore['remove']>(
    async (id) => {
      clearTimeout(timers.current.get(id))
      if (timers.current.delete(id)) track(id, -1)
      const removed = songsRef.current.find((s) => s.id === id)
      commit(songsRef.current.filter((s) => s.id !== id))
      try {
        await repo.remove(id)
      } catch (e) {
        // Put it back so the list matches what's actually stored.
        if (removed) commit([...songsRef.current, removed].sort(byUpdated))
        setSaveError(e instanceof Error ? `Couldn't delete: ${e.message}` : "Couldn't delete the song")
      }
    },
    [commit, repo, track],
  )

  const value = useMemo(
    () => ({ status, songs, saving, saveError, create, update, duplicate, remove, refresh }),
    [status, songs, saving, saveError, create, update, duplicate, remove, refresh],
  )
  return <SongStoreContext.Provider value={value}>{children}</SongStoreContext.Provider>
}
