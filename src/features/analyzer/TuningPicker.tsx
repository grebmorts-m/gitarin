import { useId, useState } from 'react'
import { findPreset, midiToNote, openStringMidi, STANDARD_TUNING, TUNING_PRESETS } from '../../theory'
import type { Tuning } from '../../theory'
import './TuningPicker.css'

// E1 … A4 covers everything from baritone drop tunings to high open tunings.
const NOTE_OPTIONS = Array.from({ length: 69 - 28 + 1 }, (_, i) => midiToNote(28 + i))
const STRING_LABELS = ['6th', '5th', '4th', '3rd', '2nd', '1st']

interface Props {
  tuning: Tuning
  onChange: (tuning: Tuning) => void
}

export function TuningPicker({ tuning, onChange }: Props) {
  const id = useId()
  const preset = findPreset(tuning)
  const [customOpen, setCustomOpen] = useState(false)
  const showCustom = customOpen || !preset

  return (
    <div className="tuning-picker">
      <label htmlFor={id}>Tuning</label>
      <select
        id={id}
        value={showCustom ? 'custom' : preset!.id}
        onChange={(e) => {
          const next = TUNING_PRESETS.find((p) => p.id === e.target.value)
          // "Custom" keeps the current notes and reveals the per-string pickers.
          setCustomOpen(!next)
          if (next) onChange(next.notes)
        }}
      >
        {TUNING_PRESETS.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
        <option value="custom">Custom…</option>
      </select>

      {showCustom && (
        <div className="tuning-strings" role="group" aria-label="Custom tuning, low to high">
          {tuning.map((note, i) => (
            <select
              key={i}
              aria-label={`${STRING_LABELS[i]} string`}
              value={midiToNote(openStringMidi(note))}
              onChange={(e) => onChange(tuning.map((n, j) => (j === i ? e.target.value : n)))}
            >
              {NOTE_OPTIONS.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          ))}
          <button type="button" className="link-button" onClick={() => {
              setCustomOpen(false)
              onChange(STANDARD_TUNING)
            }}>
            Reset
          </button>
        </div>
      )}
    </div>
  )
}
