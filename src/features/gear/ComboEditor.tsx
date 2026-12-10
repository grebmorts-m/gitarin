import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { createCombo, GEAR_LIMITS, removeCombo, saveCombo } from '../../gear'
import type { Combo } from '../../gear'
import { useGearStore } from '../../storage/gearStoreContext'
import { useSongStore } from '../../storage/songStoreContext'
import { usePageTitle } from '../../ui/usePageTitle'
import { ChainEditor } from './ChainEditor'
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
  const [draft, setDraft] = useState<Combo>(initial)
  const [error, setError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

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

        <ChainEditor chain={draft.chain} equipment={library.equipment} noun="combo" onChange={(chain) => setDraft((d) => ({ ...d, chain }))} />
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
