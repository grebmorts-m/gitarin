import { useLayoutEffect, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { Link } from 'react-router-dom'
import { GEAR_LIMITS, GEAR_TYPE_LABELS, newComboItem, reconcileItem } from '../../gear'
import type { ComboItem, Equipment, Setting } from '../../gear'
import { Menu } from '../../ui/Menu'
import { MoreIcon } from '../../ui/icons'
import { ControlInput } from './ControlInput'

interface Props {
  chain: ComboItem[]
  equipment: Equipment[]
  /** Called with the whole new chain. `coalesce` names a continuous edit (one knob turn, one drag) so undo can treat it as one step. */
  onChange: (chain: ComboItem[], coalesce?: string) => void
  /** What a removed item is taken out of, e.g. "combo" or "setup". */
  noun: string
}

/**
 * A signal chain of the user's equipment: each piece on its own plate with its controls set,
 * in signal order, plus a picker to add more. Gear deleted since is left out; the rest follows
 * its equipment's current controls.
 */
export function ChainEditor({ chain, equipment, onChange, noun }: Props) {
  const gearById = new Map(equipment.map((e) => [e.id, e]))
  const items = chain.filter((i) => gearById.has(i.equipmentId)).map((i) => reconcileItem(i, gearById.get(i.equipmentId)!))
  const available = equipment.filter((e) => !items.some((i) => i.equipmentId === e.id))
  const [toAdd, setToAdd] = useState('')
  const addSelect = useRef<HTMLSelectElement>(null)
  const pick = available.some((e) => e.id === toAdd) ? toAdd : (available[0]?.id ?? '')

  // Drag to reorder: the plate follows the pointer and the chain reorders as it passes another plate's middle.
  const listRef = useRef<HTMLOListElement>(null)
  const drag = useRef<{ id: string; grabY: number; pointerY: number; session: string } | null>(null)
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const plates = () => [...(listRef.current?.querySelectorAll<HTMLLIElement>(':scope > .chain-item') ?? [])]

  /** Moves the dragged plate under the pointer (its layout spot may have changed since the last move). */
  const follow = () => {
    const d = drag.current
    const el = plates().find((li) => li.dataset.id === d?.id)
    if (!d || !el) return
    el.style.transform = ''
    const natural = el.getBoundingClientRect().top
    el.style.transform = `translateY(${d.pointerY - d.grabY - natural}px)`
  }

  const onDragMove = (e: PointerEvent) => {
    const d = drag.current
    if (!d) return
    d.pointerY = e.clientY
    follow()
    const others = plates().filter((li) => li.dataset.id !== d.id)
    const dragged = plates().find((li) => li.dataset.id === d.id)
    if (!dragged) return
    const box = dragged.getBoundingClientRect()
    const centre = box.top + box.height / 2
    const target = others.filter((li) => {
      const r = li.getBoundingClientRect()
      return r.top + r.height / 2 < centre
    }).length
    const from = items.findIndex((i) => i.equipmentId === d.id)
    if (target !== from) {
      const next = items.filter((i) => i.equipmentId !== d.id)
      next.splice(target, 0, items[from])
      onChange(next, d.session)
    }
  }

  const endDrag = () => {
    const el = plates().find((li) => li.dataset.id === drag.current?.id)
    if (el) el.style.transform = ''
    drag.current = null
    setDraggingId(null)
  }

  // After the chain re-renders in its new order, keep the dragged plate under the pointer.
  useLayoutEffect(() => {
    if (drag.current) follow()
  })

  const onHandleKey = (e: KeyboardEvent, index: number) => {
    const by = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0
    if (!by || index + by < 0 || index + by >= items.length) return
    e.preventDefault()
    move(index, by)
  }

  const setSetting = (equipmentId: string, controlId: string, value: Setting) =>
    onChange(
      items.map((i) => (i.equipmentId === equipmentId ? { ...i, settings: { ...i.settings, [controlId]: value } } : i)),
      `${equipmentId}-${controlId}`,
    )
  const move = (index: number, by: number) => {
    const next = [...items]
    const [item] = next.splice(index, 1)
    next.splice(index + by, 0, item)
    onChange(next)
  }
  const add = () => {
    const gear = gearById.get(pick)
    if (!gear) return
    onChange([...items, newComboItem(gear)])
    setToAdd('')
    addSelect.current?.focus()
  }

  if (equipment.length === 0)
    return (
      <p className="muted">
        You haven't added any equipment yet. <Link to="/gear/equipment/new">Add equipment</Link> on the Gear page first.
      </p>
    )

  return (
    <>
      {items.length > 0 && (
        <ol className="chain-list" ref={listRef}>
          {items.map((item, i) => {
            const gear = gearById.get(item.equipmentId)!
            return (
              <li key={item.equipmentId} data-id={item.equipmentId} className={`panel chain-item ${draggingId === item.equipmentId ? 'is-dragging' : ''}`}>
                <div className="chain-item-head">
                  {items.length > 1 && (
                    <button
                      type="button"
                      className="chain-grip"
                      aria-label={`Reorder ${gear.name}: drag, or use the up and down arrow keys`}
                      title="Drag to reorder"
                      onKeyDown={(e) => onHandleKey(e, i)}
                      onPointerDown={(e) => {
                        if (e.button !== 0) return
                        const li = e.currentTarget.closest('li')
                        if (!li) return
                        e.preventDefault()
                        e.currentTarget.setPointerCapture(e.pointerId)
                        drag.current = { id: item.equipmentId, grabY: e.clientY - li.getBoundingClientRect().top, pointerY: e.clientY, session: `reorder-${Date.now()}` }
                        setDraggingId(item.equipmentId)
                      }}
                      onPointerMove={onDragMove}
                      onPointerUp={endDrag}
                      onPointerCancel={endDrag}
                    >
                      <svg width="14" height="20" viewBox="0 0 14 20" fill="currentColor" aria-hidden="true">
                        {[3, 10, 17].map((y) => (
                          <g key={y}>
                            <circle cx="4" cy={y} r="1.8" />
                            <circle cx="10" cy={y} r="1.8" />
                          </g>
                        ))}
                      </svg>
                    </button>
                  )}
                  <div className="chain-item-title">
                    <h3 className="chain-item-name">{gear.name}</h3>
                    <p className="gear-card-meta muted">{[gear.maker, GEAR_TYPE_LABELS[gear.type]].filter(Boolean).join(' · ')}</p>
                  </div>
                  <Menu
                    label={`More for ${gear.name}`}
                    className="row-more"
                    items={[
                      { label: 'Move earlier', onSelect: () => move(i, -1), disabled: i === 0, hint: 'Already first in the chain' },
                      { label: 'Move later', onSelect: () => move(i, 1), disabled: i === items.length - 1, hint: 'Already last in the chain' },
                      { label: `Take out of ${noun}`, onSelect: () => onChange(items.filter((x) => x.equipmentId !== gear.id)), danger: true },
                    ]}
                  >
                    <MoreIcon />
                  </Menu>
                </div>
                {gear.controls.length === 0 ? (
                  <p className="muted chain-no-controls">
                    No controls. <Link to={`/gear/equipment/${gear.id}`}>Add some</Link>
                  </p>
                ) : (
                  <div className="control-board">
                    {gear.controls.map((c) => (
                      <ControlInput key={c.id} control={c} value={item.settings[c.id]} onChange={(v) => setSetting(gear.id, c.id, v)} />
                    ))}
                  </div>
                )}
              </li>
            )
          })}
        </ol>
      )}
      {available.length > 0 && items.length < GEAR_LIMITS.maxChain ? (
        <div className="chain-add">
          <label className="form-field">
            <span className="form-label">{items.length ? 'Add more gear' : 'Add gear'}</span>
            <select ref={addSelect} value={pick} onChange={(e) => setToAdd(e.target.value)}>
              {available.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                  {e.maker ? ` (${e.maker})` : ''}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="secondary" onClick={add}>
            Add to chain
          </button>
        </div>
      ) : (
        items.length > 0 && <p className="muted">All your equipment is in this {noun}.</p>
      )}
    </>
  )
}
