import { useState } from 'react'
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react'
import { Link } from 'react-router-dom'
import type { Song } from '../../songs'
import { prepareAnalyzerFor } from '../analyzer/analyzerState'
import { ChordDiagram } from '../../ui/ChordDiagram'
import { strum } from '../../audio/guitar'
import { chordColor } from './chordColors'
import './Palette.css'

interface Props {
  song: Song
  armedId: string | null
  /** Pointer pressed on a chord: the editor decides whether it's a click (arm) or a drag. */
  onChordPointerDown: (e: ReactPointerEvent, chordId: string) => void
  onArm: (chordId: string | null) => void
  onEdit: (chordId: string) => void
  onRemove: (chordId: string) => void
}

export function Palette({ song, armedId, onChordPointerDown, onArm, onEdit, onRemove }: Props) {
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const uses = new Map<string, number>()
  for (const e of song.events) uses.set(e.chordId, (uses.get(e.chordId) ?? 0) + 1)

  return (
    <section className="palette panel" aria-labelledby="palette-title">
      <div className="palette-head">
        <h2 id="palette-title">Chords</h2>
        <Link to="/analyzer" className="palette-add" onClick={() => prepareAnalyzerFor(song)}>
          + Add chords from the analyzer
        </Link>
      </div>

      {song.palette.length === 0 ? (
        <p className="muted palette-empty">
          This song has no chords yet. Open the analyzer, find a chord, and press “Add to song”.
        </p>
      ) : (
        <ul className="palette-list">
          {song.palette.map((chord, i) => {
            const armed = chord.id === armedId
            const count = uses.get(chord.id) ?? 0
            return (
              <li key={chord.id} className={`palette-chord ${armed ? 'is-armed' : ''}`} style={{ '--chord-color': chordColor(i) } as CSSProperties}>
                <button
                  type="button"
                  className="palette-pick"
                  aria-pressed={armed}
                  title="Drag onto the grid, or click and then click a beat"
                  onPointerDown={(e) => onChordPointerDown(e, chord.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      onArm(armed ? null : chord.id)
                    }
                  }}
                >
                  <span className="palette-name chord-name">{chord.name}</span>
                  <ChordDiagram frets={chord.frets} width={64} title={`${chord.name} shape`} />
                  <span className="palette-uses muted">{count === 0 ? 'unused' : `used ${count}×`}</span>
                </button>
                <div className="palette-tools">
                  <button type="button" className="icon-button-sm" aria-label={`Play ${chord.name}`} onClick={() => void strum(chord.frets, song.tuning)}>
                    ▶
                  </button>
                  <button
                    type="button"
                    className="icon-button-sm secondary"
                    aria-label={`Edit ${chord.name}`}
                    title={count ? `Edit (changes all ${count} placements)` : 'Edit'}
                    onClick={() => onEdit(chord.id)}
                  >
                    ✎
                  </button>
                  {confirmId === chord.id ? (
                    <button
                      type="button"
                      className="icon-button-sm danger"
                      aria-label={`Confirm removing ${chord.name} and its ${count} placements`}
                      title={`Remove ${chord.name} and its ${count} placements`}
                      onClick={() => {
                        setConfirmId(null)
                        onRemove(chord.id)
                      }}
                      onBlur={() => setConfirmId(null)}
                    >
                      ✓
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="icon-button-sm secondary"
                      aria-label={`Remove ${chord.name}`}
                      title={count ? `Remove (also removes it from the grid)` : 'Remove'}
                      onClick={() => (count ? setConfirmId(chord.id) : onRemove(chord.id))}
                    >
                      ×
                    </button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
