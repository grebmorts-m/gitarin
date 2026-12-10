import { useRef } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { clampKnob, formatClock, KNOB_MAX, KNOB_MIN } from '../../gear'

interface Props {
  label: string
  /** Clock hours, 7 (7:00) to 17 (5:00). */
  value: number
  onChange: (value: number) => void
}

const SIZE = 64
const C = SIZE / 2
/** 7:00 sits 210° clockwise from 12 o'clock; the knob turns 300° to 5:00. */
const START = 210
const SWEEP = 300
const angleOf = (hours: number) => START + (hours - KNOB_MIN) * 30

function point(deg: number, r: number): [number, number] {
  const rad = (deg * Math.PI) / 180
  return [C + r * Math.sin(rad), C - r * Math.cos(rad)]
}

function arc(from: number, to: number, r: number): string {
  const [x1, y1] = point(from, r)
  const [x2, y2] = point(to, r)
  return `M${x1.toFixed(2)} ${y1.toFixed(2)} A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`
}

const HOURS = Array.from({ length: KNOB_MAX - KNOB_MIN + 1 }, (_, i) => KNOB_MIN + i)

/**
 * A knob set like a guitarist notes it: by the clock, from 7:00 (off) to 5:00 (full).
 * Drag around it or click where it should point; arrows step half an hour, Page Up/Down an hour.
 */
export function ClockKnob({ label, value, onChange }: Props) {
  const ref = useRef<SVGSVGElement>(null)
  const dragging = useRef(false)

  const fromPointer = (e: PointerEvent) => {
    const box = ref.current?.getBoundingClientRect()
    if (!box) return
    const dx = e.clientX - (box.left + box.width / 2)
    const dy = e.clientY - (box.top + box.height / 2)
    const deg = ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360
    let travel = (deg - START + 360) % 360
    // The gap at the bottom (5:00–7:00) snaps to whichever end is nearer.
    if (travel > SWEEP) travel = travel > SWEEP + (360 - SWEEP) / 2 ? 0 : SWEEP
    const next = clampKnob(KNOB_MIN + travel / 30)
    if (next !== value) onChange(next)
  }

  const onKeyDown = (e: KeyboardEvent) => {
    const steps: Record<string, number> = {
      ArrowUp: 0.5,
      ArrowRight: 0.5,
      ArrowDown: -0.5,
      ArrowLeft: -0.5,
      PageUp: 1,
      PageDown: -1,
    }
    let next: number | null = null
    if (e.key in steps) next = clampKnob(value + steps[e.key])
    else if (e.key === 'Home') next = KNOB_MIN
    else if (e.key === 'End') next = KNOB_MAX
    if (next === null) return
    e.preventDefault()
    if (next !== value) onChange(next)
  }

  const angle = angleOf(value)
  const [px, py] = point(angle, 13)
  const time = formatClock(value)

  return (
    <div className="clock-knob">
      <span className="control-label">{label}</span>
      <svg
        ref={ref}
        width={SIZE}
        height={SIZE}
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={KNOB_MIN}
        aria-valuemax={KNOB_MAX}
        aria-valuenow={value}
        aria-valuetext={time}
        onKeyDown={onKeyDown}
        onPointerDown={(e) => {
          dragging.current = true
          e.currentTarget.setPointerCapture(e.pointerId)
          fromPointer(e)
        }}
        onPointerMove={(e) => dragging.current && fromPointer(e)}
        onPointerUp={() => (dragging.current = false)}
        onPointerCancel={() => (dragging.current = false)}
      >
        {HOURS.map((h) => {
          const [x1, y1] = point(angleOf(h), 29)
          const [x2, y2] = point(angleOf(h), h === 12 ? 25 : 27)
          return <line key={h} x1={x1} y1={y1} x2={x2} y2={y2} className={h <= value ? 'knob-tick is-passed' : 'knob-tick'} />
        })}
        <path d={arc(START, START + SWEEP, 23)} className="knob-track" />
        {value > KNOB_MIN && <path d={arc(START, angle, 23)} className="knob-value" />}
        <circle cx={C} cy={C + 1} r={18} className="knob-shadow" />
        <circle cx={C} cy={C} r={18} className="knob-cap" />
        <line x1={C} y1={C} x2={px} y2={py} className="knob-pointer" />
      </svg>
      <span className="control-value">{time}</span>
    </div>
  )
}
