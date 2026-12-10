import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { player } from '../../audio/player'
import type { PlayState } from '../../audio/player'
import { formatPosition } from '../../audio/schedule'
import type { ChordShape } from '../../theory'
import { ChordDiagram } from '../../ui/ChordDiagram'
import { CountInIcon, LoopIcon, MetronomeIcon, PauseIcon, PlayIcon, RedoIcon, StopIcon, UndoIcon } from '../../ui/icons'
import './TransportBar.css'

/** The chord held at a position, and the next one with how far away it is. */
export interface ChordsNow {
  now: ChordShape | null
  next: (ChordShape & { inSteps: number }) | null
}

/** What the playing row shows; recomputed every frame, re-rendered only when it changes. */
interface Hud {
  count: number | null
  now: ChordShape | null
  next: ChordShape | null
  beats: number
  soon: boolean
}

interface Props {
  state: PlayState
  /** Name of the part that plays. */
  partName: string
  loop: boolean
  metronome: boolean
  canPlay: boolean
  /** Chords at a position in the playing part, for the now/next row. */
  chordsAt?: (step: number) => ChordsNow
  countIn: boolean
  onCountInChange: (countIn: boolean) => void
  onPlay: () => void
  onLoopChange: (loop: boolean) => void
  onMetronomeChange: (metronome: boolean) => void
  /** What undo and redo would change ("move G"); null when there's nothing to undo or redo. */
  undoLabel: string | null
  redoLabel: string | null
  onUndo: () => void
  onRedo: () => void
  /** Something else (a toast) is already talking above the bar: skip the undo-label flash. */
  quiet?: boolean
  /** Text is being read above the bar: on phones the now/next row shrinks to one line of names. */
  compactHud?: boolean
}

const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
const UNDO_KEY = mac ? '⌘Z' : 'Ctrl+Z'
const REDO_KEY = mac ? '⇧⌘Z' : 'Ctrl+Y'

export function TransportBar({ state, partName, loop, metronome, canPlay, chordsAt, countIn, onCountInChange, onPlay, onLoopChange, onMetronomeChange, undoLabel, redoLabel, onUndo, onRedo, quiet = false, compactHud = false }: Props) {
  const barRef = useRef<HTMLDivElement>(null)
  const positionRef = useRef<HTMLSpanElement>(null)
  const [hud, setHud] = useState<Hud | null>(null)

  // After an edit, the Undo button briefly says what it would undo: touch has no tooltip to tell.
  const [flash, setFlash] = useState<string | null>(null)
  const [seenLabel, setSeenLabel] = useState(undoLabel)
  if (undoLabel !== seenLabel) {
    setSeenLabel(undoLabel)
    setFlash(undoLabel && !quiet ? undoLabel : null)
  }
  useEffect(() => {
    if (!flash) return
    const t = setTimeout(() => setFlash(null), 2400)
    return () => clearTimeout(t)
  }, [flash])
  const hudKey = useRef('')

  // Position text updates every frame without re-rendering; the now/next row only when what it shows changes.
  useEffect(() => {
    let frame = 0
    const draw = () => {
      const pos = player.getPosition()
      if (positionRef.current) positionRef.current.textContent = formatPosition(pos ?? 0)
      const count = player.getCountIn()
      const info = pos != null ? chordsAt?.(pos) : undefined
      let next: Hud | null = null
      if (count != null) {
        // Counting in: the chord to have ready is the one the part starts on.
        next = { count, now: null, next: info?.now ?? info?.next ?? null, beats: count, soon: count === 1 }
      } else if (info && (info.now || info.next)) {
        const steps = info.next?.inSteps ?? 0
        next = { count: null, now: info.now, next: info.next, beats: Math.ceil(steps / 4), soon: info.next != null && steps <= 4 }
      }
      const key = next ? [next.count, next.now?.id, next.now?.frets, next.next?.id, next.next?.frets, next.beats, next.soon].join('|') : ''
      if (key !== hudKey.current) {
        hudKey.current = key
        setHud(next)
      }
      if (state === 'playing') frame = requestAnimationFrame(draw)
    }
    draw()
    return () => cancelAnimationFrame(frame)
  }, [state, chordsAt])

  // Publish the bar's height so things floating above it (the undo toast) clear it at any size.
  useLayoutEffect(() => {
    const el = barRef.current
    if (!el) return
    const root = document.documentElement
    const ro = new ResizeObserver(() => root.style.setProperty('--transport-h', `${el.offsetHeight}px`))
    ro.observe(el)
    return () => {
      ro.disconnect()
      root.style.removeProperty('--transport-h')
    }
  }, [])

  const playing = state === 'playing'

  return (
    <div className={`transport ${compactHud ? 'is-compact-hud' : ''}`} role="toolbar" aria-label="Playback" data-state={state} ref={barRef}>
      {/* What to hold now and what to change to next, readable from arm's length with a guitar on. */}
      {hud && (
        <div className="transport-hud" aria-hidden="true">
          <div className="hud-slot hud-now">
            {hud.count != null ? (
              <>
                <span className="hud-count">{hud.count}</span>
                <span className="hud-text">
                  <span className="hud-label">Count-in</span>
                  <span className="hud-pips">
                    {[0, 1, 2, 3].map((i) => (
                      <span key={i} className={`hud-pip ${i < 5 - hud.count! ? 'is-on' : ''} ${i === 0 ? 'is-accent' : ''}`} />
                    ))}
                  </span>
                </span>
              </>
            ) : hud.now ? (
              <>
                <ChordDiagram frets={hud.now.frets} width={40} />
                <span className="hud-text">
                  <span className="hud-label">Now</span>
                  <span className="chord-name hud-name">{hud.now.name}</span>
                </span>
              </>
            ) : (
              <span className="hud-label">Rest</span>
            )}
          </div>
          {hud.next && (
            <div className={`hud-slot hud-next ${hud.soon ? 'is-soon' : ''}`}>
              <ChordDiagram frets={hud.next.frets} width={40} />
              <span className="hud-text">
                <span className="hud-label">{hud.count != null ? 'First' : hud.soon ? 'Next beat' : `Next in ${hud.beats} beats`}</span>
                <span className="chord-name hud-name">{hud.next.name}</span>
              </span>
            </div>
          )}
        </div>
      )}
      <button
        type="button"
        className={`transport-play ${playing ? 'is-playing' : ''}`}
        onClick={() => (playing ? player.pause() : onPlay())}
        disabled={!canPlay && !playing}
        aria-label={playing ? 'Pause' : 'Play'}
        title={playing ? 'Pause (Space)' : canPlay ? 'Play (Space)' : 'Add a chord to this part, or turn on the metronome, to play'}
      >
        {playing ? <PauseIcon size={20} /> : <PlayIcon size={20} />}
      </button>
      <button type="button" className="secondary transport-stop" onClick={() => player.stop()} disabled={state === 'stopped'} aria-label="Stop" title="Stop and rewind">
        <StopIcon />
      </button>
      <span className="transport-part chord-name" title={`${partName}: the part Play and Space play`}>
        {partName}
      </span>
      <span className="transport-position" title="Bar.beat">
        <span className="muted unit">Bar</span> <span ref={positionRef}>1.1</span>
      </span>
      {/* Always in reach, including on touch screens where there's no keyboard shortcut. */}
      {/* Spoken: the count-in once, then each chord change ("D, next G"). The row above is visual only. */}
      <span className="sr-only" aria-live="polite">
        {hud ? (hud.count != null ? (hud.count === 4 ? `Count-in${hud.next ? `, first ${hud.next.name}` : ''}` : '') : `${hud.now?.name ?? 'Rest'}${hud.next ? `, next ${hud.next.name}` : ''}`) : ''}
      </span>
      <div className="transport-history">
        {flash && (
          <span className="undo-flash" aria-hidden="true">
            Undo {flash}
          </span>
        )}
        <button
          type="button"
          className="secondary transport-undo"
          onClick={onUndo}
          disabled={!undoLabel}
          aria-label={undoLabel ? `Undo ${undoLabel}` : 'Undo'}
          title={undoLabel ? `Undo ${undoLabel} (${UNDO_KEY})` : 'Nothing to undo'}
        >
          <UndoIcon />
        </button>
        <button
          type="button"
          className="secondary transport-undo"
          onClick={onRedo}
          disabled={!redoLabel}
          aria-label={redoLabel ? `Redo ${redoLabel}` : 'Redo'}
          title={redoLabel ? `Redo ${redoLabel} (${REDO_KEY})` : 'Nothing to redo'}
        >
          <RedoIcon />
        </button>
      </div>
      <div className="transport-toggles">
        <button type="button" className={`toggle ${loop ? 'is-on' : ''}`} aria-pressed={loop} aria-label="Loop" title="Loop" onClick={() => onLoopChange(!loop)}>
          <LoopIcon />
          <span className="toggle-label">Loop</span>
        </button>
        <button
          type="button"
          className={`toggle ${metronome ? 'is-on' : ''}`}
          aria-pressed={metronome}
          aria-label="Metronome"
          title="Metronome"
          onClick={() => onMetronomeChange(!metronome)}
        >
          <MetronomeIcon />
          <span className="toggle-label">Metronome</span>
        </button>
        <button
          type="button"
          className={`toggle ${countIn ? 'is-on' : ''}`}
          aria-pressed={countIn}
          aria-label="Count-in"
          title="Count in one bar before playing"
          onClick={() => onCountInChange(!countIn)}
        >
          <CountInIcon />
          <span className="toggle-label">Count-in</span>
        </button>
      </div>
    </div>
  )
}
