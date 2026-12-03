import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import type { Song } from '../../songs'

const MAX_STEPS = 100
/** Edits with the same coalesce key this close together undo as one step (typing a title, a tempo). */
const COALESCE_MS = 1200

export interface SongHistory {
  /** Applies a change and records the song as it was, so it can be undone. */
  edit: (change: (song: Song) => Song, options?: { coalesce?: string }) => void
  undo: () => boolean
  redo: () => boolean
  canUndo: boolean
  canRedo: boolean
}

/**
 * Undo and redo for one song while its editor is open. History lives in memory only:
 * it starts empty each time the editor opens.
 */
export function useSongHistory(song: Song, update: (change: (song: Song) => Song) => void): SongHistory {
  const past = useRef<Song[]>([])
  const future = useRef<Song[]>([])
  const last = useRef<{ key: string; at: number } | null>(null)
  const current = useRef(song)
  // Mirrors of the stack sizes, so availability can be rendered.
  const [sizes, setSizes] = useState({ past: 0, future: 0 })
  const bump = () => setSizes({ past: past.current.length, future: future.current.length })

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
      const merge = key != null && last.current?.key === key && now - last.current.at < COALESCE_MS
      if (!merge) {
        past.current.push(before)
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

  const step = (from: RefObject<Song[]>, to: RefObject<Song[]>): boolean => {
    const target = from.current.pop()
    if (!target) return false
    to.current.push(current.current)
    last.current = null
    current.current = target
    update(() => target)
    bump()
    return true
  }

  return {
    edit,
    undo: () => step(past, future),
    redo: () => step(future, past),
    canUndo: sizes.past > 0,
    canRedo: sizes.future > 0,
  }
}
