import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { createCombo, GEAR_LIMITS, GEAR_TYPE_LABELS, newComboItem, reconcileItem, removeCombo, saveCombo } from '../../gear'
import type { Combo, Setting } from '../../gear'
import { useGearStore } from '../../storage/gearStoreContext'
import { useSongStore } from '../../storage/songStoreContext'
import { Menu } from '../../ui/Menu'
import { MoreIcon } from '../../ui/icons'
import { usePageTitle } from '../../ui/usePageTitle'
import { ControlInput } from './ControlInput'
import { GearStatus } from './GearPage'
import './GearPage.css'

/** Creates (at /gear/combos/new) or edits a combo. Changes apply on Save. */
export function ComboEditor() {
  const { id } = useParams()
  const { status, library } = useGearStore()
  const existing = id ? library.combos.find((c) => c.id === id) : undefined
  usePageTitle(id ? existing?.name || 'Combo' : 'New combo')

  return (
    <section className="gear gear-editor">
      <Link to="/gear/combos" className="back-link">
        ← Combos
      </Link>
      {status !== 'ready' ? (
        <GearStatus />
      ) : id && !existing ? (
        <div className="panel gear-empty">
          <h1>Combo not found</h1>
          <p className="muted">It may have been deleted.</p>
        </div>
      ) : (
        <ComboForm key={id ?? 'new'} initial={existing ?? createCombo()} isNew={!existing} />
      )}
    </section>
  )
}

function ComboForm({ initial, isNew }: { initial: Combo; isNew: boolean }) {
  const { library, update } = useGearStore()
  const { songs } = useSongStore()
  const navigate = useNavigate()
  const gearById = new Map(library.equipment.map((e) => [e.id, e]))
  // Gear deleted since this combo was saved drops out; the rest follows its equipment's current controls.
  const [draft, setDraft] = useState<Combo>(() => ({
    ...initial,
    chain: initial.chain.filter((i) => gearById.has(i.equipmentId)).map((i) => reconcileItem(i, gearById.get(i.equipmentId)!)),
  }))
  const [error, setError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const available = library.equipment.filter((e) => !draft.chain.some((i) => i.equipmentId === e.id))
  const [toAdd, setToAdd] = useState('')
  const addSelect = useRef<HTMLSelectElement>(null)
  const pick = available.some((e) => e.id === toAdd) ? toAdd : (available[0]?.id ?? '')

  const setChain = (chain: Combo['chain']) => setDraft((d) => ({ ...d, chain }))
  const setSetting = (equipmentId: string, controlId: string, value: Setting) =>
    setDraft((d) => ({
      ...d,
      chain: d.chain.map((i) => (i.equipmentId === equipmentId ? { ...i, settings: { ...i.settings, [controlId]: value } } : i)),
    }))
  const move = (index: number, by: number) => {
    const chain = [...draft.chain]
    const [item] = chain.splice(index, 1)
    chain.splice(index + by, 0, item)
    setChain(chain)
  }
  const add = () => {
    const gear = gearById.get(pick)
    if (!gear) return
    setChain([...draft.chain, newComboItem(gear)])
    setToAdd('')
    addSelect.current?.focus()
  }
  const toggleSong = (songId: string, on: boolean) =>
    setDraft((d) => ({
      ...d,
      songIds: on ? [...d.songIds, songId] : d.songIds.filter((s) => s !== songId),
    }))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!draft.name.trim()) return setError('Give the combo a name.')
    update((lib) =>
      saveCombo(
        lib,
        draft,
        songs.map((s) => s.id),
      ),
    )
    navigate('/gear/combos')
  }

  return (
    <form className="gear-form" onSubmit={submit} noValidate>
      <h1>{isNew ? 'New combo' : draft.name || 'Combo'}</h1>

      <label className="form-field combo-name">
        <span className="form-label">Name</span>
        <input
          type="text"
          value={draft.name}
          maxLength={GEAR_LIMITS.maxName}
          placeholder="e.g. Night Drive lead"
          autoFocus={isNew}
          aria-invalid={error !== null && !draft.name.trim()}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
        />
      </label>

      <section className="combo-chain" aria-labelledby="chain-heading">
        <div className="combo-chain-head">
          <h2 id="chain-heading">Signal chain</h2>
          <p className="muted">In the order the signal runs: guitar first, amp last.</p>
        </div>

        {library.equipment.length === 0 ? (
          <p className="muted">
            You haven't added any equipment yet. <Link to="/gear/equipment/new">Add equipment</Link> first, then come back to build a combo.
          </p>
        ) : (
          <>
            {draft.chain.length > 0 && (
              <ol className="chain-list">
                {draft.chain.map((item, i) => {
                  const gear = gearById.get(item.equipmentId)!
                  return (
                    <li key={item.equipmentId} className="panel chain-item">
                      <div className="chain-item-head">
                        <div>
                          <h3 className="chain-item-name">{gear.name}</h3>
                          <p className="gear-card-meta muted">{[gear.maker, GEAR_TYPE_LABELS[gear.type]].filter(Boolean).join(' · ')}</p>
                        </div>
                        <Menu
                          label={`More for ${gear.name}`}
                          className="row-more"
                          items={[
                            {
                              label: 'Move earlier',
                              onSelect: () => move(i, -1),
                              disabled: i === 0,
                              hint: 'Already first in the chain',
                            },
                            {
                              label: 'Move later',
                              onSelect: () => move(i, 1),
                              disabled: i === draft.chain.length - 1,
                              hint: 'Already last in the chain',
                            },
                            {
                              label: 'Take out of combo',
                              onSelect: () => setChain(draft.chain.filter((x) => x.equipmentId !== gear.id)),
                              danger: true,
                            },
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
            {available.length > 0 && draft.chain.length < GEAR_LIMITS.maxChain ? (
              <div className="chain-add">
                <label className="form-field">
                  <span className="form-label">{draft.chain.length ? 'Add more gear' : 'Add gear'}</span>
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
              draft.chain.length > 0 && <p className="muted">All your equipment is in this combo.</p>
            )}
          </>
        )}
      </section>

      <fieldset className="combo-songs-field">
        <legend>Songs</legend>
        {songs.length === 0 ? (
          <p className="muted">No songs yet. Songs you link will show this combo in their editor.</p>
        ) : (
          <>
            <p className="muted field-hint">Linked songs show this combo in their editor.</p>
            <ul className="song-checks">
              {songs.map((s) => (
                <li key={s.id}>
                  <label>
                    <input type="checkbox" checked={draft.songIds.includes(s.id)} onChange={(e) => toggleSong(s.id, e.target.checked)} />
                    {s.title || 'Untitled song'}
                  </label>
                </li>
              ))}
            </ul>
          </>
        )}
      </fieldset>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <div className="form-actions">
        <button type="submit">{isNew ? 'Save combo' : 'Save changes'}</button>
        <button type="button" className="secondary" onClick={() => navigate('/gear/combos')}>
          Cancel
        </button>
        {!isNew &&
          (confirmDelete ? (
            <span className="form-confirm">
              <span>Delete this combo?</span>
              <button
                type="button"
                className="danger"
                onClick={() => {
                  update((lib) => removeCombo(lib, initial.id))
                  navigate('/gear/combos')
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
