import type { Barre, Frets } from '../theory'

/**
 * How a diagram names each string's fret. `markers` (default): × and ○ above the nut, the start fret
 * at the side. `below`: every string's fret printed under it instead (fretted in bold Mint Chalk,
 * open 0 in sage, muted × in red), with no markers on top and no side number.
 */
export type FretLabels = 'markers' | 'below'

interface Props {
  frets: Frets
  barre?: Barre | null
  /** Width in px; height follows. */
  width?: number
  title?: string
  labels?: FretLabels
}

const ROWS = 5
const PAD_X = 14
const STEP_Y = 18

const MINT = '#ECF5EF'
const SAGE = '#7C9885'
const MUTE = '#c97c7c'

/** A classic vertical chord box: low string on the left, nut on top. */
export function ChordDiagram({ frets, barre, width = 96, title, labels = 'markers' }: Props) {
  const below = labels !== 'markers'
  const fretted = frets.filter((f): f is number => f != null && f > 0)
  const highest = fretted.length ? Math.max(...fretted) : 0
  // Start at the nut when the shape fits there, otherwise at its lowest fret.
  const start = highest <= ROWS ? 1 : Math.min(...fretted)
  const atNut = start === 1

  // Markers need room above the nut; numbers below need a row under the last fret.
  const TOP = below ? 6 : 22
  const LABEL_ROW = below ? 17 : 0
  const strings = frets.length
  const innerW = 100 - PAD_X * 2
  const stepX = innerW / (strings - 1)
  const x = (s: number) => PAD_X + s * stepX
  const y = (fret: number) => TOP + (fret - start + 0.5) * STEP_Y
  const boxBottom = TOP + ROWS * STEP_Y
  const height = boxBottom + 6 + LABEL_ROW

  const labelFor = (f: number | null) => (f == null ? '×' : String(f))
  const labelColor = (f: number | null) => {
    if (f == null) return MUTE
    if (f === 0) return SAGE
    return MINT
  }
  const labelY = boxBottom + 6 + LABEL_ROW / 2 + 4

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
          stroke={i === 0 && atNut ? MINT : '#6f6470'}
          strokeWidth={i === 0 && atNut ? 4 : 1}
        />
      ))}
      {/* Strings */}
      {frets.map((_, s) => (
        <line key={s} x1={x(s)} x2={x(s)} y1={TOP} y2={boxBottom} stroke={below && frets[s] == null ? '#5a4c59' : '#9b919c'} strokeWidth={1} />
      ))}
      {!below && !atNut && (
        <text x={PAD_X - 4} y={y(start) + 4} textAnchor="end" fontSize="10" fill="#b5bfb8" fontFamily="Raleway">
          {start}
        </text>
      )}
      {/* Muted and open markers above the nut */}
      {!below &&
        frets.map((f, s) =>
          f == null ? (
            <text key={s} x={x(s)} y={TOP - 5} textAnchor="middle" fontSize="15" fill={MUTE} fontFamily="Raleway" fontWeight="700">
              ×
            </text>
          ) : f === 0 ? (
            <circle key={s} cx={x(s)} cy={TOP - 10} r={4.5} fill="none" stroke={SAGE} strokeWidth={1.8} />
          ) : null,
        )}
      {barre && (
        <rect
          x={x(barre.fromString) - 6}
          y={y(barre.fret) - 6}
          width={x(barre.toString) - x(barre.fromString) + 12}
          height={12}
          rx={6}
          fill={SAGE}
        />
      )}
      {frets.map((f, s) =>
        f != null && f > 0 && !(barre && f === barre.fret && s >= barre.fromString && s <= barre.toString) ? (
          <circle key={s} cx={x(s)} cy={y(f)} r={6} fill={SAGE} />
        ) : null,
      )}
      {/* Each string's fret under it: 0 open, × muted */}
      {below &&
        frets.map((f, s) => (
          <g key={s}>
            <text
              x={x(s)}
              y={labelY}
              textAnchor="middle"
              fontSize={11}
              fill={labelColor(f)}
              fontFamily="Raleway"
              fontWeight={f != null && f > 0 ? 700 : 600}
              style={{ fontVariantNumeric: 'tabular-nums lining-nums' }}
            >
              {labelFor(f)}
            </text>
          </g>
        ))}
    </svg>
  )
}
