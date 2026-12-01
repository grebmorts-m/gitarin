import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { addToPalette, defaultLength, describePosition, editPaletteChord, LIMITS, setStrum, strumOptions, minBarsFor, newId, placeEvent, removeFromPalette, retune, setBars, setBpm, STEPS_PER_BAR, totalSteps } from '../../songs'
import type { ChordEvent, Song, StrumRate } from '../../songs'
import type { Frets } from '../../theory'
import { useSongStore } from '../../storage/songStoreContext'
import { useAuth } from '../../auth/authContext'
import { TuningPicker } from '../../ui/TuningPicker'
import { Palette } from './Palette'
import { SongGrid } from './SongGrid'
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

function Editor({ song, update, saveError }: EditorProps) {
  const { user } = useAuth()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [armedId, setArmedId] = useState<string | null>(null)
  const [ghost, setGhost] = useState<Ghost | null>(null)
  const [chip, setChip] = useState<{ x: number; y: number; chordId: string } | null>(null)
  // What's typed in the tempo box while editing; null shows the song's tempo.
  const [bpmDraft, setBpmDraft] = useState<string | null>(null)
  // What the chord dialog is doing: placing a new chord at a step, or editing a palette chord.
  const [picker, setPicker] = useState<{ mode: 'add'; step: number } | { mode: 'edit'; chordId: string } | null>(null)
  const gridRef = useRef<GridApi>(null)
  // Latest song for pointer handlers that outlive a render.
  const songRef = useRef(song)
  useLayoutEffect(() => {
    songRef.current = song
  })

  const total = totalSteps(song.bars)
  const minBars = minBarsFor(song.events)
  const chordIndex = new Map(song.palette.map((c, i) => [c.id, i]))

  // --- Playback ---
  const playState = useSyncExternalStore(player.subscribe, player.getState)
  const [loop, setLoop] = useLocalStorage('gitarin.player.loop', false, isBool)
  const [metronome, setMetronome] = useLocalStorage('gitarin.player.metronome', false, isBool)
  const playOptions = useMemo<PlayOptions>(() => ({ loop, metronome }), [loop, metronome])
  const canPlay = song.events.length > 0 || metronome

  // Keep the player in step with edits, tempo and toggles, even mid-playback.
  useEffect(() => player.update(song, playOptions), [song, playOptions])
  // Leaving the editor stops the music.
  useEffect(() => () => player.stop(), [])

  const play = (fromStep?: number) => void player.play(songRef.current, playOptions, fromStep)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setArmedId(null)
        setSelectedId(null)
      } else if (e.key === ' ' && !isTypingTarget(e.target) && !e.repeat) {
        e.preventDefault()
        if (player.getState() === 'playing') player.pause()
        else if (songRef.current.events.length > 0 || playOptions.metronome) void player.play(songRef.current, playOptions)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [playOptions])

  const place = (chordId: string, step: number) => {
    const s = songRef.current
    const t = totalSteps(s.bars)
    const length = defaultLength(s.events, step, t)
    if (length == null) return
    const id = newId()
    const events = placeEvent(s.events, { id, chordId, start: step, length }, t)
    if (!events) return
    update((x) => ({ ...x, events }))
    setSelectedId(id)
  }

  /** Adds a chord from the picker dialog to the palette (reusing an identical one) and places it. */
  const addAndPlace = (chord: { name: string; frets: Frets }, step: number) => {
    const s = songRef.current
    const t = totalSteps(s.bars)
    const { song: withChord, chord: shape } = addToPalette(s, chord)
    const length = defaultLength(s.events, step, t)
    const id = newId()
    const events = length == null ? null : placeEvent(s.events, { id, chordId: shape.id, start: step, length }, t)
    update((x) => ({ ...x, palette: withChord.palette, events: events ?? x.events }))
    if (events) setSelectedId(id)
  }

  const setEvents = (events: ChordEvent[]) => update((x) => ({ ...x, events }))

  /** Press on a palette chord: a short press arms it, a drag places it where it's dropped. */
  const onChordPointerDown = (e: ReactPointerEvent, chordId: string) => {
    if (e.button !== 0) return
    e.preventDefault()
    const origin = { x: e.clientX, y: e.clientY }
    let dragging = false
    let target: Ghost | null = null

    const onMove = (ev: PointerEvent) => {
      if (!dragging && Math.hypot(ev.clientX - origin.x, ev.clientY - origin.y) < DRAG_THRESHOLD) return
      dragging = true
      document.body.classList.add('is-grid-dragging')
      setChip({ x: ev.clientX, y: ev.clientY, chordId })
      const step = gridRef.current?.stepAt(ev.clientX, ev.clientY) ?? null
      if (step == null) {
        target = null
      } else {
        const s = songRef.current
        const length = defaultLength(s.events, step, totalSteps(s.bars))
        target = { chordId, start: step, length: length ?? 4, valid: length != null }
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
      else if (target?.valid) place(chordId, target.start)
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

  const armed = song.palette.find((c) => c.id === armedId)
  const selectedEvent = song.events.find((e) => e.id === selectedId)
  const selectedName = selectedEvent && song.palette.find((c) => c.id === selectedEvent.chordId)?.name
  const strumChoices: { rate: StrumRate | undefined; label: string; title: string }[] = [
    { rate: undefined, label: 'Once', title: 'Strum once when the chord starts' },
    ...strumOptions(selectedEvent?.length ?? 0).map((rate) => ({ rate, label: `1/${rate}`, title: `Strum every 1/${rate} note` })),
  ]
  const editing = picker?.mode === 'edit' ? song.palette.find((c) => c.id === picker.chordId) : undefined
  const editingUses = editing ? song.events.filter((e) => e.chordId === editing.id).length : 0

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
          <span className="muted">BPM</span>
        </label>
        <div className="toolbar-field" role="group" aria-label="Number of bars">
          <span>Bars</span>
          <button
            type="button"
            className="secondary stepper"
            aria-label="Remove a bar"
            disabled={song.bars <= minBars}
            title={song.bars <= minBars ? 'The last bar has chords in it' : 'Remove the last bar'}
            onClick={() => update((x) => setBars(x, x.bars - 1))}
          >
            −
          </button>
          <span className="bars-count" aria-live="polite">
            {song.bars}
          </span>
          <button
            type="button"
            className="secondary stepper"
            aria-label="Add a bar"
            disabled={song.bars >= LIMITS.maxBars}
            onClick={() => update((x) => setBars(x, x.bars + 1))}
          >
            +
          </button>
          <span className="muted">of 4/4</span>
        </div>
      </div>

      <Palette
        song={song}
        armedId={armedId}
        onArm={setArmedId}
        onEdit={(chordId) => setPicker({ mode: 'edit', chordId })}
        onChordPointerDown={onChordPointerDown}
        onRemove={(chordId) => {
          if (armedId === chordId) setArmedId(null)
          setSelectedId(null)
          update((x) => removeFromPalette(x, chordId))
        }}
      />

      <section className="panel grid-panel" aria-labelledby="grid-title">
        <div className="grid-panel-head">
          <h2 id="grid-title">Arrangement</h2>
          <p className="muted grid-help">
            {armed
              ? `Click a beat to place ${armed.name}. Esc to stop.`
              : 'Drag a chord onto the grid, click a chord and then a beat, or click an empty beat to find a new chord. Double-click a placed chord (or ✎ in Chords) to change it. Drag a chord’s edges to resize it. Selected: arrows move, Shift+arrows resize, Delete removes. Space plays; click a bar number to play from there.'}
          </p>
        </div>
        <div className="strum-bar" role="group" aria-label="Strumming for the selected chord">
          {selectedEvent ? (
            <>
              <span className="strum-label">
                <span className="chord-name">{selectedName}</span>
                <span className="muted"> · strum</span>
              </span>
              {strumChoices.map((c) => {
                const active = selectedEvent.strum === c.rate
                return (
                  <button
                    key={c.label}
                    type="button"
                    className={`chip ${active ? 'is-active' : ''}`}
                    aria-pressed={active}
                    title={c.title}
                    onClick={() => setEvents(setStrum(song.events, selectedEvent.id, c.rate))}
                  >
                    {c.label}
                  </button>
                )
              })}
            </>
          ) : (
            <span className="muted">Select a chord on the grid to set how it’s strummed.</span>
          )}
        </div>
        <SongGrid
          ref={gridRef}
          song={song}
          selectedId={selectedId}
          ghost={ghost}
          cursorPosition={player.getPosition}
          playing={playState === 'playing'}
          onSeek={(step) => (playState === 'playing' ? player.seek(step) : play(step))}
          onSelect={setSelectedId}
          onEventsChange={setEvents}
          onEditChord={(chordId) => setPicker({ mode: 'edit', chordId })}
          onEmptyClick={(step) => {
            if (armedId) place(armedId, step)
            else if (selectedId) setSelectedId(null)
            else setPicker({ mode: 'add', step })
          }}
        />
        {song.events.length > 0 && (
          <p className="muted grid-total">
            {Math.ceil(total / STEPS_PER_BAR)} bars · {song.events.length} chord{song.events.length === 1 ? '' : 's'} placed
          </p>
        )}
      </section>

      <TransportBar
        state={playState}
        bpm={song.bpm}
        loop={loop}
        metronome={metronome}
        canPlay={canPlay}
        onPlay={() => play()}
        onLoopChange={setLoop}
        onMetronomeChange={setMetronome}
      />

      {picker?.mode === 'add' && (
        <ChordPickerDialog
          tuning={song.tuning}
          title={`Add a chord at ${describePosition(picker.step)}`}
          submitLabel={(name) => `Add ${name}`}
          onSubmit={(chord) => {
            addAndPlace(chord, picker.step)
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
