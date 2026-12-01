import type { Barre, Frets } from '../theory'

interface Props {
  frets: Frets
  barre?: Barre | null
  /** Width in px; height follows. */
  width?: number
  title?: string
}

const ROWS = 5
const PAD_X = 14
const TOP = 22
const STEP_Y = 18

/** A classic vertical chord box: low string on the left, nut on top. */
export function ChordDiagram({ frets, barre, width = 96, title }: Props) {
  const fretted = frets.filter((f): f is number => f != null && f > 0)
  const highest = fretted.length ? Math.max(...fretted) : 0
  // Start at the nut when the shape fits there, otherwise at its lowest fret.
  const start = highest <= ROWS ? 1 : Math.min(...fretted)
  const atNut = start === 1

  const strings = frets.length
  const innerW = 100 - PAD_X * 2
  const stepX = innerW / (strings - 1)
  const x = (s: number) => PAD_X + s * stepX
  const y = (fret: number) => TOP + (fret - start + 0.5) * STEP_Y
  const height = TOP + ROWS * STEP_Y + 6

  return (
    <svg
      viewBox={`0 0 100 ${height}`}
      width={width}
      height={(width * height) / 100}
      role="img"
      aria-label={title ?? `Chord shape ${frets.map((f) => (f == null ? 'x' : f)).join(' ')}`}
      className="chord-diagram"
    >
      {/* Frets */}
      {Array.from({ length: ROWS + 1 }, (_, i) => (
        <line
          key={i}
          x1={x(0)}
          x2={x(strings - 1)}
          y1={TOP + i * STEP_Y}
          y2={TOP + i * STEP_Y}
          stroke={i === 0 && atNut ? '#ECF5EF' : '#6f6470'}
          strokeWidth={i === 0 && atNut ? 4 : 1}
        />
      ))}
      {/* Strings */}
      {frets.map((_, s) => (
        <line key={s} x1={x(s)} x2={x(s)} y1={TOP} y2={TOP + ROWS * STEP_Y} stroke="#9b919c" strokeWidth={1} />
      ))}
      {!atNut && (
        <text x={PAD_X - 4} y={y(start) + 4} textAnchor="end" fontSize="10" fill="#b5bfb8" fontFamily="Raleway">
          {start}
        </text>
      )}
      {/* Muted and open markers above the nut */}
      {frets.map((f, s) =>
        f == null ? (
          <text key={s} x={x(s)} y={TOP - 5} textAnchor="middle" fontSize="15" fill="#c97c7c" fontFamily="Raleway" fontWeight="700">
            ×
          </text>
        ) : f === 0 ? (
          <circle key={s} cx={x(s)} cy={TOP - 10} r={4.5} fill="none" stroke="#7C9885" strokeWidth={1.8} />
        ) : null,
      )}
      {barre && (
        <rect
          x={x(barre.fromString) - 6}
          y={y(barre.fret) - 6}
          width={x(barre.toString) - x(barre.fromString) + 12}
          height={12}
          rx={6}
          fill="#7C9885"
        />
      )}
      {frets.map((f, s) =>
        f != null && f > 0 && !(barre && f === barre.fret && s >= barre.fromString && s <= barre.toString) ? (
          <circle key={s} cx={x(s)} cy={y(f)} r={6} fill="#7C9885" />
        ) : null,
      )}
    </svg>
  )
}
