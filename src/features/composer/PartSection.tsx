import type { ReactNode } from 'react'
import { LIMITS, minBarsForPart } from '../../songs'
import { Menu } from '../../ui/Menu'
import { useMediaQuery } from '../../ui/useMediaQuery'
import { PauseIcon, PlayIcon } from '../../ui/icons'
import type { Part } from '../../songs'

interface Props {
  part: Part
  index: number
  count: number
  /** The part the transport plays. */
  active: boolean
  /** False when the part has nothing to play (no chords, metronome off). */
  canPlay: boolean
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
  /** The part's melody (tab lane): shown or not, how many notes, and the menu actions for it. */
  melody?: { shown: boolean; notes: number; onAdd: () => void; onRemove: () => void }
  /** The grid. */
  children: ReactNode
  /** Line under the grid (strumming for a selected chord, or a summary). */
  footer: ReactNode
}

/** One arrangement part: an editable name, its length, part tools and its grid. */
export function PartSection({ part, index, count, active, canPlay, playing, canAdd, collapsed, onToggleCollapsed, onRename, onBars, onPlay, onMove, onDuplicate, onRemove, melody, children, footer }: Props) {
  const minBars = minBarsForPart(part)
  // Matches the CSS breakpoint that hides the bar stepper.
  const compact = useMediaQuery('(max-width: 640px)')
  const label = part.name.trim() || `Part ${index + 1}`

  return (
    <section className={`part ${active ? 'is-active' : ''} ${collapsed ? 'is-collapsed' : ''}`} aria-label={label}>
      <div className="part-head">
        <button
          type="button"
          className="part-collapse"
          onClick={onToggleCollapsed}
          aria-expanded={!collapsed}
          aria-label={collapsed ? `Expand ${label}` : `Collapse ${label}`}
          title={collapsed ? 'Expand' : 'Collapse'}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>
        <button
          type="button"
          className={`part-play ${playing ? 'is-playing' : ''}`}
          onClick={onPlay}
          disabled={!canPlay && !playing}
          aria-label={playing ? `Pause ${label}` : `Play ${label}`}
          title={playing ? 'Pause' : canPlay ? 'Play this part' : 'Add a chord, or turn on the metronome, to play'}
        >
          {playing ? <PauseIcon size={16} /> : <PlayIcon size={16} />}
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
        {/* With several takes, say which one the transport's Play (and Space) will play. */}
        {active && count > 1 && (
          <span className="part-current unit" title="Play in the bar at the bottom, and Space, play this part">
            Current
          </span>
        )}

        <div className="toolbar-field part-bars" role="group" aria-label={`Bars in ${label}`}>
          <button
            type="button"
            className="secondary stepper"
            aria-label="Remove a bar"
            disabled={part.bars <= minBars}
            title={part.bars <= minBars ? 'The last bar has chords or notes in it' : 'Remove the last bar'}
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
          <span className="muted unit">bars</span>
        </div>

        <Menu
          label={`More for ${label}`}
          className="part-more"
          items={[
            { label: 'Move up', onSelect: () => onMove(-1), disabled: index === 0, hint: 'Already the first part' },
            { label: 'Move down', onSelect: () => onMove(1), disabled: index === count - 1, hint: 'Already the last part' },
            // The bar stepper hides on phones; these keep the bar count reachable there.
            ...(compact
              ? [
                  { label: `Add a bar (${part.bars} now)`, onSelect: () => onBars(part.bars + 1), disabled: part.bars >= LIMITS.maxBars, hint: `Parts can have up to ${LIMITS.maxBars} bars` },
                  { label: 'Remove the last bar', onSelect: () => onBars(part.bars - 1), disabled: part.bars <= minBars, hint: 'The last bar has chords or notes in it' },
                ]
              : []),
            ...(melody
              ? [
                  melody.shown
                    ? { label: melody.notes ? `Remove melody (${melody.notes} note${melody.notes === 1 ? '' : 's'})` : 'Hide melody', onSelect: melody.onRemove, danger: melody.notes > 0 }
                    : { label: 'Add melody', onSelect: melody.onAdd },
                ]
              : []),
            { label: 'Duplicate', onSelect: onDuplicate, disabled: !canAdd, hint: `A song can have up to ${LIMITS.maxParts} parts` },
            {
              label: part.events.length ? `Delete part and its ${part.events.length} chord${part.events.length === 1 ? '' : 's'}` : 'Delete part',
              onSelect: onRemove,
              disabled: count <= 1,
              hint: 'A song needs at least one part',
              danger: true,
            },
          ]}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <circle cx="5" cy="12" r="2" />
            <circle cx="12" cy="12" r="2" />
            <circle cx="19" cy="12" r="2" />
          </svg>
        </Menu>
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
