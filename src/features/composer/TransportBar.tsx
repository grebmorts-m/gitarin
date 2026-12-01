import { useEffect, useRef } from 'react'
import { player } from '../../audio/player'
import type { PlayState } from '../../audio/player'
import { formatPosition } from '../../audio/schedule'
import './TransportBar.css'

interface Props {
  state: PlayState
  bpm: number
  /** Name of the part that plays. */
  partName: string
  loop: boolean
  metronome: boolean
  canPlay: boolean
  onPlay: () => void
  onLoopChange: (loop: boolean) => void
  onMetronomeChange: (metronome: boolean) => void
}

export function TransportBar({ state, bpm, partName, loop, metronome, canPlay, onPlay, onLoopChange, onMetronomeChange }: Props) {
  const positionRef = useRef<HTMLSpanElement>(null)

  // Position text updates every frame without re-rendering.
  useEffect(() => {
    let frame = 0
    const draw = () => {
      const pos = player.getPosition()
      if (positionRef.current) positionRef.current.textContent = formatPosition(pos ?? 0)
      if (state === 'playing') frame = requestAnimationFrame(draw)
    }
    draw()
    return () => cancelAnimationFrame(frame)
  }, [state])

  const playing = state === 'playing'

  return (
    <div className="transport" role="toolbar" aria-label="Playback">
      <button
        type="button"
        className="transport-play"
        onClick={() => (playing ? player.pause() : onPlay())}
        disabled={!canPlay && !playing}
        aria-label={playing ? 'Pause' : 'Play'}
        title={playing ? 'Pause (Space)' : 'Play (Space)'}
      >
        {playing ? '❚❚' : '▶'}
      </button>
      <button type="button" className="secondary transport-stop" onClick={() => player.stop()} disabled={state === 'stopped'} aria-label="Stop" title="Stop and rewind">
        ■
      </button>
      <span className="transport-part chord-name" title="The part Play and Space play">
        {partName}
      </span>
      <span className="transport-position" title="Bar.beat">
        <span className="muted">Bar</span> <span ref={positionRef}>1.1</span>
      </span>
      <span className="transport-bpm muted">{bpm} BPM · 4/4</span>
      <div className="transport-toggles">
        <button type="button" className={`toggle ${loop ? 'is-on' : ''}`} aria-pressed={loop} onClick={() => onLoopChange(!loop)}>
          ⟳ Loop
        </button>
        <button type="button" className={`toggle ${metronome ? 'is-on' : ''}`} aria-pressed={metronome} onClick={() => onMetronomeChange(!metronome)}>
          Click
        </button>
      </div>
    </div>
  )
}
