import { useState } from 'react'
import { Link } from 'react-router-dom'
import { createCombo, formatSetting, GEAR_LIMITS, removeCombo, saveCombo } from '../../gear'
import { useGearStore } from '../../storage/gearStoreContext'
import { useSongStore } from '../../storage/songStoreContext'
import { GearStatus } from './GearPage'

/** The Combos tab: each saved combination of gear and settings, plus "New combo". */
export function ComboList() {
  const { status, library, update } = useGearStore()
  const { songs } = useSongStore()
  const [confirmId, setConfirmId] = useState<string | null>(null)

  if (status !== 'ready') return <GearStatus />

  const { combos, equipment } = library
  const gearById = new Map(equipment.map((e) => [e.id, e]))
  const songById = new Map(songs.map((s) => [s.id, s]))

  const duplicate = (id: string) =>
    update((lib) => {
      const original = lib.combos.find((c) => c.id === id)
      if (!original) return lib
      const copy = {
        ...createCombo(`${original.name} copy`.slice(0, GEAR_LIMITS.maxName)),
        chain: original.chain,
        songIds: original.songIds,
      }
      return saveCombo(lib, copy)
    })

  return (
    <div className="gear-tab">
      {library.combos.length > 0 && (
        <div className="gear-tab-head">
          <p className="muted">{combos.length ? `${combos.length} ${combos.length === 1 ? 'combo' : 'combos'}` : ''}</p>
          <Link to="/gear/combos/new" className="button-link">
            + New combo
          </Link>
        </div>
      )}

      {combos.length === 0 ? (
        <div className="panel gear-empty">
          <h2>No combos yet</h2>
          <p className="muted">
            A combo is a sound you've dialled in: which gear, in what order, with every knob and switch where you had it. Save one so you can set it up the same
            way next time.
          </p>
          {equipment.length ? (
            <Link to="/gear/combos/new" className="button-link">
              Save your first combo
            </Link>
          ) : (
            <p className="muted">
              Start by <Link to="/gear/equipment/new">adding your equipment</Link>.
            </p>
          )}
        </div>
      ) : (
        <ul className="gear-list">
          {combos.map((combo) => {
            const linked = combo.songIds.map((id) => songById.get(id)).filter((s) => s !== undefined)
            return (
              <li key={combo.id} className="panel gear-card">
                <div className="gear-card-link combo-card-body">
                  <Link to={`/gear/combos/${combo.id}`} className="combo-card-name">
                    <h2 className="gear-card-title">{combo.name || 'Untitled combo'}</h2>
                  </Link>
                  {combo.chain.length === 0 ? (
                    <p className="gear-card-meta muted">No gear in this combo yet</p>
                  ) : (
                    <ol className="combo-summary">
                      {combo.chain.map((item) => {
                        const gear = gearById.get(item.equipmentId)
                        if (!gear) return null
                        return (
                          <li key={item.equipmentId}>
                            <span className="combo-summary-gear">{gear.name}</span>
                            {gear.controls.length > 0 && (
                              <span className="combo-summary-settings">
                                {gear.controls.map((c) => (
                                  <span key={c.id}>
                                    {c.label} <b>{formatSetting(c, item.settings[c.id] ?? 0)}</b>
                                  </span>
                                ))}
                              </span>
                            )}
                          </li>
                        )
                      })}
                    </ol>
                  )}
                  {linked.length > 0 && (
                    <p className="gear-card-meta combo-songs">
                      <span className="muted">Used in </span>
                      {linked.map((s, i) => (
                        <span key={s.id}>
                          {i > 0 && ', '}
                          <Link to={`/songs/${s.id}`}>{s.title || 'Untitled song'}</Link>
                        </span>
                      ))}
                    </p>
                  )}
                </div>
                <div className="gear-card-actions">
                  {confirmId === combo.id ? (
                    <>
                      <span>Delete “{combo.name || 'Untitled combo'}”?</span>
                      <button
                        type="button"
                        className="danger"
                        onClick={() => {
                          setConfirmId(null)
                          update((lib) => removeCombo(lib, combo.id))
                        }}
                      >
                        Delete
                      </button>
                      <button type="button" className="secondary" onClick={() => setConfirmId(null)}>
                        Keep
                      </button>
                    </>
                  ) : (
                    <>
                      <Link to={`/gear/combos/${combo.id}`} className="button-link secondary">
                        Edit
                      </Link>
                      <button type="button" className="secondary" onClick={() => duplicate(combo.id)} disabled={combos.length >= GEAR_LIMITS.maxCombos}>
                        Duplicate
                      </button>
                      <button type="button" className="secondary" onClick={() => setConfirmId(combo.id)}>
                        Delete
                      </button>
                    </>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
