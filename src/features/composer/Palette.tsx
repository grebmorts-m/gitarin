import { useRef, useState } from 'react'
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { chordUses } from '../../songs'
import type { Song } from '../../songs'
import { prepareAnalyzerFor } from '../analyzer/analyzerState'
import { ChordDiagram } from '../../ui/ChordDiagram'
import { strum } from '../../audio/guitar'
import { useLocalStorage } from '../../ui/useLocalStorage'
import { chordColor } from './chordColors'
import './Palette.css'

const isBool = (v: unknown): v is boolean => typeof v === 'boolean'

interface Props {
  song: Song
  armedId: string | null
  /** Chord of the placement selected in a part: the detail describes it ahead of the focused chip. */
  selectedChordId?: string | null
  /** Pointer pressed on a chord: the editor decides whether it's a click (arm) or a drag. */
  onChordPointerDown: (e: ReactPointerEvent, chordId: string) => void
  onArm: (chordId: string | null) => void
  onEdit: (chordId: string) => void
  /** Extra controls at the end of the strip (help). */
  extra?: ReactNode
}

/**
 * The song's chords as a compact strip above the parts. Chips are drag sources and number-key
 * targets; the chord in focus (or armed, or under the pointer) shows its shape and tools in one slot.
 */
export function Palette({ song, armedId, selectedChordId = null, onChordPointerDown, onArm, onEdit, extra }: Props) {
  // One tab stop for the strip: arrows move between chords.
  const [current, setCurrent] = useState(0)
  const [hovered, setHovered] = useState<string | null>(null)
  // Chips show names by default; shapes on request, remembered across visits.
  const [showShapes, setShowShapes] = useLocalStorage('gitarin.palette.shapes', false, isBool)
  const listRef = useRef<HTMLUListElement>(null)
  const uses = chordUses(song)
  const active = Math.min(current, song.palette.length - 1)
  const shown =
    song.palette.find((c) => c.id === hovered) ??
    song.palette.find((c) => c.id === armedId) ??
    song.palette.find((c) => c.id === selectedChordId) ??
    song.palette[active]
  const shownIndex = shown ? song.palette.indexOf(shown) : -1
  const shownCount = shown ? (uses.get(shown.id) ?? 0) : 0

  const moveTo = (i: number) => {
    const n = song.palette.length
    const next = ((i % n) + n) % n
    setCurrent(next)
    listRef.current?.querySelectorAll<HTMLElement>('.palette-pick')[next]?.focus()
  }

  return (
    <section className="palette" aria-labelledby="palette-title">
      <div className="palette-strip">
        <h2 id="palette-title" className="palette-title">
          Chords
        </h2>

        {song.palette.length === 0 ? (
          <p className="muted palette-empty">
            No chords yet. Pick a beat in a part to find one, or{' '}
            <Link to="/analyzer" onClick={() => prepareAnalyzerFor(song)}>
              use the analyzer
            </Link>
            .
          </p>
        ) : (
          <div className="palette-scroll">
            <ul className={`palette-list ${showShapes ? 'is-shapes' : ''}`} ref={listRef} aria-label="Chords in this song. Arrow keys move between them, Enter picks one to place.">
              {song.palette.map((chord, i) => {
                const armed = chord.id === armedId
                return (
                  <li key={chord.id} style={{ '--chord-color': chordColor(i) } as CSSProperties}>
                    <button
                      type="button"
                      className={`palette-pick ${armed ? 'is-armed' : ''}`}
                      aria-pressed={armed}
                      aria-keyshortcuts={i < 9 ? String(i + 1) : undefined}
                      tabIndex={i === active ? 0 : -1}
                      title="Drag onto a part, or pick it and then a beat"
                      onFocus={() => setCurrent(i)}
                      onPointerEnter={(e) => e.pointerType === 'mouse' && setHovered(chord.id)}
                      onPointerLeave={() => setHovered(null)}
                      onPointerDown={(e) => {
                        setCurrent(i)
                        onChordPointerDown(e, chord.id)
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          onArm(armed ? null : chord.id)
                        } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
                          e.preventDefault()
                          moveTo(i + 1)
                        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
                          e.preventDefault()
                          moveTo(i - 1)
                        } else if (e.key === 'Home' || e.key === 'End') {
                          e.preventDefault()
                          moveTo(e.key === 'Home' ? 0 : song.palette.length - 1)
                        }
                      }}
                    >
                      {i < 9 && (
                        <span className="palette-key" aria-hidden="true">
                          {i + 1}
                        </span>
                      )}
                      {showShapes && (
                        <span className="palette-shape" aria-hidden="true">
                          <ChordDiagram frets={chord.frets} width={108} labels="below" />
                        </span>
                      )}
                      <span className="palette-name chord-name">{chord.name}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        )}
        <div className="palette-extra">
          {song.palette.length > 0 && (
            <button
              type="button"
              className={`palette-view-toggle ${showShapes ? 'is-on' : ''}`}
              aria-pressed={showShapes}
              aria-label="Show chord shapes"
              title={showShapes ? 'Show chord names only' : 'Show chord shapes'}
              onClick={() => setShowShapes((v) => !v)}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M6 4v16M10 4v16M14 4v16M18 4v16M6 4h12M6 9.5h12M6 15h12" />
                <circle cx="14" cy="12" r="1.6" fill="currentColor" />
              </svg>
              <span className="palette-view-label">Shapes</span>
            </button>
          )}
          {song.palette.length > 0 && (
            <Link to="/analyzer" className="palette-add" aria-label="Find a chord in the analyzer" onClick={() => prepareAnalyzerFor(song)}>
              + Find a chord
            </Link>
          )}
          {extra}
        </div>
      </div>

      {shown && (
        <div className={`palette-detail ${shown.id === armedId ? 'is-armed' : ''}`} style={{ '--chord-color': chordColor(shownIndex) } as CSSProperties} aria-live="off">
          <ChordDiagram frets={shown.frets} width={56} title={`${shown.name} shape`} />
          <div className="palette-detail-text">
            <span className="chord-name palette-detail-name">{shown.name}</span>
            <span className="palette-uses muted">{shownCount === 0 ? 'Not placed yet' : shownCount === 1 ? 'Placed once' : `Placed ${shownCount} times`}</span>
            {shown.id === armedId && (
              <span className="palette-armed-note">
                <span className="hint-keys">Now click a beat · Esc stops</span>
                <span className="hint-touch">Now tap a beat</span>
              </span>
            )}
          </div>
          <div className="palette-tools">
            <button type="button" className="secondary tool-button" onClick={() => void strum(shown.frets, song.tuning)}>
              Play
            </button>
            <button type="button" className="secondary tool-button" title={shownCount ? `Change its shape everywhere it's placed (${shownCount}), or remove it from the song` : 'Change its shape, or remove it from the song'} onClick={() => onEdit(shown.id)}>
              Edit
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
