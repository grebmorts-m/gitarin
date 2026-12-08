import { useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { tuningLabel } from '../../theory'
import type { Frets, Tuning } from '../../theory'
import { addToPalette } from '../../songs'
import { useSongStore } from '../../storage/songStoreContext'

const NEW_SONG = '__new'

interface Props {
  /** Chord name to store, or null when no strings are played. */
  name: string | null
  frets: Frets
  tuning: Tuning
  targetId: string
  onTargetChange: (id: string) => void
  onUseTuning: (tuning: Tuning) => void
}

const sameTuning = (a: Tuning, b: Tuning) => tuningLabel(a) === tuningLabel(b) && a.every((n, i) => n === b[i])

/** Adds the current shape to a song's chord palette. */
export function AddToSong({ name, frets, tuning, targetId, onTargetChange, onUseTuning }: Props) {
  const id = useId()
  const { status, songs, create, update } = useSongStore()
  const [added, setAdded] = useState<{ songId: string; title: string; name: string; existed: boolean } | null>(null)

  // No choice made yet (or the chosen song is gone): use the most recently edited song.
  // A new song is only made when "+ New song" is picked on purpose.
  const target = targetId === NEW_SONG ? undefined : (songs.find((s) => s.id === targetId) ?? songs[0])
  const value = target ? target.id : NEW_SONG
  const mismatch = target && !sameTuning(target.tuning, tuning)

  const add = () => {
    if (!name) return
    let song = target
    if (!song) {
      song = create({ tuning })
      onTargetChange(song.id)
    }
    const result = addToPalette(song, { name, frets })
    if (result.song !== song) update(song.id, (s) => addToPalette(s, { name, frets }).song)
    setAdded({ songId: song.id, title: song.title, name, existed: result.song === song })
  }

  if (status !== 'ready') return null

  return (
    <div className="add-to-song">
      <label htmlFor={id}>Add to song</label>
      <div className="add-row">
        <select
          id={id}
          value={value}
          onChange={(e) => {
            setAdded(null)
            onTargetChange(e.target.value)
          }}
        >
          {songs.map((s) => (
            <option key={s.id} value={s.id}>
              {s.title || 'Untitled song'}
            </option>
          ))}
          <option value={NEW_SONG}>+ New song</option>
        </select>
        <button type="button" onClick={add} disabled={!name || !!mismatch}>
          {name ? `Add ${name}` : 'Add'}
        </button>
      </div>

      {mismatch && (
        <p className="add-note">
          “{target.title}” is in {tuningLabel(target.tuning)}, the analyzer is in {tuningLabel(tuning)}.{' '}
          <button type="button" className="link-button" onClick={() => onUseTuning(target.tuning)}>
            Use the song’s tuning
          </button>
        </p>
      )}

      {added && !mismatch && (
        <p className="add-note" role="status">
          {added.existed ? `${added.name} is already in` : `Added ${added.name} to`} “{added.title}”.{' '}
          <Link to={`/songs/${added.songId}`} state={{ view: 'parts' }}>
            Open song →
          </Link>
        </p>
      )}
    </div>
  )
}
