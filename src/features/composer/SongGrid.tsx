import { useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, PointerEvent as ReactPointerEvent, Ref } from 'react'
import { describePosition, moveEvent, removeEvent, resizeEnd, resizeStart, STEPS_PER_BAR, totalSteps } from '../../songs'
import type { ChordEvent, PlayablePart } from '../../songs'
import { chordColor } from './chordColors'
import './SongGrid.css'

/** Narrowest a bar may get before the grid wraps to fewer bars per row. */
const MIN_BAR_PX = 230
const MAX_BARS_PER_ROW = 4
/** Pointer travel (px) before a press becomes a drag. */
const DRAG_THRESHOLD = 4

export interface GridApi {
  /** The sixteenth step under a screen point, or null when outside the grid. */
  stepAt: (x: number, y: number) => number | null
}

/** A chord being dragged in from the palette, drawn as a preview. */
export interface Ghost {
  chordId: string
  start: number
  length: number
  valid: boolean
}

interface Props {
  song: PlayablePart
  selectedId: string | null
  ghost?: Ghost | null
  /** Where playback is, in (fractional) steps; null hides the cursor. Polled every frame while `playing`. */
  cursorPosition?: () => number | null
  playing?: boolean
  /** Click on a bar number: jump playback there. */
  onSeek?: (step: number) => void
  onSelect: (id: string | null) => void
  onEventsChange: (events: ChordEvent[]) => void
  /** Double-click (or Enter) on a placed chord: edit its palette chord. */
  onEditChord?: (chordId: string) => void
  /** Click on an empty step. */
  onEmptyClick: (step: number) => void
  ref?: Ref<GridApi>
}

type Drag =
  | { kind: 'move'; id: string; grab: number; x: number; y: number; moved: boolean }
  | { kind: 'start' | 'end'; id: string }

export function SongGrid({ song, selectedId, ghost, cursorPosition, playing = false, onSeek, onSelect, onEventsChange, onEditChord, onEmptyClick, ref }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const trackRefs = useRef<(HTMLDivElement | null)[]>([])
  const cursorRefs = useRef<(HTMLDivElement | null)[]>([])
  const [barsPerRow, setBarsPerRow] = useState(MAX_BARS_PER_ROW)
  const [draft, setDraft] = useState<ChordEvent[] | null>(null)
  const [moveGhost, setMoveGhost] = useState<Ghost | null>(null)
  const drag = useRef<Drag | null>(null)
  // The browser fires a click on the track when a drag ends over empty space; ignore that one.
  const suppressClick = useRef(false)
  const draftRef = useRef<ChordEvent[] | null>(null)
  const moveGhostRef = useRef<Ghost | null>(null)
  const showDraft = (d: ChordEvent[] | null) => {
    draftRef.current = d
    setDraft(d)
  }
  const showMoveGhost = (g: Ghost | null) => {
    moveGhostRef.current = g
    setMoveGhost(g)
  }

  const total = totalSteps(song.bars)
  const events = draft ?? song.events
  const chordIndex = new Map(song.palette.map((c, i) => [c.id, i]))
  const chordName = new Map(song.palette.map((c) => [c.id, c.name]))

  // Fit as many bars per row as the width allows.
  useLayoutEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const update = () => setBarsPerRow(Math.max(1, Math.min(MAX_BARS_PER_ROW, Math.floor(el.clientWidth / MIN_BAR_PX))))
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const rows = useMemo(
    () =>
      Array.from({ length: Math.ceil(song.bars / barsPerRow) }, (_, r) => {
        const firstBar = r * barsPerRow
        const bars = Math.min(barsPerRow, song.bars - firstBar)
        return { start: firstBar * STEPS_PER_BAR, steps: bars * STEPS_PER_BAR, bars, firstBar }
      }),
    [song.bars, barsPerRow],
  )

  // Playback cursor: moved directly on the DOM every frame, so the grid doesn't re-render 60 times a second.
  useEffect(() => {
    let frame = 0
    let lastRow = -1
    const draw = () => {
      const pos = cursorPosition?.() ?? null
      let shownRow = -1
      rows.forEach((row, r) => {
        const el = cursorRefs.current[r]
        if (!el) return
        const inRow = pos != null && pos >= row.start && pos < row.start + row.steps
        el.style.display = inRow ? 'block' : 'none'
        if (inRow) {
          el.style.left = `${((pos - row.start) / row.steps) * 100}%`
          shownRow = r
        }
      })
      // Keep the playing row on screen.
      if (playing && shownRow !== -1 && shownRow !== lastRow) {
        trackRefs.current[shownRow]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
      }
      lastRow = shownRow
      if (playing) frame = requestAnimationFrame(draw)
    }
    draw()
    return () => cancelAnimationFrame(frame)
  }, [cursorPosition, playing, rows])

  const stepAt = (x: number, y: number, clampToGrid = false): number | null => {
    const rects = rows.map((_, r) => trackRefs.current[r]?.getBoundingClientRect())
    if (rects.length === 0 || rects.some((rc) => !rc)) return null
    // Nearest row by vertical distance (rows have gaps between them).
    let r = 0
    let best = Infinity
    rects.forEach((rc, i) => {
      const d = y < rc!.top ? rc!.top - y : y > rc!.bottom ? y - rc!.bottom : 0
      if (d < best) {
        best = d
        r = i
      }
    })
    const rc = rects[r]!
    const row = rows[r]
    const raw = Math.floor(((x - rc.left) / rc.width) * row.steps)
    if (!clampToGrid && (best > 12 || raw < 0 || raw >= row.steps)) return null
    return row.start + Math.max(0, Math.min(row.steps - 1, raw))
  }

  useImperativeHandle(ref, () => ({ stepAt: (x, y) => stepAt(x, y) }))

  // Pointer moves and releases are tracked on the window so drags can leave the block.
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const d = drag.current
      if (!d) return
      const step = stepAt(e.clientX, e.clientY, true)
      if (step == null) return
      if (d.kind === 'move') {
        if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < DRAG_THRESHOLD) return
        d.moved = true
        const ev = song.events.find((x) => x.id === d.id)!
        const start = Math.max(0, Math.min(total - ev.length, step - d.grab))
        showMoveGhost({ chordId: ev.chordId, start, length: ev.length, valid: moveEvent(song.events, d.id, start, total) != null })
      } else if (d.kind === 'end') {
        showDraft(resizeEnd(song.events, d.id, step + 1, total))
      } else {
        showDraft(resizeStart(song.events, d.id, step, total))
      }
    }
    const onUp = () => {
      const d = drag.current
      if (!d) return
      drag.current = null
      document.body.classList.remove('is-grid-dragging')
      suppressClick.current = d.kind !== 'move' || d.moved
      setTimeout(() => {
        suppressClick.current = false
      }, 0)
      if (d.kind === 'move') {
        const g = moveGhostRef.current
        showMoveGhost(null)
        if (d.moved && g?.valid) {
          const next = moveEvent(song.events, d.id, g.start, total)
          if (next) onEventsChange(next)
        }
      } else {
        const dr = draftRef.current
        showDraft(null)
        if (dr && dr !== song.events) onEventsChange(dr)
      }
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
  })

  const startDrag = (e: ReactPointerEvent, ev: ChordEvent, kind: Drag['kind']) => {
    if (e.button !== 0) return
    e.stopPropagation()
    e.preventDefault()
    // preventDefault stops the browser focusing the block, so focus it for the keyboard controls.
    ;(e.currentTarget as HTMLElement).closest<HTMLElement>('.grid-block')?.focus({ preventScroll: true })
    onSelect(ev.id)
    document.body.classList.add('is-grid-dragging')
    if (kind === 'move') {
      const step = stepAt(e.clientX, e.clientY, true) ?? ev.start
      drag.current = { kind, id: ev.id, grab: step - ev.start, x: e.clientX, y: e.clientY, moved: false }
    } else {
      drag.current = { kind, id: ev.id }
    }
  }

  const onBlockKey = (e: KeyboardEvent, ev: ChordEvent) => {
    let next: ChordEvent[] | null = null
    const dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (dir && e.shiftKey) next = resizeEnd(song.events, ev.id, ev.start + ev.length + dir, total)
    else if (dir) next = moveEvent(song.events, ev.id, ev.start + dir, total)
    else if (e.key === 'Delete' || e.key === 'Backspace') {
      next = removeEvent(song.events, ev.id)
      onSelect(null)
    } else if (e.key === 'Escape') onSelect(null)
    else if (e.key === 'Enter' && onEditChord) onEditChord(ev.chordId)
    else return
    e.preventDefault()
    if (next && next !== song.events) onEventsChange(next)
  }

  // Keep keyboard focus on the selected block after it moves between rows.
  useEffect(() => {
    if (!selectedId) return
    const el = wrapRef.current?.querySelector<HTMLElement>(`[data-event-id="${selectedId}"][data-head="true"]`)
    if (el && wrapRef.current?.contains(document.activeElement) && document.activeElement !== el) el.focus()
  })

  const ghosts = [ghost, moveGhost].filter((g): g is Ghost => !!g)
  const pct = (steps: number, row: { steps: number }) => `${(steps / row.steps) * 100}%`

  return (
    <div className="song-grid" ref={wrapRef}>
      {rows.map((row, r) => {
        const rowEnd = row.start + row.steps
        return (
          <div className="grid-row" key={r}>
            <div className="grid-track-wrap" style={{ width: `${(row.bars / barsPerRow) * 100}%` }}>
              <div className="grid-bar-numbers">
                {Array.from({ length: row.bars }, (_, b) => (
                  <button
                    type="button"
                    key={b}
                    className="bar-number"
                    style={{ left: pct(b * STEPS_PER_BAR, row) }}
                    onClick={() => onSeek?.((row.firstBar + b) * STEPS_PER_BAR)}
                    aria-label={`Play from bar ${row.firstBar + b + 1}`}
                    title="Play from here"
                  >
                    {row.firstBar + b + 1}
                  </button>
                ))}
              </div>
              <div
                className="grid-track"
                ref={(el) => {
                  trackRefs.current[r] = el
                }}
                style={{ '--bars': row.bars } as CSSProperties}
                onClick={(e) => {
                  if (e.target !== e.currentTarget || suppressClick.current) return
                  const step = stepAt(e.clientX, e.clientY)
                  if (step != null) onEmptyClick(step)
                }}
              >
                {events.map((ev) => {
                  const evEnd = ev.start + ev.length
                  if (evEnd <= row.start || ev.start >= rowEnd) return null
                  const segStart = Math.max(ev.start, row.start)
                  const segEnd = Math.min(evEnd, rowEnd)
                  const isHead = segStart === ev.start
                  const isTail = segEnd === evEnd
                  const name = chordName.get(ev.chordId) ?? '?'
                  const selected = ev.id === selectedId
                  const moving = moveGhost != null && ev.id === selectedId
                  return (
                    <div
                      key={ev.id}
                      data-event-id={ev.id}
                      data-head={isHead}
                      className={`grid-block ${selected ? 'is-selected' : ''} ${isHead ? '' : 'is-continued'} ${isTail ? '' : 'is-continuing'} ${moving ? 'is-moving' : ''}`}
                      style={{ left: pct(segStart - row.start, row), width: pct(segEnd - segStart, row), background: chordColor(chordIndex.get(ev.chordId) ?? 0) }}
                      role="button"
                      tabIndex={isHead ? 0 : -1}
                      aria-pressed={selected}
                      aria-label={`${name}, ${describePosition(ev.start)}, ${ev.length} sixteenths${ev.strum != null ? `, strummed every 1/${ev.strum}` : ''}`}
                      onPointerDown={(e) => startDrag(e, ev, 'move')}
                      onKeyDown={(e) => onBlockKey(e, ev)}
                      onDoubleClick={() => onEditChord?.(ev.chordId)}
                      onFocus={() => onSelect(ev.id)}
                    >
                      {isHead && <span className="block-handle block-handle-start" onPointerDown={(e) => startDrag(e, ev, 'start')} aria-hidden="true" />}
                      <span className="block-name chord-name">{isHead ? name : `· ${name}`}</span>
                      {isHead && ev.strum != null && (
                        <span className="block-strum" title={`Strummed every 1/${ev.strum} note`}>
                          1/{ev.strum}
                        </span>
                      )}
                      {isTail && <span className="block-handle block-handle-end" onPointerDown={(e) => startDrag(e, ev, 'end')} aria-hidden="true" />}
                      {selected && isHead && (
                        <button
                          type="button"
                          className="block-delete"
                          aria-label={`Remove ${name}`}
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation()
                            onSelect(null)
                            onEventsChange(removeEvent(song.events, ev.id))
                          }}
                        >
                          ×
                        </button>
                      )}
                    </div>
                  )
                })}

                {ghosts.map((g, i) => {
                  const gEnd = g.start + g.length
                  if (gEnd <= row.start || g.start >= rowEnd) return null
                  const s = Math.max(g.start, row.start)
                  const en = Math.min(gEnd, rowEnd)
                  return (
                    <div
                      key={`ghost-${i}`}
                      className={`grid-ghost ${g.valid ? '' : 'is-invalid'}`}
                      style={{ left: pct(s - row.start, row), width: pct(en - s, row), borderColor: g.valid ? chordColor(chordIndex.get(g.chordId) ?? 0) : undefined }}
                      aria-hidden="true"
                    >
                      {s === g.start && <span className="block-name chord-name">{chordName.get(g.chordId)}</span>}
                    </div>
                  )
                })}

                <div
                  className="grid-cursor"
                  ref={(el) => {
                    cursorRefs.current[r] = el
                  }}
                  aria-hidden="true"
                />
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
