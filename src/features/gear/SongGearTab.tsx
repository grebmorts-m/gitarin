import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { createCombo, GEAR_LIMITS, newComboItem, reconcileItem, saveCombo } from '../../gear'
import type { ComboItem } from '../../gear'
import { setSongGear } from '../../songs'
import type { Song } from '../../songs'
import { useGearStore } from '../../storage/gearStoreContext'
import { ChainEditor } from './ChainEditor'
import { GearStatus } from './GearPage'
import './GearPage.css'

interface Props {
  song: Song
  /** The song editor's undoable edit. */
  update: (change: (song: Song) => Song, options?: { coalesce?: string }) => void
  /** The Parts / Lyrics / Gear switch, shown at the top. */
  leading: ReactNode
}

type Start = 'choose' | 'gear' | 'combo'

/**
 * A song's Gear tab: one signal chain, saved with the song and undoable like any edit. An empty
 * chain starts from a piece of gear or from a saved combo (copied in, and the combo linked to the
 * song); a filled one can be saved as a combo.
 */
export function SongGearTab({ song, update, leading }: Props) {
  const { status, library, update: updateGear } = useGearStore()
  const [start, setStart] = useState<Start>('choose')
  const [pickGear, setPickGear] = useState('')
  const [pickCombo, setPickCombo] = useState('')
  const [naming, setNaming] = useState(false)
  const [name, setName] = useState('')
  const [nameError, setNameError] = useState(false)
  const [note, setNote] = useState<ReactNode>(null)

  const gearById = new Map(library.equipment.map((e) => [e.id, e]))
  // Only gear that still exists counts; deleted gear quietly drops out of the chain.
  const chain = (song.gear ?? []).filter((i) => gearById.has(i.equipmentId))
  const combos = library.combos.filter((c) => c.chain.some((i) => gearById.has(i.equipmentId)))
  const gearId = gearById.has(pickGear) ? pickGear : (library.equipment[0]?.id ?? '')
  const comboId = combos.some((c) => c.id === pickCombo) ? pickCombo : (combos[0]?.id ?? '')

  const setChain = (next: ComboItem[], coalesce?: string) => {
    setNote(null)
    if (next.length === 0) setStart('choose')
    update((s) => setSongGear(s, next), coalesce ? { coalesce: `gear-${coalesce}` } : undefined)
  }

  const addFirstGear = (e: FormEvent) => {
    e.preventDefault()
    const gear = gearById.get(gearId)
    if (gear) setChain([newComboItem(gear)])
  }

  const startFromCombo = (e: FormEvent) => {
    e.preventDefault()
    const combo = library.combos.find((c) => c.id === comboId)
    if (!combo) return
    update((s) => setSongGear(s, combo.chain))
    if (!combo.songIds.includes(song.id)) updateGear((lib) => saveCombo(lib, { ...combo, songIds: [...combo.songIds, song.id] }))
    setNote(<>Started from the combo “{combo.name || 'Untitled combo'}”. Changes here stay with this song; the combo itself doesn't change.</>)
  }

  const startNaming = () => {
    setName(song.title.trim() ? `${song.title.trim()} setup`.slice(0, GEAR_LIMITS.maxName) : '')
    setNameError(false)
    setNaming(true)
  }

  const saveAsCombo = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return setNameError(true)
    const combo = { ...createCombo(name), chain: chain.map((i) => reconcileItem(i, gearById.get(i.equipmentId)!)), songIds: [song.id] }
    updateGear((lib) => saveCombo(lib, combo))
    setNaming(false)
    setNote(
      <>
        Saved as the combo “{name.trim()}”. <Link to={`/gear/combos/${combo.id}`}>Open it on the Gear page</Link>
      </>,
    )
  }

  const back = (
    <button type="button" className="secondary" onClick={() => setStart('choose')}>
      Back
    </button>
  )

  return (
    <div className="song-gear">
      <div className="view-row">{leading}</div>
      {status !== 'ready' ? (
        <GearStatus />
      ) : chain.length === 0 ? (
        <section className="song-gear-section" aria-labelledby="gear-heading">
          <div className="combo-chain-head">
            <h2 id="gear-heading">Gear for this song</h2>
            <p className="muted">The pedals, amp and settings you play it with. Saved with the song.</p>
          </div>

          {library.equipment.length === 0 ? (
            <div className="panel gear-empty">
              <p className="muted">
                You haven't added any equipment yet. <Link to="/gear/equipment/new">Add your gear on the Gear page</Link>, then come back to set it up for
                this song.
              </p>
            </div>
          ) : start === 'choose' ? (
            <div className="gear-start">
              <button type="button" className="gear-start-option" onClick={() => setStart('gear')}>
                <span className="gear-start-title">Add gear</span>
                <span className="gear-start-text">Build the chain piece by piece from your equipment.</span>
              </button>
              <button type="button" className="gear-start-option" onClick={() => setStart('combo')} disabled={combos.length === 0}>
                <span className="gear-start-title">Add combo</span>
                <span className="gear-start-text">
                  {combos.length ? 'Start from a saved combo: its gear and settings are copied in.' : 'No saved combos yet. Save one from a chain to reuse it.'}
                </span>
              </button>
            </div>
          ) : start === 'gear' ? (
            <form className="chain-add" onSubmit={addFirstGear}>
              <label className="form-field">
                <span className="form-label">Gear</span>
                <select value={gearId} autoFocus onChange={(e) => setPickGear(e.target.value)}>
                  {library.equipment.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                      {g.maker ? ` (${g.maker})` : ''}
                    </option>
                  ))}
                </select>
              </label>
              <button type="submit">Add to chain</button>
              {back}
            </form>
          ) : (
            <form className="chain-add" onSubmit={startFromCombo}>
              <label className="form-field">
                <span className="form-label">Combo</span>
                <select value={comboId} autoFocus onChange={(e) => setPickCombo(e.target.value)}>
                  {combos.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name || 'Untitled combo'}
                    </option>
                  ))}
                </select>
              </label>
              <button type="submit">Use combo</button>
              {back}
            </form>
          )}
        </section>
      ) : (
        <section className="song-gear-section" aria-labelledby="gear-heading">
          <div className="combo-chain-head">
            <h2 id="gear-heading">Gear for this song</h2>
            <p className="muted">In signal order, guitar first and amp last. Drag a piece by its handle to move it.</p>
          </div>
          {note && (
            <p className="setup-note" role="status">
              {note}
            </p>
          )}
          <ChainEditor chain={chain} equipment={library.equipment} noun="chain" onChange={setChain} />

          {naming ? (
            <form className="setup-save" onSubmit={saveAsCombo} noValidate>
              <label className="form-field">
                <span className="form-label">Combo name</span>
                <input
                  type="text"
                  value={name}
                  maxLength={GEAR_LIMITS.maxName}
                  placeholder="e.g. Night Drive lead"
                  autoFocus
                  aria-invalid={nameError && !name.trim()}
                  aria-describedby={nameError ? 'combo-name-error' : undefined}
                  onChange={(e) => setName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Escape' && setNaming(false)}
                />
              </label>
              <button type="submit">Save combo</button>
              <button type="button" className="secondary" onClick={() => setNaming(false)}>
                Cancel
              </button>
              {nameError && !name.trim() && (
                <p className="error setup-save-error" id="combo-name-error" role="alert">
                  Give the combo a name.
                </p>
              )}
            </form>
          ) : (
            <div className="setup-actions">
              <button type="button" className="secondary" onClick={startNaming} disabled={library.combos.length >= GEAR_LIMITS.maxCombos}>
                Save as combo
              </button>
              <button type="button" className="secondary" onClick={() => setChain([])}>
                Clear chain
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
