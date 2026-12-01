import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  addPart,
  addToPalette,
  chordUses,
  defaultLength,
  describePosition,
  duplicatePart,
  editPaletteChord,
  LIMITS,
  movePart,
  newId,
  placeEvent,
  playablePart,
  removeFromPalette,
  removePart,
  renamePart,
  retune,
  setBpm,
  setPartBars,
  setPartEvents,
  setStrum,
  strumOptions,
  totalSteps,
} from '../../songs'
import type { ChordEvent, Part, Song, StrumRate } from '../../songs'
import type { Frets } from '../../theory'
import { useSongStore } from '../../storage/songStoreContext'
import { useAuth } from '../../auth/authContext'
import { TuningPicker } from '../../ui/TuningPicker'
import { Palette } from './Palette'
import { SongGrid } from './SongGrid'
import { PartSection } from './PartSection'
import type { Ghost, GridApi } from './SongGrid'
import { chordColor } from './chordColors'
import { TransportBar } from './TransportBar'
import { TitleField } from './TitleField'
import { ChordPickerDialog } from './ChordPickerDialog'
import { player } from '../../audio/player'
import type { PlayOptions } from '../../audio/player'
import { useLocalStorage } from '../../ui/useLocalStorage'
import { usePageTitle } from '../../ui/usePageTitle'
import './SongEditorPage.css'

const isBool = (v: unknown): v is boolean => typeof v === 'boolean'

/** Space toggles playback unless the user is typing or pressing a button. */
function isTypingTarget(t: EventTarget | null): boolean {
  if (!(t instanceof HTMLElement)) return false
  return t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(t.tagName)
}

const DRAG_THRESHOLD = 4

export function SongEditorPage() {
  const { id } = useParams()
  const { status, songs, update, saveError } = useSongStore()
  const song = songs.find((s) => s.id === id)
  usePageTitle(status === 'loading' ? null : song ? song.title || 'Untitled song' : 'Song not found')

  if (status === 'loading') return <p className="muted">Loading…</p>
  if (!song) {
    return (
      <section>
        <h1>Song not found</h1>
        <p className="muted">
          It may have been deleted. <Link to="/songs">Back to your songs</Link>
        </p>
      </section>
    )
  }
  return <Editor key={song.id} song={song} update={(change) => update(song.id, change)} saveError={saveError} />
}

interface EditorProps {
  song: Song
  update: (change: (song: Song) => Song) => void
  saveError: string | null
}

type Picker = { mode: 'add'; partId: string; step: number } | { mode: 'edit'; chordId: string }

function Editor({ song, update, saveError }: EditorProps) {
  const { user } = useAuth()
  const [selected, setSelected] = useState<{ partId: string; eventId: string } | null>(null)
  const [armedId, setArmedId] = useState<string | null>(null)
  const [ghost, setGhost] = useState<{ partId: string; ghost: Ghost } | null>(null)
  const [chip, setChip] = useState<{ x: number; y: number; chordId: string } | null>(null)
  // What's typed in the tempo box while editing; null shows the song's tempo.
  const [bpmDraft, setBpmDraft] = useState<string | null>(null)
  const [picker, setPicker] = useState<Picker | null>(null)
  // The part the transport (and Space) plays. Follows what you work on while stopped.
  const [activePartId, setActivePartId] = useState(song.parts[0].id)
  const gridRefs = useRef(new Map<string, GridApi>())
  // Latest song for pointer handlers that outlive a render.
  const songRef = useRef(song)
  useLayoutEffect(() => {
    songRef.current = song
  })

  const chordIndex = new Map(song.palette.map((c, i) => [c.id, i]))
  const activePart = song.parts.find((p) => p.id === activePartId) ?? song.parts[0]
  const partById = (id: string) => songRef.current.parts.find((p) => p.id === id)

  // --- Playback ---
  const playState = useSyncExternalStore(player.subscribe, player.getState)
  const [loop, setLoop] = useLocalStorage('gitarin.player.loop', false, isBool)
  const [metronome, setMetronome] = useLocalStorage('gitarin.player.metronome', false, isBool)
  const playOptions = useMemo<PlayOptions>(() => ({ loop, metronome }), [loop, metronome])
  const playable = useMemo(() => playablePart(song, activePart), [song, activePart])
  const canPlay = activePart.events.length > 0 || metronome

  // Keep the player in step with edits, tempo and toggles, even mid-playback.
  useEffect(() => player.update(playable, playOptions), [playable, playOptions])
  // Leaving the editor stops the music.
  useEffect(() => () => player.stop(), [])

  /** Working in a part makes it the one the transport plays, unless something is already playing. */
  const [helpOpen, setHelpOpen] = useState(false)
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(() => new Set())
  const toggleCollapsed = (partId: string) => {
    const next = new Set(collapsed)
    if (next.delete(partId)) {
      setCollapsed(next)
      return
    }
    next.add(partId)
    setCollapsed(next)
    // A chord hidden in a minimized part shouldn't stay selected (arrow keys would move it unseen).
    if (selected?.partId === partId) setSelected(null)
  }

  const focusPart = (partId: string) => {
    if (player.getState() === 'stopped') setActivePartId(partId)
  }

  const playPart = (partId: string, fromStep?: number) => {
    const part = partById(partId)
    if (!part) return
    setActivePartId(partId)
    void player.play(playablePart(songRef.current, part), playOptions, fromStep)
  }

  const playActive = () => {
    const s = songRef.current
    const part = s.parts.find((p) => p.id === activePartId) ?? s.parts[0]
    if (part.events.length > 0 || playOptions.metronome) void player.play(playablePart(s, part), playOptions)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setArmedId(null)
        setSelected(null)
      } else if (e.key === ' ' && !isTypingTarget(e.target) && !e.repeat) {
        e.preventDefault()
        if (player.getState() === 'playing') player.pause()
        else playActive()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const setEvents = (partId: string, events: ChordEvent[]) => update((x) => setPartEvents(x, partId, events))

  const place = (partId: string, chordId: string, step: number) => {
    const part = partById(partId)
    if (!part) return
    const t = totalSteps(part.bars)
    const length = defaultLength(part.events, step, t)
    if (length == null) return
    const id = newId()
    const events = placeEvent(part.events, { id, chordId, start: step, length }, t)
    if (!events) return
    setEvents(partId, events)
    setSelected({ partId, eventId: id })
    focusPart(partId)
  }

  /** Adds a chord from the picker dialog to the palette (reusing an identical one) and places it. */
  const addAndPlace = (partId: string, chord: { name: string; frets: Frets }, step: number) => {
    const part = partById(partId)
    if (!part) return
    const t = totalSteps(part.bars)
    const { song: withChord, chord: shape } = addToPalette(songRef.current, chord)
    const length = defaultLength(part.events, step, t)
    const id = newId()
    const events = length == null ? null : placeEvent(part.events, { id, chordId: shape.id, start: step, length }, t)
    update((x) => {
      const next = { ...x, palette: withChord.palette }
      return events ? setPartEvents(next, partId, events) : next
    })
    if (events) setSelected({ partId, eventId: id })
    focusPart(partId)
  }

  /** The part grid (and step) under a screen point, if any. */
  const gridTarget = (x: number, y: number): { partId: string; step: number } | null => {
    for (const [partId, api] of gridRefs.current) {
      const step = api.stepAt(x, y)
      if (step != null) return { partId, step }
    }
    return null
  }

  /** Press on a palette chord: a short press arms it, a drag places it where it's dropped. */
  const onChordPointerDown = (e: ReactPointerEvent, chordId: string) => {
    if (e.button !== 0) return
    e.preventDefault()
    const origin = { x: e.clientX, y: e.clientY }
    let dragging = false
    let target: { partId: string; ghost: Ghost } | null = null

    const onMove = (ev: PointerEvent) => {
      if (!dragging && Math.hypot(ev.clientX - origin.x, ev.clientY - origin.y) < DRAG_THRESHOLD) return
      dragging = true
      document.body.classList.add('is-grid-dragging')
      setChip({ x: ev.clientX, y: ev.clientY, chordId })
      const hit = gridTarget(ev.clientX, ev.clientY)
      const part = hit && partById(hit.partId)
      if (!hit || !part) {
        target = null
      } else {
        const length = defaultLength(part.events, hit.step, totalSteps(part.bars))
        target = { partId: hit.partId, ghost: { chordId, start: hit.step, length: length ?? 4, valid: length != null } }
      }
      setGhost(target)
    }
    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onCancel)
      document.body.classList.remove('is-grid-dragging')
      setChip(null)
      setGhost(null)
      if (!dragging) setArmedId((a) => (a === chordId ? null : chordId))
      else if (target?.ghost.valid) place(target.partId, chordId, target.ghost.start)
    }
    const onCancel = () => {
      target = null
      onUp()
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onCancel)
  }

  const commitBpm = (text: string) => {
    const n = Number(text)
    if (text.trim() !== '' && Number.isFinite(n)) update((x) => setBpm(x, n))
    setBpmDraft(null)
  }

  const addNewPart = () => {
    const { song: next, part } = addPart(songRef.current)
    if (!part) return
    update(() => next)
    focusPart(part.id)
    // Let the new part render, then put the cursor in its name so it can be renamed right away.
    requestAnimationFrame(() => document.querySelector<HTMLInputElement>(`[data-part-id="${part.id}"] .part-name`)?.select())
  }

  const armed = song.palette.find((c) => c.id === armedId)
  const editing = picker?.mode === 'edit' ? song.palette.find((c) => c.id === picker.chordId) : undefined
  const editingUses = editing ? (chordUses(song).get(editing.id) ?? 0) : 0
  const pickerPart = picker?.mode === 'add' ? song.parts.find((p) => p.id === picker.partId) : undefined
  const pickerPartIndex = pickerPart ? song.parts.indexOf(pickerPart) : -1
  const canAddPart = song.parts.length < LIMITS.maxParts

  /** Strumming choices for the selected chord, or a summary of the part. */
  const partFooter = (part: Part) => {
    const ev = selected?.partId === part.id ? part.events.find((e) => e.id === selected.eventId) : undefined
    if (!ev) {
      return (
        <span className="muted">
          {part.events.length === 0
            ? 'Empty. Click a beat to add a chord.'
            : `${part.events.length} chord${part.events.length === 1 ? '' : 's'} placed · select one to set how it’s strummed`}
        </span>
      )
    }
    const choices: { rate: StrumRate | undefined; label: string; title: string }[] = [
      { rate: undefined, label: 'Once', title: 'Strum once when the chord starts' },
      ...strumOptions(ev.length).map((rate) => ({ rate, label: `1/${rate}`, title: `Strum every 1/${rate} note` })),
    ]
    return (
      <div className="strum-bar" role="group" aria-label="Strumming for the selected chord">
        <span className="strum-label">
          <span className="chord-name">{song.palette.find((c) => c.id === ev.chordId)?.name}</span>
          <span className="muted"> · strum</span>
        </span>
        {choices.map((c) => {
          const active = ev.strum === c.rate
          return (
            <button
              key={c.label}
              type="button"
              className={`chip ${active ? 'is-active' : ''}`}
              aria-pressed={active}
              title={c.title}
              onClick={() => setEvents(part.id, setStrum(part.events, ev.id, c.rate))}
            >
              {c.label}
            </button>
          )
        })}
      </div>
    )
  }

  return (
    <div className="editor">
      <div className="editor-top">
        <Link to="/songs" className="back-link">
          ← Songs
        </Link>
        <span className={`save-status ${saveError ? 'error' : 'muted'}`} role="status">
          {saveError ? `Not saved: ${saveError}` : user ? 'Saved to your account' : 'Saved in this browser'}
        </span>
      </div>

      <TitleField value={song.title} onChange={(title) => update((x) => ({ ...x, title }))} />

      <div className="editor-toolbar">
        <TuningPicker tuning={song.tuning} onChange={(t) => update((x) => retune(x, t))} />
        <label className="toolbar-field">
          <span>Tempo</span>
          <input
            type="number"
            inputMode="numeric"
            min={LIMITS.minBpm}
            max={LIMITS.maxBpm}
            value={bpmDraft ?? String(song.bpm)}
            onChange={(e) => {
              setBpmDraft(e.target.value)
              const n = Number(e.target.value)
              if (n >= LIMITS.minBpm && n <= LIMITS.maxBpm) update((x) => setBpm(x, n))
            }}
            onBlur={(e) => commitBpm(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && commitBpm(e.currentTarget.value)}
          />
          <span className="muted">BPM · 4/4</span>
        </label>
      </div>

      <Palette
        song={song}
        armedId={armedId}
        onArm={setArmedId}
        onEdit={(chordId) => setPicker({ mode: 'edit', chordId })}
        onChordPointerDown={onChordPointerDown}
        onRemove={(chordId) => {
          if (armedId === chordId) setArmedId(null)
          setSelected(null)
          update((x) => removeFromPalette(x, chordId))
        }}
      />

      <section className="panel grid-panel" aria-labelledby="grid-title">
        <div className="grid-panel-head">
          <h2 id="grid-title">Arrangement</h2>
          <button
            type="button"
            className="info-button"
            aria-label="How to edit the arrangement"
            aria-expanded={helpOpen}
            title="How to edit the arrangement"
            onClick={() => setHelpOpen((v) => !v)}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              <path d="M12 16v-5" />
              <path d="M12 8h.01" />
            </svg>
          </button>
          {armed && <p className="muted grid-help">{`Click a beat to place ${armed.name}. Esc to stop.`}</p>}
        </div>
        {helpOpen && (
          <p id="grid-help" className="muted grid-help grid-help-details">
            Drag a chord onto a part, click a chord and then a beat, or click an empty beat to find a new chord. Double-click a placed chord (or ✎ in Chords) to change it. Drag a chord’s edges to resize it. Selected: arrows move, Shift+arrows resize, Delete removes. Space plays the highlighted part; click a bar number to play from there.
          </p>
        )}

        <div className="parts">
          {song.parts.map((part, i) => {
            const isActive = part.id === activePart.id
            return (
              <div key={part.id} data-part-id={part.id}>
                <PartSection
                  part={part}
                  index={i}
                  count={song.parts.length}
                  active={isActive}
                  playing={isActive && playState === 'playing'}
                  canAdd={canAddPart}
                  collapsed={collapsed.has(part.id)}
                  onToggleCollapsed={() => toggleCollapsed(part.id)}
                  onRename={(name) => update((x) => renamePart(x, part.id, name))}
                  onBars={(bars) => update((x) => setPartBars(x, part.id, bars))}
                  onPlay={() => (isActive && playState === 'playing' ? player.pause() : playPart(part.id))}
                  onMove={(dir) => update((x) => movePart(x, part.id, dir))}
                  onDuplicate={() => update((x) => duplicatePart(x, part.id).song)}
                  onRemove={() => {
                    if (selected?.partId === part.id) setSelected(null)
                    if (isActive) player.stop()
                    update((x) => removePart(x, part.id))
                  }}
                  footer={partFooter(part)}
                >
                  <SongGrid
                    ref={(api) => {
                      if (api) gridRefs.current.set(part.id, api)
                      else gridRefs.current.delete(part.id)
                    }}
                    song={playablePart(song, part)}
                    selectedId={selected?.partId === part.id ? selected.eventId : null}
                    ghost={ghost?.partId === part.id ? ghost.ghost : null}
                    cursorPosition={isActive ? player.getPosition : undefined}
                    playing={isActive && playState === 'playing'}
                    onSeek={(step) => (isActive && playState === 'playing' ? player.seek(step) : playPart(part.id, step))}
                    onSelect={(id) => {
                      setSelected(id ? { partId: part.id, eventId: id } : null)
                      if (id) focusPart(part.id)
                    }}
                    onEventsChange={(events) => setEvents(part.id, events)}
                    onEditChord={(chordId) => setPicker({ mode: 'edit', chordId })}
                    onEmptyClick={(step) => {
                      focusPart(part.id)
                      if (armedId) place(part.id, armedId, step)
                      else if (selected) setSelected(null)
                      else setPicker({ mode: 'add', partId: part.id, step })
                    }}
                  />
                </PartSection>
              </div>
            )
          })}
        </div>

        <button type="button" className="secondary add-part" onClick={addNewPart} disabled={!canAddPart}>
          + Add part
        </button>
      </section>

      <TransportBar
        state={playState}
        bpm={song.bpm}
        partName={activePart.name.trim() || `Part ${song.parts.indexOf(activePart) + 1}`}
        loop={loop}
        metronome={metronome}
        canPlay={canPlay}
        onPlay={playActive}
        onLoopChange={setLoop}
        onMetronomeChange={setMetronome}
      />

      {pickerPart && picker?.mode === 'add' && (
        <ChordPickerDialog
          tuning={song.tuning}
          title={`Add a chord to ${pickerPart.name.trim() || `Part ${pickerPartIndex + 1}`}, ${describePosition(picker.step)}`}
          submitLabel={(name) => `Add ${name}`}
          onSubmit={(chord) => {
            addAndPlace(picker.partId, chord, picker.step)
            setPicker(null)
          }}
          songChords={song.palette}
          onPickExisting={(chordId) => {
            place(picker.partId, chordId, picker.step)
            setPicker(null)
          }}
          onClose={() => setPicker(null)}
        />
      )}
      {picker?.mode === 'edit' && editing && (
        <ChordPickerDialog
          key={editing.id}
          tuning={song.tuning}
          title={`Edit ${editing.name}`}
          note={editingUses ? `Changes apply to all ${editingUses} placement${editingUses === 1 ? '' : 's'} in the song.` : undefined}
          initial={editing}
          submitLabel={(name) => `Save ${name}`}
          onSubmit={(chord) => {
            update((x) => editPaletteChord(x, editing.id, chord))
            // Merged into an identical chord: don't stay armed with an id that's gone.
            if (!editPaletteChord(songRef.current, editing.id, chord).palette.some((c) => c.id === editing.id)) {
              setArmedId((a) => (a === editing.id ? null : a))
            }
            setPicker(null)
          }}
          onClose={() => setPicker(null)}
        />
      )}

      {chip && (
        <div className="palette-drag-chip" style={{ left: chip.x, top: chip.y, background: chordColor(chordIndex.get(chip.chordId) ?? 0) } as CSSProperties}>
          {song.palette.find((c) => c.id === chip.chordId)?.name}
        </div>
      )}
    </div>
  )
}
