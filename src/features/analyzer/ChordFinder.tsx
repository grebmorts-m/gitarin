import { useMemo } from 'react'
import { CHORD_TYPES, fingeringsFor, ROOTS } from '../../theory'
import type { Frets, Tuning } from '../../theory'
import { ChordDiagram } from '../../ui/ChordDiagram'
import { strum } from '../../audio/guitar'
import { finderSymbol } from './finderChord'
import './ChordFinder.css'
import type { FinderChord } from './finderChord'
import { PlayIcon } from '../../ui/icons'

interface Props {
  chord: FinderChord
  tuning: Tuning
  selected: Frets
  onChordChange: (chord: FinderChord) => void
  onPick: (frets: Frets) => void
}

/** Chord name → playable shapes in the current tuning. */
export function ChordFinder({ chord, tuning, selected, onChordChange, onPick }: Props) {
  const symbol = finderSymbol(chord)
  const shapes = useMemo(() => fingeringsFor(symbol, tuning), [symbol, tuning])
  const selectedKey = selected.join(',')
  const knownSuffix = CHORD_TYPES.some((t) => t.suffix === chord.suffix)

  return (
    <section className="panel finder" aria-labelledby="finder-title">
      <h2 id="finder-title">Find a chord</h2>
      <div className="finder-controls">
        <label>
          <span className="sr-only">Root</span>
          <select value={chord.root} onChange={(e) => onChordChange({ ...chord, root: e.target.value })}>
            {ROOTS.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">Chord type</span>
          <select value={chord.suffix} onChange={(e) => onChordChange({ ...chord, suffix: e.target.value })}>
            {!knownSuffix && <option value={chord.suffix}>{chord.suffix}</option>}
            {CHORD_TYPES.map((t) => (
              <option key={t.suffix} value={t.suffix}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <label className="finder-bass">
          <span>over</span>
          <select value={chord.bass} onChange={(e) => onChordChange({ ...chord, bass: e.target.value })} aria-label="Bass note">
            <option value="">root</option>
            {ROOTS.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
      </div>

      <p className="finder-heading">
        <span className="chord-name">{symbol}</span>
        <span className="muted"> · {shapes.length ? `${shapes.length} shapes, easiest first` : 'no playable shapes found'}</span>
      </p>

      <ul className="shape-grid">
        {shapes.map((s) => {
          const key = s.frets.join(',')
          const tab = s.frets.map((f) => (f == null ? 'x' : f)).join(' ')
          return (
            <li key={key} className={`shape-card ${key === selectedKey ? 'is-selected' : ''}`}>
              <button type="button" className="shape-pick" onClick={() => onPick(s.frets)} title="Show on the fretboard">
                <ChordDiagram frets={s.frets} barre={s.barre} title={`${symbol}: ${tab}`} />
                <span className="shape-tab">{tab}</span>
              </button>
              <button
                type="button"
                className="icon-button"
                aria-label={`Play ${symbol} ${tab}`}
                onClick={() => void strum(s.frets, tuning)}
              >
                <PlayIcon size={14} />
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
