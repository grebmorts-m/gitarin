import { useEffect, useState } from 'react'
import { useAuth } from './authContext'
import { useSongStore } from '../storage/songStoreContext'
import { localRepo } from '../storage/localRepoInstance'
import { importSongs } from '../storage/importSongs'
import { SupabaseRepo } from '../storage/SupabaseRepo'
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

/**
 * After logging in, offers to move songs made as a guest in this browser into
 * the account. "Not now" hides the offer until new guest songs appear.
 */
export function ImportPrompt() {
  const { user } = useAuth()
  const { refresh } = useSongStore()
  const [pending, setPending] = useState<Song[]>([])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ kind: 'done' | 'error'; text: string } | null>(null)
  const userId = user?.id

  useEffect(() => {
    if (!userId) return
    let active = true
    localRepo.list().then((songs) => {
      const dismissed = readDismissed(userId)
      if (active) setPending(songs.filter((s) => !dismissed.includes(s.id)))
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
  if (pending.length === 0) return null

  const count = pending.length
  const songsWord = count === 1 ? 'song' : 'songs'

  const doImport = async () => {
    setBusy(true)
    try {
      const moved = await importSongs(localRepo, new SupabaseRepo(supabase!, userId))
      setMessage({ kind: 'done', text: `Imported ${moved} ${moved === 1 ? 'song' : 'songs'} into your account.` })
    } catch (e) {
      setMessage({ kind: 'error', text: `Import stopped part-way: ${e instanceof Error ? e.message : 'unknown error'}. Songs not imported are still in this browser.` })
    } finally {
      setBusy(false)
      setPending([])
      refresh()
    }
  }

  const dismiss = () => {
    try {
      localStorage.setItem(dismissedKey(userId), JSON.stringify([...readDismissed(userId), ...pending.map((s) => s.id)]))
    } catch {
      // If storage is unavailable the offer simply returns next time.
    }
    setPending([])
  }

  return (
    <div className="import-banner" role="region" aria-label="Import songs">
      <p>
        This browser has {count} {songsWord} you made without logging in
        {count <= 3 ? ` (${pending.map((s) => `“${s.title}”`).join(', ')})` : ''}. Move {count === 1 ? 'it' : 'them'} into your account?
      </p>
      <div className="import-actions">
        <button type="button" onClick={() => void doImport()} disabled={busy}>
          {busy ? 'Importing…' : `Import ${count} ${songsWord}`}
        </button>
        <button type="button" className="secondary" onClick={dismiss} disabled={busy}>
          Not now
        </button>
      </div>
    </div>
  )
}
