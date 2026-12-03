import { useMemo, useState } from 'react'
import { detectChords, isFrets, isTuning, MUTED, pitchClassesFromFrets, soundedNotes, STANDARD_TUNING } from '../../theory'
import type { Frets } from '../../theory'
import { useLocalStorage } from '../../ui/useLocalStorage'
import { strum } from '../../audio/guitar'
import { Fretboard } from './Fretboard'
import { TuningPicker } from '../../ui/TuningPicker'
import { ChordFinder } from './ChordFinder'
import { DEFAULT_FINDER, isFinderChord, toFinderChord } from './finderChord'
import { AddToSong } from './AddToSong'
import { ANALYZER_KEYS } from './analyzerState'
import { nameForShape } from '../../songs'
import { usePageTitle } from '../../ui/usePageTitle'
import './AnalyzerPage.css'
import { PlayIcon } from '../../ui/icons'

export function AnalyzerPage() {
  usePageTitle('Chord analyzer')
  const [tuning, setTuning] = useLocalStorage(ANALYZER_KEYS.tuning, STANDARD_TUNING, isTuning)
  const [frets, setFrets] = useLocalStorage<Frets>(ANALYZER_KEYS.frets, MUTED, isFrets)
  const [finder, setFinder] = useLocalStorage(ANALYZER_KEYS.finder, DEFAULT_FINDER, isFinderChord)
  const [targetSong, setTargetSong] = useLocalStorage(ANALYZER_KEYS.target, '', (v): v is string => typeof v === 'string')
  const [chosen, setChosen] = useState(0)

  const matches = useMemo(() => detectChords(frets, tuning), [frets, tuning])
  const pcs = useMemo(() => pitchClassesFromFrets(frets, tuning), [frets, tuning])
  const notes = useMemo(() => soundedNotes(frets, tuning), [frets, tuning])
  const match = matches[Math.min(chosen, matches.length - 1)]

  const changeFrets = (next: Frets) => {
    setFrets(next)
    setChosen(0)
  }

  const showShapes = () => {
    const fc = match && toFinderChord(match)
    if (fc) setFinder(fc)
    document.getElementById('finder-title')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div className="analyzer">
      <header className="analyzer-head">
        <h1>Chord analyzer</h1>
        <TuningPicker tuning={tuning} onChange={setTuning} />
      </header>

      <p className="muted analyzer-hint">
        Pick the frets you’re holding. Pick a dot again, or the open column, to mute that string.
      </p>

      <Fretboard frets={frets} tuning={tuning} onChange={changeFrets} />

      <div className="analyzer-grid">
        <section className="panel result" aria-live="polite" aria-labelledby="result-title">
          <h2 id="result-title" className="sr-only">
            Result
          </h2>
          {notes.length === 0 ? (
            <p className="muted result-empty">No strings played yet. Pick some frets above, or choose a shape under "Find a chord".</p>
          ) : (
            <>
              <div className="result-name chord-name">{match ? match.symbol : pcs.length === 1 ? pcs[0] : '?'}</div>
              <p className="result-sub muted">
                {match
                  ? `Root ${match.root} · bass ${match.bass}`
                  : pcs.length === 1
                    ? 'A single note (in one or more octaves).'
                    : 'No chord name fits these notes.'}
              </p>

              {matches.length > 1 && (
                <div className="result-alts">
                  <span className="muted">Also:</span>
                  {matches.map((m, i) => (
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
                </div>
              )}

              <dl className="result-facts">
                {match && (
                  <>
                    <dt>Formula</dt>
                    <dd>{match.formula.join(' – ')}</dd>
                  </>
                )}
                <dt>Notes</dt>
                <dd>{pcs.join(' – ')}</dd>
                <dt>Low → high</dt>
                <dd>{notes.join(' ')}</dd>
              </dl>
            </>
          )}

          <div className="result-actions">
            <button type="button" className="with-icon" onClick={() => void strum(frets, tuning)} disabled={notes.length === 0}>
              <PlayIcon size={14} />
              Strum
            </button>
            <button type="button" className="secondary" onClick={showShapes} disabled={!match}>
              Other shapes
            </button>
            <button type="button" className="secondary" onClick={() => changeFrets(MUTED)} disabled={notes.length === 0}>
              Clear
            </button>
          </div>

          <AddToSong
            name={notes.length === 0 ? null : match ? match.symbol : nameForShape(frets, tuning)}
            frets={frets}
            tuning={tuning}
            targetId={targetSong}
            onTargetChange={setTargetSong}
            onUseTuning={setTuning}
          />
        </section>

        <ChordFinder chord={finder} tuning={tuning} selected={frets} onChordChange={setFinder} onPick={changeFrets} />
      </div>
    </div>
  )
}
