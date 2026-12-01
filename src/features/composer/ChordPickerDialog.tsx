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
  title: string
  /** Extra line under the title. */
  note?: string
  /** Shape to start from (editing); empty fretboard when omitted. */
  initial?: { name: string; frets: Frets }
  /** Text of the confirm button for a chord name, e.g. "Add Am". */
  submitLabel: (name: string) => string
  onSubmit: (chord: { name: string; frets: Frets }) => void
  onClose: () => void
}

/** Detected chord → finder pickers, when it maps onto them. */
function finderFor(frets: Frets, tuning: Tuning): FinderChord | null {
  const [best] = detectChords(frets, tuning)
  return (best && toFinderChord(best)) || null
}

/** Modal fretboard + chord finder for adding a chord to the grid or editing one. */
export function ChordPickerDialog({ tuning, title, note, initial, submitLabel, onSubmit, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const [frets, setFrets] = useState<Frets>(initial?.frets ?? MUTED)
  const [finder, setFinder] = useState<FinderChord>(() => (initial && finderFor(initial.frets, tuning)) || DEFAULT_FINDER)
  // Start on the chord's current name if it's one of the detected names.
  const [chosen, setChosen] = useState(() => (initial ? Math.max(0, detectChords(initial.frets, tuning).findIndex((m) => m.symbol === initial.name)) : 0))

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
    const fc = finderFor(next, tuning)
    if (fc) setFinder(fc)
  }

  const submit = () => {
    if (name) onSubmit({ name, frets })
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
          <h2 id="chord-picker-title">{title}</h2>
          <button type="button" className="secondary icon-close" aria-label="Close" onClick={() => ref.current?.close()}>
            ×
          </button>
        </header>

        <p className="muted chord-picker-hint">
          {note && <>{note} </>}
          Click the frets you're holding, or pick a shape below.
        </p>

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
            <button type="button" onClick={submit} disabled={!name}>
              {name ? submitLabel(name) : submitLabel('').trim()}
            </button>
          </div>
        </div>

        <ChordFinder chord={finder} tuning={tuning} selected={frets} onChordChange={setFinder} onPick={changeFrets} />
      </div>
    </dialog>
  )
}
