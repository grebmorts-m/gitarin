import { useEffect, useLayoutEffect, useRef } from 'react'
import { player } from '../../audio/player'
import type { PlayState } from '../../audio/player'
import { formatPosition } from '../../audio/schedule'
import { LoopIcon, MetronomeIcon, PauseIcon, PlayIcon, StopIcon } from '../../ui/icons'
import './TransportBar.css'

interface Props {
  state: PlayState
  bpm: number
  /** Name of the part that plays. */
  partName: string
  loop: boolean
  metronome: boolean
  canPlay: boolean
  /** Name of the chord at a position in the playing part, for the readout. */
  chordAt?: (step: number) => string | null
  onPlay: () => void
  onLoopChange: (loop: boolean) => void
  onMetronomeChange: (metronome: boolean) => void
}

export function TransportBar({ state, bpm, partName, loop, metronome, canPlay, chordAt, onPlay, onLoopChange, onMetronomeChange }: Props) {
  const barRef = useRef<HTMLDivElement>(null)
  const positionRef = useRef<HTMLSpanElement>(null)
  const chordRef = useRef<HTMLSpanElement>(null)

  // Position text updates every frame without re-rendering.
  useEffect(() => {
    let frame = 0
    const draw = () => {
      const pos = player.getPosition()
      if (positionRef.current) positionRef.current.textContent = formatPosition(pos ?? 0)
      if (chordRef.current) {
        const name = state === 'playing' && pos != null ? (chordAt?.(Math.floor(pos)) ?? '') : ''
        if (chordRef.current.textContent !== name) chordRef.current.textContent = name
      }
      if (state === 'playing') frame = requestAnimationFrame(draw)
    }
    draw()
    return () => cancelAnimationFrame(frame)
  }, [state, chordAt])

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
    <div className="transport" role="toolbar" aria-label="Playback" ref={barRef}>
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
      <span className="transport-chord chord-name" ref={chordRef} title="Sounding now" />
      <span className="transport-position" title="Bar.beat">
        <span className="muted unit">Bar</span> <span ref={positionRef}>1.1</span>
      </span>
      <span className="transport-bpm muted unit">{bpm} BPM · 4/4</span>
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
      </div>
    </div>
  )
}
