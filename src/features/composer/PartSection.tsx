import { useState } from 'react'
import type { ReactNode } from 'react'
import { LIMITS, minBarsFor } from '../../songs'
import type { Part } from '../../songs'

interface Props {
  part: Part
  index: number
  count: number
  /** The part the transport plays. */
  active: boolean
  playing: boolean
  canAdd: boolean
  /** Minimized: only the header shows, to save space. */
  collapsed: boolean
  onToggleCollapsed: () => void
  onRename: (name: string) => void
  onBars: (bars: number) => void
  onPlay: () => void
  onMove: (dir: -1 | 1) => void
  onDuplicate: () => void
  onRemove: () => void
  /** The grid. */
  children: ReactNode
  /** Line under the grid (strumming for a selected chord, or a summary). */
  footer: ReactNode
}

/** One arrangement part: an editable name, its length, part tools and its grid. */
export function PartSection({ part, index, count, active, playing, canAdd, collapsed, onToggleCollapsed, onRename, onBars, onPlay, onMove, onDuplicate, onRemove, children, footer }: Props) {
  const [confirming, setConfirming] = useState(false)
  const minBars = minBarsFor(part.events)
  const label = part.name.trim() || `Part ${index + 1}`

  return (
    <section className={`part ${active ? 'is-active' : ''} ${collapsed ? 'is-collapsed' : ''}`} aria-label={label}>
      <div className="part-head">
        <button
          type="button"
          className="part-collapse"
          onClick={onToggleCollapsed}
          aria-expanded={!collapsed}
          aria-label={collapsed ? `Expand ${label}` : `Minimize ${label}`}
          title={collapsed ? 'Expand' : 'Minimize'}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>
        <button
          type="button"
          className="part-play"
          onClick={onPlay}
          aria-label={playing ? `Pause ${label}` : `Play ${label}`}
          title={playing ? 'Pause' : 'Play this part'}
        >
          {playing ? '❚❚' : '▶'}
        </button>
        <input
          className="part-name"
          aria-label={`Name of part ${index + 1}`}
          value={part.name}
          maxLength={LIMITS.maxPartName}
          placeholder={`Part ${index + 1}`}
          spellCheck={false}
          onChange={(e) => onRename(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        />

        <div className="toolbar-field part-bars" role="group" aria-label={`Bars in ${label}`}>
          <button
            type="button"
            className="secondary stepper"
            aria-label="Remove a bar"
            disabled={part.bars <= minBars}
            title={part.bars <= minBars ? 'The last bar has chords in it' : 'Remove the last bar'}
            onClick={() => onBars(part.bars - 1)}
          >
            −
          </button>
          <span className="bars-count" aria-live="polite">
            {part.bars}
          </span>
          <button type="button" className="secondary stepper" aria-label="Add a bar" disabled={part.bars >= LIMITS.maxBars} onClick={() => onBars(part.bars + 1)}>
            +
          </button>
          <span className="muted">bars</span>
        </div>

        <div className="part-tools">
          <button type="button" className="icon-button-sm secondary" aria-label={`Move ${label} up`} title="Move up" disabled={index === 0} onClick={() => onMove(-1)}>
            ↑
          </button>
          <button type="button" className="icon-button-sm secondary" aria-label={`Move ${label} down`} title="Move down" disabled={index === count - 1} onClick={() => onMove(1)}>
            ↓
          </button>
          <button type="button" className="icon-button-sm secondary" aria-label={`Duplicate ${label}`} title="Duplicate" disabled={!canAdd} onClick={onDuplicate}>
            ⧉
          </button>
          {confirming ? (
            <button
              type="button"
              className="icon-button-sm danger"
              aria-label={`Confirm deleting ${label} and its ${part.events.length} chords`}
              title={`Delete ${label} and its ${part.events.length} chords`}
              onClick={() => {
                setConfirming(false)
                onRemove()
              }}
              onBlur={() => setConfirming(false)}
              autoFocus
            >
              ✓
            </button>
          ) : (
            <button
              type="button"
              className="icon-button-sm secondary"
              aria-label={`Delete ${label}`}
              title={count <= 1 ? 'A song needs at least one part' : 'Delete part'}
              disabled={count <= 1}
              onClick={() => (part.events.length ? setConfirming(true) : onRemove())}
            >
              ×
            </button>
          )}
        </div>
      </div>

      {collapsed ? null : (
        <>
          {children}
          <div className="part-foot">{footer}</div>
        </>
      )}
    </section>
  )
}
