import { MAX_FRET, midiToNote, openStringMidi, pitchClassName } from '../../theory'
import type { Frets, Tuning } from '../../theory'
import './Fretboard.css'

const INLAYS = new Set([3, 5, 7, 9, 15])
const DOUBLE_INLAY = 12
const FRET_NUMBERS = Array.from({ length: MAX_FRET }, (_, i) => i + 1)

interface Props {
  frets: Frets
  tuning: Tuning
  onChange: (frets: Frets) => void
}

/**
 * A clickable neck, high string on top like a tab. Each string holds one
 * position: muted, open or a fret. Clicking the chosen spot again mutes it.
 */
export function Fretboard({ frets, tuning, onChange }: Props) {
  const set = (string: number, fret: number | null) =>
    onChange(frets.map((f, i) => (i === string ? (f === fret ? null : fret) : f)))

  // Render the highest string first.
  const rows = tuning.map((_, i) => tuning.length - 1 - i)

  return (
    <div className="fretboard-scroll">
      <div className="fretboard" role="group" aria-label="Fretboard">
        {rows.map((s) => {
          const open = openStringMidi(tuning[s])
          const current = frets[s]
          const stringName = midiToNote(open)
          return (
            <div className="fb-row" key={s} role="group" aria-label={`String ${6 - s}, tuned to ${stringName}`}>
              <div className="fb-label" aria-hidden="true">
                {pitchClassName(open % 12)}
              </div>
              <button
                type="button"
                className={`fb-open ${current === 0 ? 'is-open' : ''} ${current == null ? 'is-muted' : ''}`}
                aria-pressed={current === 0}
                aria-label={current == null ? `${stringName} muted. Play open` : `${stringName} open`}
                onClick={() => set(s, 0)}
              >
                {current == null ? '×' : current === 0 ? pitchClassName(open % 12) : ''}
              </button>
              {FRET_NUMBERS.map((f) => {
                const on = current === f
                const note = pitchClassName((open + f) % 12)
                return (
                  <button
                    type="button"
                    key={f}
                    className={`fb-cell ${on ? 'is-on' : ''}`}
                    aria-pressed={on}
                    aria-label={`Fret ${f}, ${note}`}
                    onClick={() => set(s, f)}
                  >
                    <span className="fb-dot">{on ? note : ''}</span>
                  </button>
                )
              })}
            </div>
          )
        })}

        <div className="fb-row fb-numbers" aria-hidden="true">
          <div className="fb-label" />
          <div className="fb-open-num">0</div>
          {FRET_NUMBERS.map((f) => (
            <div key={f} className="fb-num">
              <span>{f}</span>
              {INLAYS.has(f) && <i className="fb-inlay" />}
              {f === DOUBLE_INLAY && (
                <>
                  <i className="fb-inlay" />
                  <i className="fb-inlay" />
                </>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
