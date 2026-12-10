import { useEffect, useId, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, PointerEvent as ReactPointerEvent, ReactNode, Ref } from 'react'
import {
  defaultLength,
  describeLength,
  describePosition,
  eventAt,
  moveEvent,
  resizeEnd,
  resizeStart,
  snapToBeat,
  sortEvents,
  STEPS_PER_BAR,
  STEPS_PER_BEAT,
  totalSteps,
} from '../../songs'
import type { ChordEvent, PlayablePart } from '../../songs'
import { chordColor } from './chordColors'
import { PlayIcon } from '../../ui/icons'
import './SongGrid.css'

/** Narrowest a bar may get before the grid wraps to fewer bars per row. */
const MIN_BAR_PX = 230
const PHONE_MIN_BAR_PX = 150
/** Rows hold 4, 2 or 1 bars, so phrases of 2 and 4 bars line up down the page. */
const BARS_PER_ROW_STEPS = [4, 2, 1]
const MAX_BARS_PER_ROW = BARS_PER_ROW_STEPS[0]
/** Pointer travel (px) before a press becomes a drag. */
const DRAG_THRESHOLD = 4

/** One wrapped row of the grid: which steps and bars it shows. */
export interface GridRow {
  start: number
  steps: number
  bars: number
  firstBar: number
}

export interface GridApi {
  /** The sixteenth step under a screen point, or null when outside the grid. */
  stepAt: (x: number, y: number) => number | null
  /** Puts keyboard focus on the grid's cursor. */
  focus: () => void
}

/** A chord being dragged in from the palette, drawn as a preview. */
export interface Ghost {
  chordId: string
  start: number
  length: number
  valid: boolean
  /** Covers a placed chord that will take this chord's place. */
  replace?: boolean
}

interface Props {
  song: PlayablePart
  /** Name of the part, for screen readers. */
  label: string
  selectedId: string | null
  ghost?: Ghost | null
  /** Chord picked up from the palette: a preview of it follows the mouse over empty beats. */
  armedChordId?: string | null
  /** Where playback is, in (fractional) steps; null hides the cursor. Polled every frame while `playing`. */
  cursorPosition?: () => number | null
  playing?: boolean
  /** Click on a bar number (or P at the cursor): play from there. */
  onSeek?: (step: number) => void
  onSelect: (id: string | null) => void
  onEventsChange: (events: ChordEvent[]) => void
  /** A placed chord was removed (× or Delete). */
  onRemoveEvent: (event: ChordEvent) => void
  /** Double-click (or Enter) on a placed chord: change the chord at that placement. */
  onChangeChord?: (event: ChordEvent) => void
  /** Click on an empty step (already snapped to the beat unless Alt was held). */
  onEmptyClick: (step: number) => void
  /** Enter on an empty step at the keyboard cursor. */
  onEmptyKey: (step: number) => void
  /** Number key at the keyboard cursor: place palette chord `index` there. */
  onPlaceChord: (index: number, step: number) => void
  /** Something a screen reader should hear (cursor moves, blocked edits). */
  onAnnounce: (message: string) => void
  /** An edit was refused (blocked, at the edge): the reason, to show on screen. */
  onRefuse?: (message: string) => void
  /** A number key on a focused chord: swap it for palette chord `index`. */
  onReplaceWith?: (event: ChordEvent, index: number) => void
  /** A chord was moved or resized by touch (the touch hint has done its job). */
  onTouchEdit?: () => void
  /** Extra content under each row's chord track (the melody's tab lane), wrapping with the grid. */
  renderLane?: (row: GridRow, index: number) => ReactNode
  ref?: Ref<GridApi>
}

type Drag =
  /** `pending`: a touch that may still turn into a page scroll, so the chord isn't selected yet. */
  | { kind: 'move'; id: string; grab: number; x: number; y: number; moved: boolean; pending: boolean; touch: boolean; wasSelected: boolean }
  | { kind: 'start' | 'end'; id: string; touch: boolean }

type PendingFocus = { kind: 'block'; id: string } | { kind: 'grid' }

export function SongGrid({
  song,
  label,
  selectedId,
  ghost,
  armedChordId = null,
  cursorPosition,
  playing = false,
  onSeek,
  onSelect,
  onEventsChange,
  onRemoveEvent,
  onChangeChord,
  onEmptyClick,
  onEmptyKey,
  onPlaceChord,
  onAnnounce,
  onRefuse,
  onReplaceWith,
  onTouchEdit,
  renderLane,
  ref,
}: Props) {
  // Empty beat under the mouse while a chord is picked up, for the placement preview.
  const [hoverStep, setHoverStep] = useState<number | null>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const trackRefs = useRef<(HTMLDivElement | null)[]>([])
  const cursorRefs = useRef<(HTMLDivElement | null)[]>([])
  const [barsPerRow, setBarsPerRow] = useState(MAX_BARS_PER_ROW)
  const [draft, setDraft] = useState<ChordEvent[] | null>(null)
  const [moveGhost, setMoveGhost] = useState<Ghost | null>(null)
  // Keyboard insertion cursor, in steps.
  const [caret, setCaret] = useState(0)
  // A block that just refused a keyboard edit, flashed briefly.
  const [refused, setRefused] = useState<string | null>(null)
  const drag = useRef<Drag | null>(null)
  const pendingFocus = useRef<PendingFocus | null>(null)
  const hintId = useId()
  // The browser fires a click on the track when a drag ends over empty space; ignore that one.
  const suppressClick = useRef(false)
  const lastPointer = useRef('mouse')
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
  const nameOf = (ev: ChordEvent) => chordName.get(ev.chordId) ?? 'chord'
  const caretAt = Math.min(caret, total - 1)

  // Fit as many bars per row as the width allows.
  useLayoutEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const update = () => {
      // Phones fit two bars a row: a beat is still ~40px wide, and a part needs half the scrolling.
      const fit = Math.floor(el.clientWidth / (el.clientWidth < 560 ? PHONE_MIN_BAR_PX : MIN_BAR_PX))
      setBarsPerRow(BARS_PER_ROW_STEPS.find((n) => n <= fit) ?? 1)
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const rows = useMemo<GridRow[]>(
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
    let sounding: string | null = null
    // The chord under the cursor lights up while it sounds (the Lamp Rule), and rings once as it's struck.
    const light = (id: string | null) => {
      if (id === sounding) return
      const root = wrapRef.current
      if (sounding) root?.querySelectorAll(`[data-event-id="${sounding}"]`).forEach((el) => el.classList.remove('is-sounding', 'is-struck'))
      if (id) {
        root?.querySelectorAll<HTMLElement>(`[data-event-id="${id}"]`).forEach((el) => {
          el.classList.add('is-sounding')
          // Restart the ring even when the same element is struck again on a loop.
          el.classList.remove('is-struck')
          void el.offsetWidth
          el.classList.add('is-struck')
        })
      }
      sounding = id
    }
    // Melody notes light the same way while they sound (several strings can sound at once).
    let soundingNotes = ''
    const lightNotes = (ids: string[]) => {
      const key = ids.join(' ')
      if (key === soundingNotes) return
      const root = wrapRef.current
      root?.querySelectorAll('.tab-note.is-sounding').forEach((el) => el.classList.remove('is-sounding'))
      for (const id of ids) root?.querySelectorAll(`[data-note-id="${id}"]`).forEach((el) => el.classList.add('is-sounding'))
      soundingNotes = key
    }
    const draw = () => {
      const pos = cursorPosition?.() ?? null
      light(playing && pos != null ? (eventAt(song.events, Math.floor(pos))?.id ?? null) : null)
      const at = pos == null ? -1 : Math.floor(pos)
      lightNotes(playing && pos != null ? song.notes.filter((n) => at >= n.start && at < n.start + n.length).map((n) => n.id) : [])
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
        const lane = wrapRef.current?.querySelector<HTMLElement>(`[data-lane-cursor="${r}"]`)
        if (lane) {
          lane.style.display = el.style.display
          lane.style.left = el.style.left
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
    return () => {
      cancelAnimationFrame(frame)
      light(null)
      lightNotes([])
    }
  }, [cursorPosition, playing, rows, song.events, song.notes])

  // Focus that has to wait for a render: a block that moved rows (and re-mounted), or the cursor after a delete.
  useEffect(() => {
    const p = pendingFocus.current
    if (!p) return
    pendingFocus.current = null
    if (p.kind === 'grid') wrapRef.current?.focus()
    else wrapRef.current?.querySelector<HTMLElement>(`[data-event-id="${p.id}"][data-head="true"]`)?.focus()
  })

  useEffect(() => {
    if (!refused) return
    const t = setTimeout(() => setRefused(null), 450)
    return () => clearTimeout(t)
  }, [refused])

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

  useImperativeHandle(ref, () => ({
    stepAt: (x, y) => stepAt(x, y),
    focus: () => wrapRef.current?.focus(),
  }))

  // Pointer moves and releases are tracked on the window so drags can leave the block.
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const d = drag.current
      if (!d) return
      const step = stepAt(e.clientX, e.clientY, true)
      if (step == null) return
      if (d.kind === 'move') {
        if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < DRAG_THRESHOLD) return
        // An undecided touch: mostly vertical travel is the page scrolling (the browser will cancel it).
        if (d.pending && Math.abs(e.clientY - d.y) >= Math.abs(e.clientX - d.x)) return
        d.moved = true
        if (d.pending) {
          d.pending = false
          onSelect(d.id)
        }
        const ev = song.events.find((x) => x.id === d.id)!
        const start = Math.max(0, Math.min(total - ev.length, step - d.grab))
        showMoveGhost({ chordId: ev.chordId, start, length: ev.length, valid: moveEvent(song.events, d.id, start, total) != null })
      } else if (d.kind === 'end') {
        showDraft(resizeEnd(song.events, d.id, step + 1, total))
      } else {
        showDraft(resizeStart(song.events, d.id, step, total))
      }
    }
    const finish = (commit: boolean) => {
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
        // A touch that ended without the browser taking it for a scroll was a tap: select now.
        if (commit && d.pending) {
          onSelect(d.id)
          wrapRef.current?.querySelector<HTMLElement>(`[data-event-id="${d.id}"][data-head="true"]`)?.focus({ preventScroll: true })
        }
        // Touch has no Esc: a second tap on the selected chord lets go of it.
        if (commit && !d.moved && !d.pending && d.touch && d.wasSelected) onSelect(null)
        if (commit && d.moved && g?.valid) {
          const next = moveEvent(song.events, d.id, g.start, total)
          if (next) {
            onEventsChange(next)
            if (d.touch) onTouchEdit?.()
          }
        }
      } else {
        const dr = draftRef.current
        showDraft(null)
        if (commit && dr && dr !== song.events) {
          onEventsChange(dr)
          if (d.touch) onTouchEdit?.()
        }
      }
    }
    const onUp = () => finish(true)
    // Interrupted gestures (browser took over to scroll, window lost focus): drop the edit, keep the grid usable.
    const onCancel = () => finish(false)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onCancel)
    window.addEventListener('blur', onCancel)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onCancel)
      window.removeEventListener('blur', onCancel)
    }
  })

  const startDrag = (e: ReactPointerEvent, ev: ChordEvent, kind: Drag['kind']) => {
    lastPointer.current = e.pointerType
    if (e.button !== 0 || drag.current) return
    e.stopPropagation()
    // On touch an unselected chord may be the start of a page scroll: wait for a tap or a drag before selecting.
    const pending = kind === 'move' && e.pointerType === 'touch' && ev.id !== selectedId
    if (!pending) {
      e.preventDefault()
      // preventDefault stops the browser focusing the block, so focus it for the keyboard controls.
      ;(e.currentTarget as HTMLElement).closest<HTMLElement>('.grid-block')?.focus({ preventScroll: true })
      onSelect(ev.id)
      document.body.classList.add('is-grid-dragging')
    }
    setCaret(ev.start)
    if (kind === 'move') {
      const step = stepAt(e.clientX, e.clientY, true) ?? ev.start
      drag.current = { kind, id: ev.id, grab: step - ev.start, x: e.clientX, y: e.clientY, moved: false, pending, touch: e.pointerType === 'touch', wasSelected: ev.id === selectedId }
    } else {
      drag.current = { kind, id: ev.id, touch: e.pointerType === 'touch' }
    }
  }

  /** Says why an edit didn't happen: to screen readers, and on screen when the editor shows it. */
  const refuse = (text: string) => {
    // The on-screen message is a status region too, so it's read out once either way.
    if (onRefuse) onRefuse(text)
    else onAnnounce(text)
  }

  /** Why `ev` can't move to start at `to`, or grow/shrink in direction `dir`, in words. */
  const refusal = (ev: ChordEvent, dir: number, what: 'move' | 'longer' | 'earlier', to = ev.start): string => {
    const name = nameOf(ev)
    if ((what === 'longer' && dir < 0) || (what === 'earlier' && dir > 0)) return `${name} can't get any shorter`
    const others = song.events.filter((x) => x.id !== ev.id)
    // The range the edit tried to cover.
    const from = what === 'move' ? to : what === 'longer' ? ev.start + ev.length : ev.start - 1
    const until = what === 'move' ? to + ev.length : from + 1
    const blocker = sortEvents(others).find((x) => x.start < until && x.start + x.length > from)
    if (blocker && from >= 0 && until <= total) return `${name} is blocked by ${nameOf(blocker)}`
    return `${name} can't go past the ${dir > 0 ? 'end' : 'start'} of ${label}`
  }

  const onBlockKey = (e: KeyboardEvent, ev: ChordEvent) => {
    const horizontal = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    const vertical = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    const big = e.ctrlKey || e.metaKey
    const unit = big ? STEPS_PER_BEAT : 1
    const name = nameOf(ev)

    if (horizontal || vertical) {
      e.preventDefault()
      e.stopPropagation()
      if (horizontal && e.shiftKey && e.altKey) {
        // Resize the start, keeping the end.
        const next = resizeStart(song.events, ev.id, ev.start + horizontal * unit, total)
        if (next === song.events) {
          setRefused(ev.id)
          refuse(refusal(ev, horizontal, 'earlier'))
          return
        }
        const moved = next.find((x) => x.id === ev.id)!
        onEventsChange(next)
        onAnnounce(`${name} starts at ${describePosition(moved.start)}, ${describeLength(moved.length)}`)
        return
      }
      if (horizontal && e.shiftKey) {
        const next = resizeEnd(song.events, ev.id, ev.start + ev.length + horizontal * unit, total)
        if (next === song.events) {
          setRefused(ev.id)
          refuse(refusal(ev, horizontal, 'longer'))
          return
        }
        onEventsChange(next)
        onAnnounce(`${name}, ${describeLength(next.find((x) => x.id === ev.id)!.length)}`)
        return
      }
      const dir = horizontal || vertical
      const by = vertical ? STEPS_PER_BAR : unit
      const next = moveEvent(song.events, ev.id, ev.start + dir * by, total)
      if (!next) {
        setRefused(ev.id)
        refuse(refusal(ev, dir, 'move', ev.start + dir * by))
        return
      }
      pendingFocus.current = { kind: 'block', id: ev.id }
      setCaret(ev.start + dir * by)
      onEventsChange(next)
      onAnnounce(`${name} at ${describePosition(ev.start + dir * by)}`)
      return
    }

    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      e.stopPropagation()
      // A held key would run through the part chord by chord: one press, one chord.
      if (e.repeat) return
      // Focus goes to the next chord, else the previous one, else the cursor where the chord was.
      const sorted = sortEvents(song.events)
      const i = sorted.findIndex((x) => x.id === ev.id)
      const next = sorted[i + 1] ?? sorted[i - 1]
      if (next) {
        pendingFocus.current = { kind: 'block', id: next.id }
        onSelect(next.id)
      } else {
        pendingFocus.current = { kind: 'grid' }
        onSelect(null)
      }
      setCaret(ev.start)
      onRemoveEvent(ev)
    } else if (/^[1-9]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey && onReplaceWith) {
      e.preventDefault()
      e.stopPropagation()
      onReplaceWith(ev, Number(e.key) - 1)
    } else if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      setCaret(ev.start)
      onSelect(null)
      wrapRef.current?.focus()
    } else if (e.key === 'Enter' && onChangeChord) {
      e.preventDefault()
      e.stopPropagation()
      onChangeChord(ev)
    }
  }

  /** Keys on the grid itself: move the insertion cursor, add or pick a chord there. */
  const onGridKey = (e: KeyboardEvent) => {
    if (e.target !== e.currentTarget) return
    const horizontal = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    const vertical = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    let to: number | null = null
    if (horizontal) {
      if (e.altKey) to = caretAt + horizontal
      else {
        const beatStart = caretAt - (caretAt % STEPS_PER_BEAT)
        to = horizontal > 0 ? beatStart + STEPS_PER_BEAT : caretAt === beatStart ? beatStart - STEPS_PER_BEAT : beatStart
      }
    } else if (vertical) to = caretAt + vertical * STEPS_PER_BAR
    else if (e.key === 'Home') to = 0
    else if (e.key === 'End') to = total - 1

    if (to != null) {
      e.preventDefault()
      const clamped = Math.max(0, Math.min(total - 1, to))
      setCaret(clamped)
      const here = eventAt(song.events, clamped)
      onAnnounce(`${describePosition(clamped)}, ${here ? `${nameOf(here)}, press Enter to select` : 'empty'}`)
      return
    }

    const here = eventAt(song.events, caretAt)
    if (e.key === 'Enter') {
      e.preventDefault()
      if (here) {
        onSelect(here.id)
        pendingFocus.current = { kind: 'block', id: here.id }
        wrapRef.current?.querySelector<HTMLElement>(`[data-event-id="${here.id}"][data-head="true"]`)?.focus()
      } else onEmptyKey(caretAt)
    } else if (/^[1-9]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault()
      if (here) {
        onAnnounce(`${describePosition(caretAt)} already has ${nameOf(here)}`)
        return
      }
      onPlaceChord(Number(e.key) - 1, caretAt)
    } else if (e.key === 'p' || e.key === 'P') {
      e.preventDefault()
      onSeek?.(caretAt)
    }
  }

  const armedGhost = armedChordId && hoverStep != null && !ghost && !moveGhost
    ? { chordId: armedChordId, start: hoverStep, length: defaultLength(song.events, hoverStep, total) ?? STEPS_PER_BEAT, valid: defaultLength(song.events, hoverStep, total) != null }
    : null
  const ghosts = [ghost, moveGhost, armedGhost].filter((g): g is Ghost => !!g)
  const pct = (steps: number, row: { steps: number }) => `${(steps / row.steps) * 100}%`
  const caretEvent = eventAt(events, caretAt)
  // On a beat the cursor spans the free part of that beat; between beats it marks one sixteenth.
  const nextStart = events.filter((e) => e.start > caretAt).reduce((m, e) => Math.min(m, e.start), total)
  const caretWidth = caretAt % STEPS_PER_BEAT === 0 ? Math.min(STEPS_PER_BEAT, nextStart - caretAt) : 1

  return (
    <div
      className="song-grid"
      ref={wrapRef}
      role="group"
      tabIndex={0}
      aria-label={`${label} grid`}
      aria-describedby={hintId}
      onKeyDown={onGridKey}
    >
      <p id={hintId} className="sr-only">
        Arrows move the cursor by a beat, Alt and arrows by a sixteenth, up and down by a bar. Enter adds a chord, or selects the one under the cursor. Number keys place a chord from
        Chords. P plays from the cursor.
      </p>
      {rows.map((row, r) => {
        const rowEnd = row.start + row.steps
        const caretInRow = !caretEvent && caretAt >= row.start && caretAt < rowEnd
        return (
          <div className="grid-row" key={r}>
            <div className="grid-track-wrap" style={{ width: `${(row.bars / barsPerRow) * 100}%` }}>
              <div className="grid-bar-numbers">
                {Array.from({ length: row.bars }, (_, b) => (
                  <button
                    type="button"
                    key={b}
                    tabIndex={-1}
                    className="bar-number"
                    style={{ left: pct(b * STEPS_PER_BAR, row) }}
                    onClick={() => onSeek?.((row.firstBar + b) * STEPS_PER_BAR)}
                    aria-label={`Play from bar ${row.firstBar + b + 1}`}
                    title="Play from here"
                  >
                    {row.firstBar + b + 1}
                    <PlayIcon size={9} />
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
                  const raw = stepAt(e.clientX, e.clientY)
                  if (raw == null) return
                  const step = e.altKey ? raw : snapToBeat(song.events, raw, total)
                  setCaret(step)
                  onEmptyClick(step)
                }}
                onPointerMove={(e) => {
                  if (!armedChordId || e.pointerType !== 'mouse') return
                  const raw = e.target === e.currentTarget ? stepAt(e.clientX, e.clientY) : null
                  const step = raw == null ? null : e.altKey ? raw : snapToBeat(song.events, raw, total)
                  if (step !== hoverStep) setHoverStep(step)
                }}
                onPointerLeave={() => setHoverStep(null)}
              >
                {events.map((ev) => {
                  const evEnd = ev.start + ev.length
                  if (evEnd <= row.start || ev.start >= rowEnd) return null
                  const segStart = Math.max(ev.start, row.start)
                  const segEnd = Math.min(evEnd, rowEnd)
                  const isHead = segStart === ev.start
                  const isTail = segEnd === evEnd
                  const name = nameOf(ev)
                  const selected = ev.id === selectedId
                  const moving = moveGhost != null && ev.id === selectedId
                  const classes = [
                    'grid-block',
                    selected && 'is-selected',
                    !isHead && 'is-continued',
                    !isTail && 'is-continuing',
                    moving && 'is-moving',
                    refused === ev.id && 'is-refused',
                    caretEvent?.id === ev.id && 'is-caret',
                  ]
                  return (
                    <div
                      key={ev.id}
                      data-event-id={ev.id}
                      data-head={isHead}
                      className={classes.filter(Boolean).join(' ')}
                      style={{ left: pct(segStart - row.start, row), width: pct(segEnd - segStart, row), background: chordColor(chordIndex.get(ev.chordId) ?? 0) }}
                      role="group"
                      aria-roledescription="chord"
                      tabIndex={-1}
                      title={name}
                      aria-label={`${name}, ${describePosition(ev.start)}, ${describeLength(ev.length)}${ev.strum != null ? `, strummed every 1/${ev.strum}` : ''}`}
                      aria-keyshortcuts="ArrowLeft ArrowRight Shift+ArrowLeft Shift+ArrowRight Delete Enter Escape"
                      onPointerDown={(e) => startDrag(e, ev, 'move')}
                      onKeyDown={(e) => onBlockKey(e, ev)}
                      // Mouse only: on touch, two taps on a chord select and then let go of it.
                      onDoubleClick={() => lastPointer.current !== 'touch' && onChangeChord?.(ev)}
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
                    </div>
                  )
                })}

                {caretInRow && <div className="grid-caret" style={{ left: pct(caretAt - row.start, row), width: pct(Math.min(caretWidth, rowEnd - caretAt), row) }} aria-hidden="true" />}

                {ghosts.map((g, i) => {
                  const gEnd = g.start + g.length
                  if (gEnd <= row.start || g.start >= rowEnd) return null
                  const s = Math.max(g.start, row.start)
                  const en = Math.min(gEnd, rowEnd)
                  return (
                    <div
                      key={`ghost-${i}`}
                      className={`grid-ghost ${g.valid ? '' : 'is-invalid'} ${g.replace ? 'is-replace' : ''}`}
                      style={{
                        left: pct(s - row.start, row),
                        width: pct(en - s, row),
                        borderColor: g.valid ? chordColor(chordIndex.get(g.chordId) ?? 0) : undefined,
                        background: g.replace ? chordColor(chordIndex.get(g.chordId) ?? 0) : undefined,
                      }}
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
              {renderLane?.(row, r)}
            </div>
          </div>
        )
      })}
    </div>
  )
}
