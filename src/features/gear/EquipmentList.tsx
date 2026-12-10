import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CONTROL_KIND_LABELS, combosUsing, GEAR_TYPE_LABELS, removeEquipment } from '../../gear'
import { useGearStore } from '../../storage/gearStoreContext'
import { GearStatus } from './GearPage'

/** The Equipment tab: every piece of gear the user has described, newest last, plus "New equipment". */
export function EquipmentList() {
  const { status, library, update } = useGearStore()
  const [confirmId, setConfirmId] = useState<string | null>(null)

  if (status !== 'ready') return <GearStatus />

  const { equipment } = library
  return (
    <div className="gear-tab">
      {library.equipment.length > 0 && (
        <div className="gear-tab-head">
          <p className="muted">{equipment.length ? `${equipment.length} ${equipment.length === 1 ? 'piece' : 'pieces'} of equipment` : ''}</p>
          <Link to="/gear/equipment/new" className="button-link">
            + New equipment
          </Link>
        </div>
      )}

      {equipment.length === 0 ? (
        <div className="panel gear-empty">
          <h2>No equipment yet</h2>
          <p className="muted">
            Add the pedals, amps and guitars you play through, with the knobs and switches they have. Then save the settings you like as combos.
          </p>
          <Link to="/gear/equipment/new" className="button-link">
            Add your first piece of gear
          </Link>
        </div>
      ) : (
        <ul className="gear-list">
          {equipment.map((item) => {
            const used = combosUsing(library, item.id).length
            return (
              <li key={item.id} className="panel gear-card">
                <Link to={`/gear/equipment/${item.id}`} className="gear-card-link">
                  <h2 className="gear-card-title">{item.name || 'Unnamed gear'}</h2>
                  <p className="gear-card-meta muted">
                    {[item.maker, GEAR_TYPE_LABELS[item.type]].filter(Boolean).join(' · ')}
                    {used ? ` · in ${used} ${used === 1 ? 'combo' : 'combos'}` : ''}
                  </p>
                  {item.controls.length > 0 ? (
                    <ul className="control-chips" aria-label="Controls">
                      {item.controls.map((c) => (
                        <li key={c.id}>
                          {c.label || 'Unnamed'} <span className="muted">{CONTROL_KIND_LABELS[c.kind].replace(' (on/off)', '').toLowerCase()}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="gear-card-meta muted">No controls</p>
                  )}
                </Link>
                <div className="gear-card-actions">
                  {confirmId === item.id ? (
                    <>
                      <span>
                        Delete “{item.name || 'Unnamed gear'}”?
                        {used ? ` It will be taken out of ${used} ${used === 1 ? 'combo' : 'combos'}.` : ''}
                      </span>
                      <button
                        type="button"
                        className="danger"
                        onClick={() => {
                          setConfirmId(null)
                          update((lib) => removeEquipment(lib, item.id))
                        }}
                      >
                        Delete
                      </button>
                      <button type="button" className="secondary" onClick={() => setConfirmId(null)}>
                        Keep
                      </button>
                    </>
                  ) : (
                    <button type="button" className="secondary" onClick={() => setConfirmId(item.id)}>
                      Delete
                    </button>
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
