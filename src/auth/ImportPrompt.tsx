import { useEffect, useState } from 'react'
import { useAuth } from './authContext'
import { useSongStore } from '../storage/songStoreContext'
import { localRepo } from '../storage/localRepoInstance'
import { importSongs } from '../storage/importSongs'
import { SupabaseRepo } from '../storage/SupabaseRepo'
import { importGear } from '../storage/importGear'
import { localGearRepo } from '../storage/LocalGearRepo'
import { SupabaseGearRepo } from '../storage/SupabaseGearRepo'
import { useGearStore } from '../storage/gearStoreContext'
import { supabase } from '../storage/supabaseClient'
import type { Song } from '../songs'

const dismissedKey = (userId: string) => `gitarin.importDismissed.${userId}`

function readDismissed(userId: string): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(dismissedKey(userId)) ?? '[]')
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/**
 * After logging in, offers to move songs and gear made as a guest in this browser into
 * the account. "Not now" hides the offer until new guest songs or gear appear.
 */
export function ImportPrompt() {
  const { user } = useAuth()
  const { refresh } = useSongStore()
  const { refresh: refreshGear } = useGearStore()
  const [pending, setPending] = useState<Song[]>([])
  // Guest gear not yet dismissed: ids of equipment and combos, and how many of each.
  const [gear, setGear] = useState<{ ids: string[]; equipment: number; combos: number }>({ ids: [], equipment: 0, combos: 0 })
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ kind: 'done' | 'error'; text: string } | null>(null)
  const userId = user?.id

  useEffect(() => {
    if (!userId) return
    let active = true
    Promise.all([localRepo.list(), localGearRepo.load()]).then(([songs, lib]) => {
      if (!active) return
      const dismissed = readDismissed(userId)
      setPending(songs.filter((s) => !dismissed.includes(s.id)))
      const ids = [...lib.equipment.map((e) => e.id), ...lib.combos.map((c) => c.id)]
      setGear(ids.some((id) => !dismissed.includes(id)) ? { ids, equipment: lib.equipment.length, combos: lib.combos.length } : { ids: [], equipment: 0, combos: 0 })
    })
    return () => {
      active = false
    }
  }, [userId])

  if (!userId || !supabase) return null
  if (message) {
    return (
      <div className={`import-banner ${message.kind === 'error' ? 'is-error' : ''}`} role="status">
        <p>{message.text}</p>
        <button type="button" className="secondary" onClick={() => setMessage(null)}>
          OK
        </button>
      </div>
    )
  }
  const hasGear = gear.ids.length > 0
  if (pending.length === 0 && !hasGear) return null

  const count = pending.length
  const songsWord = count === 1 ? 'song' : 'songs'
  const gearWords = [gear.equipment ? plural(gear.equipment, 'piece of equipment', 'pieces of equipment') : '', gear.combos ? plural(gear.combos, 'combo', 'combos') : '']
    .filter(Boolean)
    .join(' and ')

  const doImport = async () => {
    setBusy(true)
    try {
      const idMap = new Map<string, string>()
      // Songs first, so combos can link to the imported copies.
      const moved = count ? await importSongs(localRepo, new SupabaseRepo(supabase!, userId), idMap) : 0
      const movedGear = hasGear ? await importGear(localGearRepo, new SupabaseGearRepo(supabase!, userId), idMap) : 0
      const parts = [moved ? plural(moved, 'song', 'songs') : '', movedGear ? 'your gear' : ''].filter(Boolean).join(' and ')
      setMessage({ kind: 'done', text: `Imported ${parts || 'nothing'} into your account.` })
    } catch (e) {
      setMessage({ kind: 'error', text: `Import stopped part-way: ${e instanceof Error ? e.message : 'unknown error'}. Anything not imported is still in this browser.` })
    } finally {
      setBusy(false)
      setPending([])
      setGear({ ids: [], equipment: 0, combos: 0 })
      refresh()
      refreshGear()
    }
  }

  const dismiss = () => {
    try {
      localStorage.setItem(dismissedKey(userId), JSON.stringify([...readDismissed(userId), ...pending.map((s) => s.id), ...gear.ids]))
    } catch {
      // If storage is unavailable the offer simply returns next time.
    }
    setPending([])
    setGear({ ids: [], equipment: 0, combos: 0 })
  }

  const what = [count ? `${count} ${songsWord}` : '', hasGear ? gearWords : ''].filter(Boolean).join(' and ')
  const label = count && hasGear ? 'Import all' : count ? `Import ${count} ${songsWord}` : 'Import gear'

  return (
    <div className="import-banner" role="region" aria-label="Import songs and gear">
      <p>
        This browser has {what} you made without logging in
        {count > 0 && count <= 3 ? ` (${pending.map((s) => `“${s.title}”`).join(', ')})` : ''}. Move {count + (hasGear ? 2 : 0) === 1 ? 'it' : 'them'} into your account?
      </p>
      <div className="import-actions">
        <button type="button" onClick={() => void doImport()} disabled={busy}>
          {busy ? 'Importing…' : label}
        </button>
        <button type="button" className="secondary" onClick={dismiss} disabled={busy}>
          Not now
        </button>
      </div>
    </div>
  )
}
