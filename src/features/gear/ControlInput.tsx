import { positionCount, positionName } from '../../gear'
import type { Control, Setting } from '../../gear'
import { ClockKnob } from './ClockKnob'

interface Props {
  control: Control
  value: Setting
  onChange: (value: Setting) => void
}

/** One control of a piece of gear, set to a position: a clock knob, a switch, or an on/off button. */
export function ControlInput({ control, value, onChange }: Props) {
  const label = control.label || 'Unnamed'
  if (control.kind === 'knob') return <ClockKnob label={label} value={value} onChange={onChange} />

  if (control.kind === 'button') {
    const on = value === 1
    return (
      <div className="control-cell">
        <span className="control-label">{label}</span>
        <button type="button" className={`gear-toggle ${on ? 'is-on' : ''}`} aria-pressed={on} aria-label={label} onClick={() => onChange(on ? 0 : 1)}>
          <span className="gear-led" aria-hidden="true" />
          {on ? 'On' : 'Off'}
        </button>
      </div>
    )
  }

  const count = positionCount(control.kind)
  return (
    <div className="control-cell">
      <span className="control-label" id={`ctl-${control.id}`}>
        {label}
      </span>
      <div className="gear-switch" role="radiogroup" aria-labelledby={`ctl-${control.id}`}>
        {Array.from({ length: count }, (_, i) => (
          <button key={i} type="button" role="radio" aria-checked={value === i} className={value === i ? 'is-active' : ''} onClick={() => onChange(i)}>
            {positionName(control, i)}
          </button>
        ))}
      </div>
    </div>
  )
}
