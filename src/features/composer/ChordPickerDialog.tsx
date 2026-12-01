import { useEffect, useMemo, useRef, useState } from 'react'
import { detectChords, MUTED, soundedNotes } from '../../theory'
import type { Frets, Tuning } from '../../theory'
import { nameForShape } from '../../songs'
import { strum } from '../../audio/guitar'
import { Fretboard } from '../analyzer/Fretboard'
import { ChordFinder } from '../analyzer/ChordFinder'
import { DEFAULT_FINDER, toFinderChord } from '../analyzer/finderChord'
import type { FinderChord } from '../analyzer/finderChord'
import './ChordPickerDialog.css'

interface Props {
  tuning: Tuning
  /** Shown in the heading, e.g. "bar 3, beat 2". */
  where: string
  onAdd: (chord: { name: string; frets: Frets }) => void
  onClose: () => void
}

/** Modal fretboard + chord finder for adding a new chord straight onto the grid. */
export function ChordPickerDialog({ tuning, where, onAdd, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const [frets, setFrets] = useState<Frets>(MUTED)
  const [finder, setFinder] = useState<FinderChord>(DEFAULT_FINDER)
  const [chosen, setChosen] = useState(0)

  useEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
  }, [])

  const matches = useMemo(() => detectChords(frets, tuning), [frets, tuning])
  const notes = useMemo(() => soundedNotes(frets, tuning), [frets, tuning])
  const match = matches[Math.min(chosen, matches.length - 1)]
  const name = notes.length === 0 ? null : match ? match.symbol : nameForShape(frets, tuning)

  const changeFrets = (next: Frets) => {
    setFrets(next)
    setChosen(0)
    // Keep the finder in step with what's on the fretboard.
    const [best] = detectChords(next, tuning)
    const fc = best && toFinderChord(best)
    if (fc) setFinder(fc)
  }

  const add = () => {
    if (name) onAdd({ name, frets })
  }

  return (
    <dialog
      ref={ref}
      className="chord-picker"
      aria-labelledby="chord-picker-title"
      onClose={onClose}
      // Keep editor shortcuts (Space = play, Esc = deselect) out of the dialog.
      onKeyDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        // A click on the backdrop lands on the dialog element itself.
        if (e.target === e.currentTarget) ref.current?.close()
      }}
    >
      <div className="chord-picker-body">
        <header className="chord-picker-head">
          <h2 id="chord-picker-title">Add a chord at {where}</h2>
          <button type="button" className="secondary icon-close" aria-label="Close" onClick={() => ref.current?.close()}>
            ×
          </button>
        </header>

        <p className="muted chord-picker-hint">Click the frets you're holding, or pick a shape below.</p>

        <Fretboard frets={frets} tuning={tuning} onChange={changeFrets} />

        <div className="chord-picker-result" aria-live="polite">
          <span className="chord-name chord-picker-name">{name ?? '—'}</span>
          {matches.length > 1 &&
            matches.map((m, i) => (
              <button
                key={m.symbol}
                type="button"
                className={`chip ${m === match ? 'is-active' : ''}`}
                aria-pressed={m === match}
                onClick={() => setChosen(i)}
              >
                {m.symbol}
              </button>
            ))}
          <div className="chord-picker-actions">
            <button type="button" className="secondary" onClick={() => void strum(frets, tuning)} disabled={notes.length === 0}>
              ▶ Strum
            </button>
            <button type="button" onClick={add} disabled={!name}>
              {name ? `Add ${name}` : 'Add'}
            </button>
          </div>
        </div>

        <ChordFinder chord={finder} tuning={tuning} selected={frets} onChordChange={setFinder} onPick={changeFrets} />
      </div>
    </dialog>
  )
}
