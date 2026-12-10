import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { describeChange } from '../../songs'
import type { Song } from '../../songs'

const MAX_STEPS = 100
/** Edits with the same coalesce key this close together undo as one step (typing a title, a tempo). */
const COALESCE_MS = 1200

export interface SongHistory {
  /**
   * Applies a change and records the song as it was, so it can be undone. Edits with the same
   * `coalesce` key close together undo as one step; with `session`, they merge however far apart,
   * until another kind of edit, an undo or a redo comes between (one lyric-writing session).
   */
  edit: (change: (song: Song) => Song, options?: { coalesce?: string; session?: boolean }) => void
  /** Steps back; returns the song it restored, or null when there was nothing to undo. */
  undo: () => Song | null
  redo: () => Song | null
  canUndo: boolean
  canRedo: boolean
  /** What undo or redo would change, as a verb phrase ("move G"); null when unavailable. */
  undoLabel: string | null
  redoLabel: string | null
}

/** A song as it was, and what the step away from it did. */
interface Entry {
  song: Song
  label: string
}

/**
 * Undo and redo for one song while its editor is open. History lives in memory only:
 * it starts empty each time the editor opens.
 */
export function useSongHistory(song: Song, update: (change: (song: Song) => Song) => void): SongHistory {
  const past = useRef<Entry[]>([])
  const future = useRef<Entry[]>([])
  const last = useRef<{ key: string; at: number } | null>(null)
  const current = useRef(song)
  // Mirrors of the stack tops, so availability and labels can be rendered.
  const [tops, setTops] = useState<{ undo: string | null; redo: string | null }>({ undo: null, redo: null })
  const bump = () => setTops({ undo: past.current.at(-1)?.label ?? null, redo: future.current.at(-1)?.label ?? null })

  useLayoutEffect(() => {
    current.current = song
  })

  const edit = useCallback<SongHistory['edit']>(
    (change, options) => {
      const before = current.current
      const after = change(before)
      if (after === before) return
      const now = Date.now()
      const key = options?.coalesce
      const merge = key != null && last.current?.key === key && (options?.session || now - last.current.at < COALESCE_MS)
      if (!merge) {
        past.current.push({ song: before, label: describeChange(before, after) })
        if (past.current.length > MAX_STEPS) past.current.shift()
      }
      last.current = key ? { key, at: now } : null
      future.current = []
      current.current = after
      update(() => after)
      bump()
    },
    [update],
  )

  const step = (from: RefObject<Entry[]>, to: RefObject<Entry[]>): Song | null => {
    const entry = from.current.pop()
    if (!entry) return null
    to.current.push({ song: current.current, label: entry.label })
    last.current = null
    current.current = entry.song
    update(() => entry.song)
    bump()
    return entry.song
  }

  return {
    edit,
    undo: () => step(past, future),
    redo: () => step(future, past),
    canUndo: tops.undo != null,
    canRedo: tops.redo != null,
    undoLabel: tops.undo,
    redoLabel: tops.redo,
  }
}
