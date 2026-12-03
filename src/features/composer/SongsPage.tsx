import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { tuningLabel } from '../../theory'
import { useSongStore } from '../../storage/songStoreContext'
import { useAuth } from '../../auth/authContext'
import { usePageTitle } from '../../ui/usePageTitle'
import './SongsPage.css'

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

export function SongsPage() {
  usePageTitle('Songs')
  const { status, songs, saveError, create, duplicate, remove } = useSongStore()
  const { configured, user } = useAuth()
  const navigate = useNavigate()
  const [confirmId, setConfirmId] = useState<string | null>(null)

  const newSong = () => navigate(`/songs/${create().id}`)

  return (
    <section className="songs">
      <header className="songs-head">
        <h1>Songs</h1>
        <button type="button" onClick={newSong}>
          + New song
        </button>
      </header>
      <p className="muted songs-note">
        {user ? (
          <>Saved to your account ({user.username}).</>
        ) : configured ? (
          <>
            Saved in this browser. <Link to="/login">Log in</Link> to keep them in your account and use them on other devices.
          </>
        ) : (
          <>Saved in this browser.</>
        )}
      </p>
      {saveError && (
        <p className="error" role="alert">
          {saveError}
        </p>
      )}

      {status === 'loading' && <p className="muted">Loading songs…</p>}
      {status === 'error' && <p className="error">Couldn't load your songs. Try reloading the page.</p>}

      {status === 'ready' && songs.length === 0 && (
        <div className="panel songs-empty">
          <h2>No songs yet</h2>
          <p className="muted">
            Start a song, then add chords from the <Link to="/analyzer">chord analyzer</Link> and arrange them on the grid.
          </p>
          <button type="button" onClick={newSong}>
            Start your first song
          </button>
        </div>
      )}

      {songs.length > 0 && (
        <ul className="song-list">
          {songs.map((song) => (
            <li key={song.id} className="panel song-card">
              <Link to={`/songs/${song.id}`} className="song-link">
                <h2 className="song-title">{song.title || 'Untitled song'}</h2>
                <p className="song-meta muted">
                  {song.palette.length ? song.palette.map((c) => c.name).join(' · ') : 'No chords yet'}
                </p>
                <p className="song-meta muted">
                  {tuningLabel(song.tuning)} · {song.bpm} BPM · {song.parts.length} {song.parts.length === 1 ? 'part' : 'parts'} · edited{' '}
                  {dateFormat.format(new Date(song.updatedAt))}
                </p>
              </Link>
              <div className="song-actions">
                {confirmId === song.id ? (
                  <>
                    <span>Delete “{song.title || 'Untitled song'}”? This can’t be undone.</span>
                    <button
                      type="button"
                      className="danger"
                      onClick={() => {
                        setConfirmId(null)
                        void remove(song.id)
                      }}
                    >
                      Delete song
                    </button>
                    <button type="button" className="secondary" onClick={() => setConfirmId(null)}>
                      Keep
                    </button>
                  </>
                ) : (
                  <>
                    <button type="button" className="secondary" onClick={() => duplicate(song.id)}>
                      Duplicate
                    </button>
                    <button type="button" className="secondary" onClick={() => setConfirmId(song.id)}>
                      Delete
                    </button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
