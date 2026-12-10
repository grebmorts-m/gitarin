import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  CONTROL_KIND_LABELS,
  CONTROL_KINDS,
  combosUsing,
  createEquipment,
  GEAR_LIMITS,
  GEAR_TYPE_LABELS,
  GEAR_TYPES,
  newControl,
  positionCount,
  removeEquipment,
  saveEquipment,
} from '../../gear'
import type { Control, ControlKind, Equipment, GearType } from '../../gear'
import { useGearStore } from '../../storage/gearStoreContext'
import { Menu } from '../../ui/Menu'
import { MoreIcon } from '../../ui/icons'
import { usePageTitle } from '../../ui/usePageTitle'
import { GearStatus } from './GearPage'
import './GearPage.css'

/** Creates (at /gear/equipment/new) or edits a piece of equipment. Changes apply on Save. */
export function EquipmentEditor() {
  const { id } = useParams()
  const { status, library } = useGearStore()
  const existing = id ? library.equipment.find((e) => e.id === id) : undefined
  usePageTitle(id ? (existing?.name ?? 'Equipment') : 'New equipment')

  return (
    <section className="gear gear-editor">
      <Link to="/gear/equipment" className="back-link">
        ← Equipment
      </Link>
      {status !== 'ready' ? (
        <GearStatus />
      ) : id && !existing ? (
        <div className="panel gear-empty">
          <h1>Equipment not found</h1>
          <p className="muted">It may have been deleted.</p>
        </div>
      ) : (
        <EquipmentForm key={id ?? 'new'} initial={existing ?? createEquipment()} isNew={!existing} />
      )}
    </section>
  )
}

function EquipmentForm({ initial, isNew }: { initial: Equipment; isNew: boolean }) {
  const { library, update } = useGearStore()
  const navigate = useNavigate()
  const [draft, setDraft] = useState(initial)
  const [error, setError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  // A newly added control gets the caret in its label as soon as its input exists.
  const focusNext = useRef<string | null>(null)
  const used = isNew ? 0 : combosUsing(library, initial.id).length

  const set = (patch: Partial<Equipment>) => setDraft((d) => ({ ...d, ...patch }))
  const setControl = (cid: string, patch: Partial<Control>) =>
    setDraft((d) => ({
      ...d,
      controls: d.controls.map((c) => (c.id === cid ? { ...c, ...patch } : c)),
    }))
  const moveControl = (index: number, by: number) =>
    setDraft((d) => {
      const controls = [...d.controls]
      const [c] = controls.splice(index, 1)
      controls.splice(index + by, 0, c)
      return { ...d, controls }
    })
  const addControl = () => {
    const c = newControl()
    setDraft((d) => ({ ...d, controls: [...d.controls, c] }))
    focusNext.current = c.id
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!draft.name.trim()) return setError('Give it a name.')
    if (draft.controls.some((c) => !c.label.trim())) return setError('Give every control a label, or remove the ones you don’t need.')
    update((lib) => saveEquipment(lib, draft))
    navigate('/gear/equipment')
  }

  return (
    <form className="gear-form" onSubmit={submit} noValidate>
      <h1>{isNew ? 'New equipment' : draft.name || 'Equipment'}</h1>

      <div className="form-grid">
        <label className="form-field">
          <span className="form-label">Type</span>
          <select value={draft.type} onChange={(e) => set({ type: e.target.value as GearType })}>
            {GEAR_TYPES.map((t) => (
              <option key={t} value={t}>
                {GEAR_TYPE_LABELS[t]}
              </option>
            ))}
          </select>
        </label>
        <label className="form-field">
          <span className="form-label">Name</span>
          <input
            type="text"
            value={draft.name}
            maxLength={GEAR_LIMITS.maxName}
            placeholder="e.g. Blue overdrive"
            autoFocus={isNew}
            aria-invalid={error !== null && !draft.name.trim()}
            onChange={(e) => set({ name: e.target.value })}
          />
        </label>
        <label className="form-field">
          <span className="form-label">Manufacturer</span>
          <input type="text" value={draft.maker} maxLength={GEAR_LIMITS.maxName} placeholder="Optional" onChange={(e) => set({ maker: e.target.value })} />
        </label>
      </div>

      <fieldset className="controls-fieldset">
        <legend>Controls</legend>
        {draft.controls.length === 0 && <p className="muted controls-empty">No controls yet. Add each knob, switch and button the gear has.</p>}
        <ol className="control-rows">
          {draft.controls.map((c, i) => {
            const names = positionCount(c.kind)
            return (
              <li key={c.id} className="control-row">
                <label className="form-field">
                  <span className="form-label">Label</span>
                  <input
                    ref={(el) => {
                      if (el && focusNext.current === c.id) {
                        focusNext.current = null
                        el.focus()
                      }
                    }}
                    type="text"
                    value={c.label}
                    maxLength={GEAR_LIMITS.maxLabel}
                    placeholder="e.g. Gain"
                    aria-invalid={error !== null && !c.label.trim()}
                    onChange={(e) => setControl(c.id, { label: e.target.value })}
                  />
                </label>
                <label className="form-field">
                  <span className="form-label">Type</span>
                  <select value={c.kind} onChange={(e) => setControl(c.id, { kind: e.target.value as ControlKind })}>
                    {CONTROL_KINDS.map((k) => (
                      <option key={k} value={k}>
                        {CONTROL_KIND_LABELS[k]}
                      </option>
                    ))}
                  </select>
                </label>
                {names > 0 && (
                  <div className="form-field position-names">
                    <span className="form-label">Position names</span>
                    <div className="position-inputs">
                      {Array.from({ length: names }, (_, p) => (
                        <input
                          key={p}
                          type="text"
                          value={c.positions?.[p] ?? ''}
                          maxLength={GEAR_LIMITS.maxLabel}
                          placeholder={['I', 'II', 'III'][p]}
                          aria-label={`${c.label || 'Control'} position ${p + 1} name`}
                          onChange={(e) => {
                            const positions = Array.from({ length: names }, (_, k) => c.positions?.[k] ?? '')
                            positions[p] = e.target.value
                            setControl(c.id, { positions })
                          }}
                        />
                      ))}
                    </div>
                  </div>
                )}
                <Menu
                  label={`More for ${c.label || `control ${i + 1}`}`}
                  className="row-more"
                  items={[
                    {
                      label: 'Move up',
                      onSelect: () => moveControl(i, -1),
                      disabled: i === 0,
                      hint: 'Already first',
                    },
                    {
                      label: 'Move down',
                      onSelect: () => moveControl(i, 1),
                      disabled: i === draft.controls.length - 1,
                      hint: 'Already last',
                    },
                    {
                      label: 'Remove control',
                      onSelect: () =>
                        set({
                          controls: draft.controls.filter((x) => x.id !== c.id),
                        }),
                      danger: true,
                    },
                  ]}
                >
                  <MoreIcon />
                </Menu>
              </li>
            )
          })}
        </ol>
        <button type="button" className="secondary" onClick={addControl} disabled={draft.controls.length >= GEAR_LIMITS.maxControls}>
          + Add control
        </button>
        {!isNew && used > 0 && (
          <p className="muted field-hint">
            Used in {used} {used === 1 ? 'combo' : 'combos'}. Removed controls disappear from {used === 1 ? 'it' : 'them'}; new ones start at 12:00, off or the
            first position.
          </p>
        )}
      </fieldset>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <div className="form-actions">
        <button type="submit">{isNew ? 'Add equipment' : 'Save changes'}</button>
        <button type="button" className="secondary" onClick={() => navigate('/gear/equipment')}>
          Cancel
        </button>
        {!isNew &&
          (confirmDelete ? (
            <span className="form-confirm">
              <span>
                Delete it?
                {used ? ` It will be taken out of ${used} ${used === 1 ? 'combo' : 'combos'}.` : ''}
              </span>
              <button
                type="button"
                className="danger"
                onClick={() => {
                  update((lib) => removeEquipment(lib, initial.id))
                  navigate('/gear/equipment')
                }}
              >
                Delete
              </button>
              <button type="button" className="secondary" onClick={() => setConfirmDelete(false)}>
                Keep
              </button>
            </span>
          ) : (
            <button type="button" className="secondary form-delete" onClick={() => setConfirmDelete(true)}>
              Delete
            </button>
          ))}
      </div>
    </form>
  )
}
