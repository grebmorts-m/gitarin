import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent, ReactNode } from 'react'
import {
  DEFAULT_NOTE_LENGTH,
  describeLength,
  describePosition,
  moveNote,
  newId,
  noteAt,
  placeNote,
  removeNote,
  resizeNoteEnd,
  setNoteFret,
  STEPS_PER_BEAT,
  STRING_COUNT,
  stringNames,
  totalSteps,
} from '../../songs'
import type { MelodyNote } from '../../songs'
import { MAX_FRET } from '../../theory'
import type { Tuning } from '../../theory'
import { pluck } from '../../audio/guitar'
import type { GridRow } from './SongGrid'
import './TabLane.css'

/** Two digits typed this close together make one fret (1 then 2 → 12). */
const TWO_DIGIT_MS = 700
/** Pointer travel (px) before a press on a note becomes a drag. */
const DRAG_THRESHOLD = 4

interface Props {
  notes: MelodyNote[]
  tuning: Tuning
  bars: number
  /** Part name, for screen readers. */
  label: string
  /** Whether to show the lane at all (a part with notes always shows it). */
  open: boolean
  selectedId: string | null
  onSelect: (id: string | null) => void
  onChange: (notes: MelodyNote[]) => void
  /** Play from a step (P at the cursor). */
  onSeek?: (step: number) => void
  onAnnounce: (message: string) => void
  onRefuse: (message: string) => void
  /** True while playback runs: placing or retuning a note doesn't pluck it then. */
  playing: boolean
  /** Ask once to focus the lane's cursor (after "+ Melody"); the counter changes on every request. */
  focusRequest?: number
  /** The grid, given the lane to draw under each of its rows (undefined when the lane is hidden). */
  children: (renderLane: ((row: GridRow, index: number) => ReactNode) | undefined) => ReactNode
}

type Drag = { kind: 'move' | 'end'; id: string; grab: number; x: number; y: number; moved: boolean }

/**
 * A part's melody as guitar tab, drawn under each row of its chord grid. Click a string at a step (or
 * type a fret at the keyboard cursor) to add a note; drag a note or its end; type digits on a note to
 * change its fret. Each string holds one note at a time.
 */
export function TabLane({ notes, tuning, bars, label, open, selectedId, onSelect, onChange, onSeek, onAnnounce, onRefuse, playing, focusRequest, children }: Props) {
  const total = totalSteps(bars)
  const names = stringNames(tuning)
  // Keyboard cursor: one tab stop for the whole lane.
  const [cursor, setCursor] = useState({ string: STRING_COUNT - 1, step: 0 })
  const [draft, setDraft] = useState<MelodyNote[] | null>(null)
  const laneRefs = useRef<(HTMLDivElement | null)[]>([])
  /** The grid rows each lane row draws, recorded as they mount, for pointer and cursor maths. */
  const rowsRef = useRef<GridRow[]>([])
  const drag = useRef<Drag | null>(null)
  const typing = useRef<{ id: string; value: number; at: number } | null>(null)
  /** Fret last used on each string, so a click adds the note you're probably after. */
  const lastFret = useRef<number[]>(Array(STRING_COUNT).fill(0))
  const pendingFocus = useRef<{ kind: 'note'; id: string } | { kind: 'lane' } | null>(null)
  const suppressClick = useRef(false)
  const shown = draft ?? notes
  const at = { string: cursor.string, step: Math.min(cursor.step, total - 1) }

  const sound = (string: number, fret: number) => {
    if (!playing) void pluck(string, fret, tuning)
  }
  const describe = (n: MelodyNote) => `${names[n.string]} string, fret ${n.fret}, ${describePosition(n.start)}, ${describeLength(n.length)}`

  // Focus that has to wait for a render: a note that moved rows (and re-mounted), or the cursor's row.
  useLayoutEffect(() => {
    const p = pendingFocus.current
    if (!p) return
    pendingFocus.current = null
    const root = laneRefs.current.find(Boolean)?.closest('.song-grid')
    if (p.kind === 'note') root?.querySelector<HTMLElement>(`.tab-note[data-note-id="${p.id}"][data-head="true"]`)?.focus()
    else root?.querySelector<HTMLElement>('.tab-lane[tabindex="0"]')?.focus()
  })

  // "+ Melody" asks for the cursor; the lane has rendered by now.
  useEffect(() => {
    if (!focusRequest) return
    laneRefs.current.find(Boolean)?.closest('.song-grid')?.querySelector<HTMLElement>('.tab-lane[tabindex="0"]')?.focus()
  }, [focusRequest])

  /** The step and string under a screen point, from the nearest lane row. */
  const spotAt = (x: number, y: number) => {
    const rows = rowsRef.current
    let best: { r: number; d: number } | null = null
    laneRefs.current.forEach((el, r) => {
      if (!el || !rows[r]) return
      const rc = el.getBoundingClientRect()
      const d = y < rc.top ? rc.top - y : y > rc.bottom ? y - rc.bottom : 0
      if (!best || d < best.d) best = { r, d }
    })
    if (!best) return null
    const { r } = best
    const rc = laneRefs.current[r]!.getBoundingClientRect()
    const row = rows[r]
    const step = row.start + Math.max(0, Math.min(row.steps - 1, Math.floor(((x - rc.left) / rc.width) * row.steps)))
    const fromTop = Math.max(0, Math.min(STRING_COUNT - 1, Math.floor(((y - rc.top) / rc.height) * STRING_COUNT)))
    return { step, string: STRING_COUNT - 1 - fromTop }
  }

  // Drags are tracked on the window so they can leave the note.
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const d = drag.current
      if (!d) return
      if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < DRAG_THRESHOLD) return
      d.moved = true
      const spot = spotAt(e.clientX, e.clientY)
      if (!spot) return
      const note = notes.find((n) => n.id === d.id)
      if (!note) return
      if (d.kind === 'move') {
        const next = moveNote(notes, d.id, spot.string, Math.max(0, Math.min(total - note.length, spot.step - d.grab)), total)
        if (next) setDraft(next)
      } else setDraft(resizeNoteEnd(notes, d.id, spot.step + 1, total))
    }
    const onUp = () => {
      const d = drag.current
      if (!d) return
      drag.current = null
      if (d.moved) {
        suppressClick.current = true
        setTimeout(() => (suppressClick.current = false), 0)
        if (draft && draft !== notes) onChange(draft)
      }
      setDraft(null)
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

  /** A digit typed at a spot: changes the note there, or adds one. Two quick digits make 10–15. */
  const typeDigit = (digit: number, string: number, step: number) => {
    const now = Date.now()
    const existing = noteAt(notes, string, step)
    const prev = typing.current
    let fret = digit
    if (existing && prev?.id === existing.id && now - prev.at < TWO_DIGIT_MS && prev.value * 10 + digit <= MAX_FRET && prev.value > 0) fret = prev.value * 10 + digit
    if (existing) {
      onChange(setNoteFret(notes, existing.id, fret))
      typing.current = fret === digit ? { id: existing.id, value: digit, at: now } : null
      lastFret.current[string] = fret
      sound(string, fret)
      onAnnounce(`Fret ${fret}`)
      return
    }
    const id = newId()
    const next = placeNote(notes, { id, string, fret, start: step, length: DEFAULT_NOTE_LENGTH }, total)
    if (!next) {
      onRefuse(`The ${names[string]} string is already playing a note there`)
      return
    }
    onChange(next)
    typing.current = { id, value: digit, at: now }
    lastFret.current[string] = fret
    sound(string, fret)
    onAnnounce(`Added fret ${fret} on the ${names[string]} string`)
  }

  const moveCursor = (string: number, step: number) => {
    const rows = rowsRef.current
    const s = Math.max(0, Math.min(STRING_COUNT - 1, string))
    const st = Math.max(0, Math.min(total - 1, step))
    const rowOf = (x: number) => rows.findIndex((r) => x >= r.start && x < r.start + r.steps)
    if (rowOf(st) !== rowOf(at.step)) pendingFocus.current = { kind: 'lane' }
    setCursor({ string: s, step: st })
    const here = noteAt(notes, s, st)
    onAnnounce(`${names[s]} string, ${describePosition(st)}, ${here ? `fret ${here.fret}` : 'empty'}`)
  }

  const onLaneKey = (e: KeyboardEvent) => {
    if (e.target !== e.currentTarget) return
    const big = e.metaKey || e.ctrlKey ? STEPS_PER_BEAT : 1
    const handled = () => {
      e.preventDefault()
      e.stopPropagation()
    }
    const here = noteAt(notes, at.string, at.step)
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      handled()
      moveCursor(at.string, at.step + (e.key === 'ArrowRight' ? big : -big))
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      handled()
      moveCursor(at.string + (e.key === 'ArrowUp' ? 1 : -1), at.step)
    } else if (e.key === 'Home' || e.key === 'End') {
      handled()
      moveCursor(at.string, e.key === 'Home' ? 0 : total - 1)
    } else if (/^[0-9]$/.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey) {
      handled()
      typeDigit(Number(e.key), at.string, at.step)
    } else if (e.key === 'Enter' && here) {
      handled()
      onSelect(here.id)
      pendingFocus.current = { kind: 'note', id: here.id }
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && here) {
      handled()
      onChange(removeNote(notes, here.id))
      onAnnounce(`Removed fret ${here.fret} on the ${names[here.string]} string`)
    } else if (e.key === 'p' || e.key === 'P') {
      handled()
      onSeek?.(at.step)
    } else if (e.key !== 'Escape' && e.key !== 'Tab' && e.key !== ' ') {
      // Keep keys meant for the melody away from the chord grid around it.
      e.stopPropagation()
    }
  }

  const onNoteKey = (e: KeyboardEvent, n: MelodyNote) => {
    const handled = () => {
      e.preventDefault()
      e.stopPropagation()
    }
    const big = e.metaKey || e.ctrlKey ? STEPS_PER_BEAT : 1
    const apply = (next: MelodyNote[] | null, refusal: string) => {
      if (!next || next === notes) {
        onRefuse(refusal)
        return
      }
      onChange(next)
      pendingFocus.current = { kind: 'note', id: n.id }
      const moved = next.find((x) => x.id === n.id)
      if (moved) {
        setCursor({ string: moved.string, step: moved.start })
        onAnnounce(describe(moved))
      }
    }
    if (/^[0-9]$/.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey) {
      handled()
      typeDigit(Number(e.key), n.string, n.start)
      pendingFocus.current = { kind: 'note', id: n.id }
    } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && e.shiftKey) {
      handled()
      apply(resizeNoteEnd(notes, n.id, n.start + n.length + (e.key === 'ArrowRight' ? big : -big), total), e.key === 'ArrowRight' ? 'No room to make it longer' : 'It’s already as short as it gets')
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      handled()
      apply(moveNote(notes, n.id, n.string, n.start + (e.key === 'ArrowRight' ? big : -big), total), 'Another note is in the way')
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      handled()
      apply(moveNote(notes, n.id, n.string + (e.key === 'ArrowUp' ? 1 : -1), n.start, total), 'That string is busy there')
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      handled()
      onChange(removeNote(notes, n.id))
      onSelect(null)
      setCursor({ string: n.string, step: n.start })
      pendingFocus.current = { kind: 'lane' }
      onAnnounce(`Removed fret ${n.fret} on the ${names[n.string]} string`)
    } else if (e.key === 'Escape' || e.key === 'Enter') {
      handled()
      onSelect(null)
      setCursor({ string: n.string, step: n.start })
      pendingFocus.current = { kind: 'lane' }
    } else if (e.key === 'p' || e.key === 'P') {
      handled()
      onSeek?.(n.start)
    } else if (e.key !== 'Tab' && e.key !== ' ') e.stopPropagation()
  }

  const onLaneClick = (e: ReactMouseEvent) => {
    if (suppressClick.current || (e.target as HTMLElement).closest('.tab-note')) return
    const spot = spotAt(e.clientX, e.clientY)
    if (!spot) return
    setCursor(spot)
    const fret = lastFret.current[spot.string]
    const id = newId()
    const next = placeNote(notes, { id, string: spot.string, fret, start: spot.step, length: DEFAULT_NOTE_LENGTH }, total)
    if (!next) return
    onChange(next)
    onSelect(id)
    typing.current = null
    pendingFocus.current = { kind: 'note', id }
    sound(spot.string, fret)
  }

  const onNotePointerDown = (e: ReactPointerEvent, n: MelodyNote, kind: Drag['kind']) => {
    if (e.button !== 0) return
    e.stopPropagation()
    // Touch: the first tap selects; only a selected note drags, so swiping across the lane still scrolls.
    if (e.pointerType === 'touch' && n.id !== selectedId) {
      onSelect(n.id)
      return
    }
    const spot = spotAt(e.clientX, e.clientY)
    drag.current = { kind, id: n.id, grab: spot ? spot.step - n.start : 0, x: e.clientX, y: e.clientY, moved: false }
  }

  if (!open) return <>{children(undefined)}</>

  const renderLane = (row: GridRow, r: number) => {
    const rowEnd = row.start + row.steps
    const pct = (steps: number) => `${(steps / row.steps) * 100}%`
    const cursorHere = at.step >= row.start && at.step < rowEnd
    return (
      <div
        className="tab-lane"
        ref={(el) => {
          laneRefs.current[r] = el
          rowsRef.current[r] = row
        }}
        data-lane-row={r}
        style={{ '--bars': row.bars } as CSSProperties}
        role="group"
        aria-roledescription="tab"
        aria-label={`${label} melody, bars ${row.firstBar + 1}–${row.firstBar + row.bars}. Arrows move, digits type a fret, Enter selects a note, Delete removes it.`}
        tabIndex={cursorHere ? 0 : -1}
        onKeyDown={onLaneKey}
        onClick={onLaneClick}
      >
        <div className="tab-names" aria-hidden="true">
          {[...names].reverse().map((name, i) => (
            <span key={i}>{name}</span>
          ))}
        </div>
        {Array.from({ length: STRING_COUNT }, (_, i) => (
          <div key={i} className="tab-string" style={{ top: `calc(${i + 0.5} * var(--string-h))` }} aria-hidden="true" />
        ))}

        {shown.map((n) => {
          const end = n.start + n.length
          if (end <= row.start || n.start >= rowEnd) return null
          const segStart = Math.max(n.start, row.start)
          const segEnd = Math.min(end, rowEnd)
          const isHead = segStart === n.start
          const isTail = segEnd === end
          const selected = n.id === selectedId
          return (
            <div
              key={n.id}
              className={`tab-note ${selected ? 'is-selected' : ''} ${isHead ? '' : 'is-continued'}`}
              data-note-id={n.id}
              data-head={isHead}
              style={{ left: pct(segStart - row.start), width: pct(segEnd - segStart), top: `calc(${STRING_COUNT - 1 - n.string} * var(--string-h))` }}
              role="button"
              tabIndex={-1}
              aria-label={describe(n)}
              aria-pressed={selected}
              onPointerDown={(e) => onNotePointerDown(e, n, 'move')}
              onKeyDown={(e) => onNoteKey(e, n)}
              onFocus={() => {
                onSelect(n.id)
                setCursor({ string: n.string, step: n.start })
              }}
            >
              {isHead && <span className="tab-fret">{n.fret}</span>}
              {isTail && <span className="tab-note-end" aria-hidden="true" onPointerDown={(e) => onNotePointerDown(e, n, 'end')} />}
            </div>
          )
        })}

        {cursorHere && (
          <div
            className="tab-caret"
            style={{ left: pct(at.step - row.start), width: pct(1), top: `calc(${STRING_COUNT - 1 - at.string} * var(--string-h))` }}
            aria-hidden="true"
          />
        )}
        <div className="tab-cursor" data-lane-cursor={r} aria-hidden="true" />
      </div>
    )
  }

  return <>{children(renderLane)}</>
}
