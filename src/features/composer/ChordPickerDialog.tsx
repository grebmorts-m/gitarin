import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { detectChords, MUTED, soundedNotes } from '../../theory'
import type { ChordShape, Frets, Tuning } from '../../theory'
import { nameForShape } from '../../songs'
import { strum } from '../../audio/guitar'
import { ChordDiagram } from '../../ui/ChordDiagram'
import { PlayIcon } from '../../ui/icons'
import { chordColor } from './chordColors'
import { Fretboard } from '../analyzer/Fretboard'
import { ChordFinder } from '../analyzer/ChordFinder'
import { DEFAULT_FINDER, toFinderChord } from '../analyzer/finderChord'
import type { FinderChord } from '../analyzer/finderChord'
import './ChordPickerDialog.css'

interface Props {
  tuning: Tuning
  title: string
  /** Where the chord goes, under the title. */
  subtitle?: string
  /** Extra line before the fretboard. */
  note?: string
  /** Shape to start from (editing); empty fretboard when omitted. */
  initial?: { name: string; frets: Frets }
  /** Text of the confirm button for a chord name, e.g. "Add Am". */
  submitLabel: (name: string) => string
  onSubmit: (chord: { name: string; frets: Frets }) => void
  onClose: () => void
  /** Chords already in the song, offered as one-click picks (adding only). */
  songChords?: readonly ChordShape[]
  /** A song chord to leave out of the picks (the one being changed); the rest keep their song colours. */
  excludeChordId?: string
  /** Verb for a song-chord pick, in its tooltip: "Add D", "Use D". */
  pickVerb?: string
  onPickExisting?: (chordId: string) => void
  /** Editing a song chord: take it out of the song altogether (a rare, song-wide action, so it lives here). */
  onRemove?: () => void
  removeLabel?: string
}

/** Detected chord → finder pickers, when it maps onto them. */
function finderFor(frets: Frets, tuning: Tuning): FinderChord | null {
  const [best] = detectChords(frets, tuning)
  return (best && toFinderChord(best)) || null
}

/** Modal fretboard + chord finder for adding a chord to the grid or editing one. */
export function ChordPickerDialog({
  tuning,
  title,
  subtitle,
  note,
  initial,
  submitLabel,
  onSubmit,
  onClose,
  songChords = [],
  excludeChordId,
  pickVerb = 'Add',
  onPickExisting,
  onRemove,
  removeLabel = 'Remove from song',
}: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const [start] = useState<Frets>(() => initial?.frets ?? MUTED)
  const [frets, setFrets] = useState<Frets>(start)
  const [finder, setFinder] = useState<FinderChord>(() => (initial && finderFor(initial.frets, tuning)) || DEFAULT_FINDER)
  // Start on the chord's current name if it's one of the detected names.
  const [chosen, setChosen] = useState(() => (initial ? Math.max(0, detectChords(initial.frets, tuning).findIndex((m) => m.symbol === initial.name)) : 0))

  useEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
  }, [])

  const picks = songChords.filter((c) => c.id !== excludeChordId).length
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
        // A click on the backdrop lands on the dialog element itself. Once frets are tapped, a stray click
        // outside shouldn't throw them away: closing then takes × or Esc.
        if (e.target === e.currentTarget && frets === start) ref.current?.close()
      }}
    >
      <div className="chord-picker-body">
        <header className="chord-picker-head">
          <div className="chord-picker-titles">
            <h2 id="chord-picker-title">{title}</h2>
            {subtitle && <p className="muted chord-picker-subtitle">{subtitle}</p>}
          </div>
          <button type="button" className="secondary icon-close" aria-label="Close" onClick={() => ref.current?.close()}>
            ×
          </button>
        </header>
        <div className="chord-picker-scroll">
          {onPickExisting && picks > 0 && (
            <section className="chord-picker-existing" aria-labelledby="chord-picker-existing-title">
              <h3 id="chord-picker-existing-title">Chords in this song</h3>
              <ul>
                {songChords.map((c, i) =>
                  c.id === excludeChordId ? null : (
                    <li key={c.id}>
                      <button
                        type="button"
                        className="existing-chord"
                        style={{ '--chord-color': chordColor(i) } as CSSProperties}
                        title={`${pickVerb} ${c.name}`}
                        onClick={() => onPickExisting(c.id)}
                      >
                        <span className="chord-name">{c.name}</span>
                        <ChordDiagram frets={c.frets} width={56} />
                      </button>
                    </li>
                  ),
                )}
              </ul>
            </section>
          )}

          <p className="muted chord-picker-hint">
            {note && <>{note} </>}
            {onPickExisting && picks > 0 ? 'Or make a new one: pick' : 'Pick'} the frets you’re holding, or a shape below.
          </p>

          <Fretboard frets={frets} tuning={tuning} onChange={changeFrets} />

          <ChordFinder chord={finder} tuning={tuning} selected={frets} onChordChange={setFinder} onPick={changeFrets} />
        </div>
        <footer className="chord-picker-foot">
          <div className="chord-picker-result" aria-live="polite">
            {name ? <span className="chord-name chord-picker-name">{name}</span> : <span className="muted chord-picker-empty">Tap the frets you’re holding</span>}
            {matches.length > 1 &&
              matches.map((m, i) => (
                <button key={m.symbol} type="button" className={`chip ${m === match ? 'is-active' : ''}`} aria-pressed={m === match} onClick={() => setChosen(i)}>
                  {m.symbol}
                </button>
              ))}
            <div className="chord-picker-actions">
              {onRemove && (
                <button type="button" className="link-button is-danger chord-picker-remove" onClick={onRemove}>
                  {removeLabel}
                </button>
              )}
              <button type="button" className="secondary" onClick={() => void strum(frets, tuning)} disabled={notes.length === 0}>
                <PlayIcon size={14} />
                Strum
              </button>
              <button type="button" onClick={submit} disabled={!name}>
                {name ? submitLabel(name) : submitLabel('').trim()}
              </button>
            </div>
          </div>
        </footer>
      </div>
    </dialog>
  )
}
