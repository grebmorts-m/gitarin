import { formatSetting, reconcileItem } from '../../gear'
import type { ComboItem, Equipment } from '../../gear'

/** A chain's settings at a glance: one line per piece of gear, in signal order ("Gain 2:30 · Wave Tri"). */
export function ComboSummary({ chain, equipment }: { chain: ComboItem[]; equipment: Equipment[] }) {
  const gearById = new Map(equipment.map((e) => [e.id, e]))
  return (
    <ol className="combo-summary">
      {chain.map((raw) => {
        const gear = gearById.get(raw.equipmentId)
        if (!gear) return null
        const item = reconcileItem(raw, gear)
        return (
          <li key={item.equipmentId}>
            <span className="combo-summary-gear">{gear.name}</span>
            {gear.controls.length > 0 && (
              <span className="combo-summary-settings">
                {gear.controls.map((c) => (
                  <span key={c.id}>
                    {c.label} <b>{formatSetting(c, item.settings[c.id])}</b>
                  </span>
                ))}
              </span>
            )}
          </li>
        )
      })}
    </ol>
  )
}
