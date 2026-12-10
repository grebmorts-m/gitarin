import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import {
  addPart,
  addToPalette,
  chordUses,
  defaultLength,
  describeLength,
  describePosition,
  duplicatePart,
  editPaletteChord,
  LIMITS,
  newId,
  placeEvent,
  playablePart,
  removeFromPalette,
  movePart,
  removePart,
  renamePart,
  retune,
  setBpm,
  setMixLevel,
  DEFAULT_MIX,
  setPartBars,
  setPartEvents,
  removeNote,
  setNoteFret,
  setPartNotes,
  setStrum,
  snapToBeat,
  stringNames,
  strumOptions,
  totalSteps,
  eventAt,
} from '../../songs'
import type { ChordEvent, MelodyNote, Part, Song, StrumRate } from '../../songs'
import { MAX_FRET } from '../../theory'
import type { Frets } from '../../theory'
import { useSongStore } from '../../storage/songStoreContext'
import { useGearStore } from '../../storage/gearStoreContext'
import { useAuth } from '../../auth/authContext'
import { TuningPicker } from '../../ui/TuningPicker'
import { Palette } from './Palette'
import { SongGrid } from './SongGrid'
import { PartSection } from './PartSection'
import type { Ghost, GridApi } from './SongGrid'
import { chordColor } from './chordColors'
import { TransportBar } from './TransportBar'
import type { ChordsNow } from './TransportBar'
import { TitleField } from './TitleField'
import { LyricsSheet } from './LyricsSheet'
import { SongGearTab } from '../gear/SongGearTab'
import { TabLane } from './TabLane'
import { ChordPickerDialog } from './ChordPickerDialog'
import { player } from '../../audio/player'
import type { PlayOptions } from '../../audio/player'
import { useLocalStorage } from '../../ui/useLocalStorage'
import { usePageTitle } from '../../ui/usePageTitle'
import { useSongHistory } from './useSongHistory'
import './SongEditorPage.css'

const isBool = (v: unknown): v is boolean => typeof v === 'boolean'
type EditorView = 'parts' | 'lyrics' | 'gear'
const isIdList = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string')
/** How many songs remember being left on their lyrics. */
const MAX_LYRICS_SONGS = 50

/** Text fields keep the browser's own undo. */
function isTextField(t: EventTarget | null): boolean {
  if (!(t instanceof HTMLElement)) return false
  return t.isContentEditable || t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && (t as HTMLInputElement).type !== 'checkbox')
}

/** Space toggles playback unless the user is typing or pressing a button. */
function isTypingTarget(t: EventTarget | null): boolean {
  if (!(t instanceof HTMLElement)) return false
  return t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(t.tagName)
}

const DRAG_THRESHOLD = 4

export function SongEditorPage() {
  const { id } = useParams()
  const { status, songs, update, saving, saveError } = useSongStore()
  const song = songs.find((s) => s.id === id)
  usePageTitle(status === 'loading' ? null : song ? song.title || 'Untitled song' : 'Song not found')

  if (status === 'loading') return <EditorSkeleton />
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
  return <Editor key={song.id} song={song} update={(change) => update(song.id, change)} saving={saving} saveError={saveError} />
}

/** The editor's shape while songs load, so nothing jumps when they arrive. */
function EditorSkeleton() {
  return (
    <div className="editor editor-skeleton" aria-busy="true">
      <p className="sr-only" role="status">
        Loading song…
      </p>
      <div className="sk sk-back" />
      <div className="sk sk-title" />
      <div className="sk-row">
        <div className="sk sk-field" />
        <div className="sk sk-field sk-short" />
      </div>
      <div className="sk-row">
        {[3, 3, 5].map((w, i) => (
          <div key={i} className="sk sk-chip" style={{ width: `${w}em` }} />
        ))}
      </div>
      <div className="sk-part">
        <div className="sk-row">
          <div className="sk sk-dot" />
          <div className="sk sk-name" />
        </div>
        {[0, 1].map((r) => (
          <div key={r} className="sk sk-track" />
        ))}
      </div>
    </div>
  )
}

interface EditorProps {
  song: Song
  update: (change: (song: Song) => Song) => void
  saving: boolean
  saveError: string | null
}

/** Strum rates in words a strummer uses (4/4): how often the chord is struck again while it lasts. */
const STRUM_LABELS: Record<StrumRate, string> = { 2: 'Every 2 beats', 4: 'Every beat', 8: 'Twice a beat', 16: '4× a beat' }

/** add: a new chord on an empty beat · replace: a different chord at one placement · edit: a palette shape, everywhere. */
type Picker = { mode: 'add'; partId: string; step: number } | { mode: 'replace'; partId: string; eventId: string } | { mode: 'edit'; chordId: string }

/** A short message over the transport, optionally with Undo. */
type Toast = { id: number; message: string; undo: boolean }

function Editor({ song, update: store, saving, saveError }: EditorProps) {
  const { user } = useAuth()
  const history = useSongHistory(song, store)
  const update = history.edit
  const { library: gearLibrary } = useGearStore()
  const [toast, setToast] = useState<Toast | null>(null)
  // Screen-reader announcements. The counter makes a repeated message read again.
  const [announcement, setAnnouncement] = useState({ text: '', n: 0 })
  const announce = (text: string) => setAnnouncement((a) => ({ text, n: a.n + 1 }))
  const showToast = (message: string, undo = true) => setToast({ id: Date.now(), message, undo })
  const [bpmNote, setBpmNote] = useState<string | null>(null)
  const [selected, setSelected] = useState<{ partId: string; eventId: string } | null>(null)
  /** A selected melody note; never at the same time as a selected chord. */
  const [selectedNoteState, setSelectedNote] = useState<{ partId: string; noteId: string } | null>(null)
  // Undo can take a selected note away.
  const selectedNote = selectedNoteState && song.parts.find((p) => p.id === selectedNoteState.partId)?.notes?.some((n) => n.id === selectedNoteState.noteId) ? selectedNoteState : null
  /** Parts whose (still empty) tab lane was opened with "+ Melody"; a part with notes always shows it. */
  const [melodyOpen, setMelodyOpen] = useState<ReadonlySet<string>>(() => new Set())
  const [melodyFocus, setMelodyFocus] = useState<{ partId: string; n: number } | null>(null)
  const melodyShown = (part: Part) => (part.notes?.length ?? 0) > 0 || melodyOpen.has(part.id)
  const hasSound = (part: Part) => part.events.length > 0 || (part.notes?.length ?? 0) > 0
  const [armedId, setArmedId] = useState<string | null>(null)
  // Phones show how to move and resize a selected chord until the first time it's done.
  const [touchLearned, setTouchLearned] = useLocalStorage('gitarin.hint.touchEdit', false, isBool)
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
  const [countIn, setCountIn] = useLocalStorage('gitarin.player.countIn', true, isBool)
  // A song opens on its parts, unless it was left on its lyrics and has some. Arriving from the
  // analyzer always shows the parts, where the chord just added is; arriving from a combo, its gear.
  const location = useLocation()
  const [lyricsSongs, setLyricsSongs] = useLocalStorage('gitarin.editor.lyricsSongs', [] as string[], isIdList)
  const [view, setViewState] = useState<EditorView>(() => {
    const asked = (location.state as { view?: EditorView } | null)?.view
    // Links from the Gear page open straight on the song's gear.
    if (asked === 'gear') return 'gear'
    return asked !== 'parts' && lyricsSongs.includes(song.id) && song.lyrics?.trim() ? 'lyrics' : 'parts'
  })
  /** The user switched views here (not on load): an empty lyric sheet takes the caret right away. */
  const [switchedTo, setSwitchedTo] = useState(false)
  const setView = (v: EditorView) => {
    if (v !== 'parts') {
      // Nothing on the hidden grid should stay picked up or selected.
      setArmedId(null)
      setSelected(null)
      setSelectedNote(null)
    }
    setSwitchedTo(true)
    setViewState(v)
    setLyricsSongs((ids) => {
      const rest = ids.filter((x) => x !== song.id)
      return v === 'lyrics' ? [song.id, ...rest].slice(0, MAX_LYRICS_SONGS) : rest
    })
  }
  const playOptions = useMemo<PlayOptions>(() => ({ loop, metronome, countIn }), [loop, metronome, countIn])
  const playable = useMemo(() => playablePart(song, activePart), [song, activePart])
  const canPlay = hasSound(activePart) || metronome
  /** The chord held at a position in the playing part, and the one to change to next (wrapping when looping). */
  const chordsAt = useCallback(
    (step: number): ChordsNow => {
      const shape = (ev: ChordEvent | undefined) => (ev && song.palette.find((c) => c.id === ev.chordId)) ?? null
      const sorted = [...activePart.events].sort((a, b) => a.start - b.start)
      let next = sorted.find((e) => e.start > Math.floor(step))
      let inSteps = next ? next.start - step : 0
      if (!next && loop && sorted.length > 0) {
        next = sorted[0]
        inSteps = totalSteps(activePart.bars) - step + next.start
      }
      const nextShape = shape(next)
      return { now: shape(eventAt(activePart.events, Math.floor(step))), next: nextShape && { ...nextShape, inSteps } }
    },
    [activePart.events, activePart.bars, song.palette, loop],
  )

  // Keep the player in step with edits, tempo and toggles, even mid-playback.
  useEffect(() => player.update(playable, playOptions), [playable, playOptions])
  // Leaving the editor stops the music.
  useEffect(() => () => player.stop(), [])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 7000)
    return () => clearTimeout(t)
  }, [toast])

  useEffect(() => {
    if (!bpmNote) return
    const t = setTimeout(() => setBpmNote(null), 5000)
    return () => clearTimeout(t)
  }, [bpmNote])

  /** After undo or redo: select the chord the step brought back or changed; drop a selection that's gone. */
  const followStep = (before: Song, after: Song) => {
    let found: { partId: string; eventId: string } | null = null
    for (const part of after.parts) {
      const was = before.parts.find((p) => p.id === part.id)
      if (!was || collapsed.has(part.id)) continue
      const ev = part.events.find((e) => {
        const w = was.events.find((x) => x.id === e.id)
        return !w || w.start !== e.start || w.length !== e.length || w.chordId !== e.chordId || w.strum !== e.strum
      })
      if (ev) {
        found = { partId: part.id, eventId: ev.id }
        break
      }
    }
    if (found) {
      const target = found
      setSelected(target)
      focusPart(target.partId)
      // Keyboard users working in the grid land on the chord; a click on the Undo button keeps focus there.
      const active = document.activeElement
      if (active === document.body || active?.closest('.song-grid')) {
        requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-part-id="${target.partId}"] [data-event-id="${target.eventId}"]`)?.focus())
      }
    } else if (selected && !after.parts.find((p) => p.id === selected.partId)?.events.some((e) => e.id === selected.eventId)) {
      setSelected(null)
    }
  }

  const undo = () => {
    const before = songRef.current
    const label = history.undoLabel
    const after = history.undo()
    if (!after) return announce('Nothing to undo')
    setToast(null)
    followStep(before, after)
    announce(`Undid ${label}`)
  }
  const redo = () => {
    const before = songRef.current
    const label = history.redoLabel
    const after = history.redo()
    if (!after) return announce('Nothing to redo')
    followStep(before, after)
    announce(`Redid ${label}`)
  }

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
    // A chord or note hidden in a minimized part shouldn't stay selected (arrow keys would move it unseen).
    if (selected?.partId === partId) setSelected(null)
    if (selectedNote?.partId === partId) setSelectedNote(null)
  }

  // A click or tap outside the parts lets go of the selected chord (touch has no Esc).
  const anySelected = selected != null || selectedNote != null
  useEffect(() => {
    if (!anySelected) return
    const onDown = (e: PointerEvent) => {
      const t = e.target
      if (!(t instanceof Element)) return
      if (t.closest('.song-grid, .part-foot, .transport, .palette, dialog, [role="menu"], .editor-toast')) return
      setSelected(null)
      setSelectedNote(null)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [anySelected])

  // The selected chord's options band sticks to the bottom of the screen; keep the chord itself above it.
  useEffect(() => {
    if (!selected) return
    const frame = requestAnimationFrame(() => {
      const band = document.querySelector(`[data-part-id="${selected.partId}"] .part-foot`)
      const block = document.querySelector(`[data-part-id="${selected.partId}"] [data-event-id="${selected.eventId}"]`)
      if (!band || !block) return
      const overlap = block.getBoundingClientRect().bottom + 8 - band.getBoundingClientRect().top
      if (overlap > 0) window.scrollBy({ top: overlap, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    })
    return () => cancelAnimationFrame(frame)
  }, [selected])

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
    if (hasSound(part) || playOptions.metronome) void player.play(playablePart(s, part), playOptions)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey
      if (mod && !e.altKey && (e.key === 'z' || e.key === 'Z' || e.key === 'y') && !isTextField(e.target)) {
        e.preventDefault()
        if (e.key === 'y' || e.shiftKey) redo()
        else undo()
      } else if (e.key === 'Escape') {
        setArmedId(null)
        setSelected(null)
        setSelectedNote(null)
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

  /** Places a palette chord. From the grid's keyboard cursor it isn't selected: focus stays on the cursor. */
  const place = (partId: string, chordId: string, step: number, select = true) => {
    const part = partById(partId)
    const chord = songRef.current.palette.find((c) => c.id === chordId)
    if (!part || !chord) return
    const t = totalSteps(part.bars)
    const length = defaultLength(part.events, step, t)
    if (length == null) return
    const id = newId()
    const events = placeEvent(part.events, { id, chordId, start: step, length }, t)
    if (!events) return
    setEvents(partId, events)
    if (select) setSelected({ partId, eventId: id })
    focusPart(partId)
    announce(`Placed ${chord.name} at ${describePosition(step)}${select ? '' : '. Enter selects it.'}`)
  }

  const replaceChord = (partId: string, eventId: string, chordId: string) => {
    const part = partById(partId)
    const event = part?.events.find((e) => e.id === eventId)
    const palette = songRef.current.palette
    const chord = palette.find((c) => c.id === chordId)
    if (!part || !event || !chord || event.chordId === chordId) return
    const was = palette.find((c) => c.id === event.chordId)?.name ?? 'chord'
    setEvents(partId, part.events.map((e) => (e.id === eventId ? { ...e, chordId } : e)))
    setSelected({ partId, eventId })
    focusPart(partId)
    showToast(`Replaced ${was} with ${chord.name}`)
    announce(`Replaced ${was} with ${chord.name} at ${describePosition(event.start)}`)
  }

  const removeEvent = (partId: string, event: ChordEvent) => {
    const part = partById(partId)
    if (!part) return
    const name = songRef.current.palette.find((c) => c.id === event.chordId)?.name ?? 'chord'
    setEvents(partId, part.events.filter((e) => e.id !== event.id))
    showToast(`Removed ${name}`)
    announce(`Removed ${name}. Press ${navigator.platform.startsWith('Mac') ? 'Command' : 'Control'} Z to undo.`)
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

  /** Takes a chord out of the song: its chip and every placement (undoable). */
  const removeChord = (chordId: string) => {
    const s = songRef.current
    const chord = s.palette.find((c) => c.id === chordId)
    const uses = chordUses(s).get(chordId) ?? 0
    if (armedId === chordId) setArmedId(null)
    setSelected(null)
    update((x) => removeFromPalette(x, chordId))
    showToast(uses ? `Removed ${chord?.name} and its ${uses} placement${uses === 1 ? '' : 's'}` : `Removed ${chord?.name}`)
  }

  /** Puts a chord from the picker at one placement, adding it to the palette unless an identical one exists. One undo step. */
  const addAndReplace = (partId: string, eventId: string, chord: { name: string; frets: Frets }) => {
    const part = partById(partId)
    const event = part?.events.find((e) => e.id === eventId)
    if (!part || !event) return
    const was = songRef.current.palette.find((c) => c.id === event.chordId)?.name ?? 'chord'
    const { song: withChord, chord: shape } = addToPalette(songRef.current, chord)
    if (shape.id === event.chordId) return
    update((x) => setPartEvents({ ...x, palette: withChord.palette }, partId, part.events.map((e) => (e.id === eventId ? { ...e, chordId: shape.id } : e))))
    setSelected({ partId, eventId })
    focusPart(partId)
    showToast(`Replaced ${was} with ${shape.name}`)
    announce(`Replaced ${was} with ${shape.name} at ${describePosition(event.start)}`)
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
    // `replaceId`: dropped on a placed chord, which takes the new chord and keeps its timing and strum.
    let target: { partId: string; ghost: Ghost; replaceId?: string } | null = null

    const onMove = (ev: PointerEvent) => {
      if (!dragging && Math.hypot(ev.clientX - origin.x, ev.clientY - origin.y) < DRAG_THRESHOLD) return
      dragging = true
      document.body.classList.add('is-grid-dragging')
      setChip({ x: ev.clientX, y: ev.clientY, chordId })
      const hit = gridTarget(ev.clientX, ev.clientY)
      const part = hit && partById(hit.partId)
      if (!hit || !part) {
        target = null
      } else if (eventAt(part.events, hit.step)) {
        const over = eventAt(part.events, hit.step)!
        target = { partId: hit.partId, ghost: { chordId, start: over.start, length: over.length, valid: true, replace: true }, replaceId: over.id }
      } else {
        const t = totalSteps(part.bars)
        const start = ev.altKey ? hit.step : snapToBeat(part.events, hit.step, t)
        const length = defaultLength(part.events, start, t)
        target = { partId: hit.partId, ghost: { chordId, start, length: length ?? 4, valid: length != null } }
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
      else if (target?.replaceId) replaceChord(target.partId, target.replaceId, chordId)
      else if (target?.ghost.valid) place(target.partId, chordId, target.ghost.start)
    }
    // The browser took the gesture (a sideways swipe scrolls the chord strip): neither arm nor place.
    const onCancel = () => {
      target = null
      dragging = true
      onUp()
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onCancel)
  }

  const commitBpm = (text: string) => {
    const n = Number(text)
    if (text.trim() !== '' && Number.isFinite(n)) {
      update((x) => setBpm(x, n), { coalesce: 'bpm' })
      if (n < LIMITS.minBpm || n > LIMITS.maxBpm) {
        const kept = Math.round(Math.min(LIMITS.maxBpm, Math.max(LIMITS.minBpm, n)))
        setBpmNote(`Tempo goes from ${LIMITS.minBpm} to ${LIMITS.maxBpm} BPM, so it’s set to ${kept}.`)
      }
    } else if (text.trim() !== '') setBpmNote(`Type a tempo from ${LIMITS.minBpm} to ${LIMITS.maxBpm} BPM.`)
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

  const editing = picker?.mode === 'edit' ? song.palette.find((c) => c.id === picker.chordId) : undefined
  const editingUses = editing ? (chordUses(song).get(editing.id) ?? 0) : 0
  const pickerPart = picker?.mode === 'add' ? song.parts.find((p) => p.id === picker.partId) : undefined
  const replacing = (() => {
    if (picker?.mode !== 'replace') return null
    const i = song.parts.findIndex((p) => p.id === picker.partId)
    const event = song.parts[i]?.events.find((e) => e.id === picker.eventId)
    const shape = event && song.palette.find((c) => c.id === event.chordId)
    if (!event || !shape) return null
    return { partId: picker.partId, partName: song.parts[i].name.trim() || `Part ${i + 1}`, event, shape, name: shape.name }
  })()
  const pickerPartIndex = pickerPart ? song.parts.indexOf(pickerPart) : -1
  const canAddPart = song.parts.length < LIMITS.maxParts

  /** A line under the part: how many chords, or how to start. */
  /** Shows a part's (empty) tab lane and puts the keyboard cursor in it. */
  const openMelody = (partId: string) => {
    setMelodyOpen((open) => new Set(open).add(partId))
    setMelodyFocus((f) => ({ partId, n: (f?.n ?? 0) + 1 }))
    if (collapsed.has(partId)) toggleCollapsed(partId)
  }

  /** Clears a part's melody (undoable) and hides its tab lane; an empty lane just hides. */
  const removeMelody = (part: Part) => {
    const count = part.notes?.length ?? 0
    if (selectedNote?.partId === part.id) setSelectedNote(null)
    setMelodyOpen((open) => {
      const next = new Set(open)
      next.delete(part.id)
      return next
    })
    if (count) {
      update((x) => setPartNotes(x, part.id, []))
      showToast(`Removed the melody (${count} note${count === 1 ? '' : 's'})`)
    }
  }

  const partFooter = (part: Part) => (
    <>
      <span className="muted">
        {part.events.length === 0
          ? 'Empty. Pick a beat to add a chord.'
          : `${part.events.length} chord${part.events.length === 1 ? '' : 's'} placed · select one to set how it’s strummed`}
        {(part.notes?.length ?? 0) > 0 && ` · ${part.notes!.length} melody note${part.notes!.length === 1 ? '' : 's'}`}
      </span>
      {melodyShown(part) ? (
        <button
          type="button"
          className="link-button part-add-melody"
          onClick={() => removeMelody(part)}
          title={part.notes?.length ? 'Remove the melody from this part (you can undo it)' : 'Hide the empty tab'}
        >
          − Melody
        </button>
      ) : (
        <button type="button" className="link-button part-add-melody" onClick={() => openMelody(part.id)} title="Write a melody as guitar tab under the chords">
          + Melody
        </button>
      )}
    </>
  )

  /** Fret, length and removal for the selected melody note, in the footer like a selected chord's options. */
  const notePanel = (part: Part, note: MelodyNote) => {
    const names = stringNames(song.tuning)
    const notes = part.notes ?? []
    const setNotes = (next: MelodyNote[]) => update((x) => setPartNotes(x, part.id, next))
    return (
      <div className={`selected-panel ${touchLearned ? '' : 'is-learning'}`} role="group" aria-label={`Note on the ${names[note.string]} string`}>
        <span className="chord-name selected-name">{names[note.string]} string</span>
        <label className="note-fret">
          <span className="selected-label muted unit">Fret</span>
          <select value={note.fret} onChange={(e) => setNotes(setNoteFret(notes, note.id, Number(e.target.value)))}>
            {Array.from({ length: MAX_FRET + 1 }, (_, f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </label>
        <span className="muted unit hide-phone">
          {describePosition(note.start).replace(/^b/, 'B')} · {describeLength(note.length)}
        </span>
        <div className="selected-actions">
          <button
            type="button"
            className="link-button is-danger"
            onClick={() => {
              setSelectedNote(null)
              setNotes(removeNote(notes, note.id))
            }}
          >
            Remove
          </button>
          <button type="button" className="link-button selected-done" onClick={() => setSelectedNote(null)}>
            Done
          </button>
        </div>
        <p className="selected-hint muted">
          <span className="hint-keys">Type a fret, arrows move it, Shift+arrows change its length, Delete removes, Esc goes back to the tab.</span>
          <span className="hint-touch">Drag it to move it, or drag its end to make it longer.</span>
        </p>
      </div>
    )
  }

  /** Strumming and removal for the selected chord, shown under the row it starts in. */
  const selectedPanel = (part: Part, ev: ChordEvent) => {
    const chord = song.palette.find((c) => c.id === ev.chordId)
    const choices: { rate: StrumRate | undefined; label: string; title: string }[] = [
      { rate: undefined, label: 'Once', title: 'Strum once when the chord starts' },
      ...strumOptions(ev.length).map((rate) => ({ rate, label: STRUM_LABELS[rate], title: `Strum every 1/${rate} note` })),
    ]
    const setRate = (rate: StrumRate | undefined) => setEvents(part.id, setStrum(part.events, ev.id, rate))
    return (
      <div className={`selected-panel ${touchLearned ? '' : 'is-learning'}`} role="group" aria-label={`${chord?.name ?? 'Chord'} options`}>
        <span className="chord-name selected-name">{chord?.name}</span>
        <span className="selected-label muted unit">Strum</span>
        <div className="strum-choices">
          {choices.map((c) => {
            const active = ev.strum === c.rate
            return (
              <button
                key={c.label}
                type="button"
                className={`chip ${active ? 'is-active' : ''}`}
                aria-pressed={active}
                title={c.title}
                onClick={() => setRate(c.rate)}
              >
                {c.label}
              </button>
            )
          })}
        </div>
        {/* Phones: one compact control in place of the chip row, so the band stays one line. */}
        <label className="strum-select">
          <span className="sr-only">Strum</span>
          <select value={ev.strum ?? ''} onChange={(e) => setRate(e.target.value ? (Number(e.target.value) as StrumRate) : undefined)}>
            {choices.map((c) => (
              <option key={c.label} value={c.rate ?? ''}>
                {c.rate ? `Strum ${c.label.toLowerCase()}` : 'Strum once'}
              </option>
            ))}
          </select>
        </label>
        <div className="selected-actions">
          <button type="button" className="link-button" onClick={() => setPicker({ mode: 'replace', partId: part.id, eventId: ev.id })}>
            Change<span className="hide-phone"> chord</span>
          </button>
          <button
            type="button"
            className="link-button is-danger"
            onClick={() => {
              setSelected(null)
              removeEvent(part.id, ev)
            }}
          >
            Remove
          </button>
          <button type="button" className="link-button selected-done" onClick={() => setSelected(null)}>
            Done
          </button>
        </div>
        <p className="selected-hint muted">
          <span className="hint-keys">Arrows move it, Shift+arrows resize, Delete removes, Esc goes back to the grid.</span>
          <span className="hint-touch">Drag to move it, or drag the grips at its ends to resize.</span>
        </p>
      </div>
    )
  }

  const hasGear = (song.gear ?? []).some((i) => gearLibrary.equipment.some((e) => e.id === i.equipmentId))
  const viewSwitch = (
    <div className="view-switch" role="group" aria-label="Editor view: parts, lyrics or gear">
      {(['parts', 'lyrics', 'gear'] as const).map((v) => (
        <button key={v} type="button" className={`view-switch-button ${view === v ? 'is-active' : ''}`} aria-pressed={view === v} onClick={() => setView(v)}>
          {v === 'parts' ? 'Parts' : v === 'lyrics' ? 'Lyrics' : 'Gear'}
          {v === 'lyrics' && song.lyrics?.trim() && (
            <>
              <span className="view-switch-dot" aria-hidden="true" />
              <span className="sr-only">, has lyrics</span>
            </>
          )}
          {v === 'gear' && hasGear && (
            <>
              <span className="view-switch-dot" aria-hidden="true" />
              <span className="sr-only">, has gear</span>
            </>
          )}
        </button>
      ))}
    </div>
  )

  return (
    <div className="editor">
      <header className="editor-head">
        <div className="editor-top">
          <Link to="/songs" className="back-link">
            ← Songs
          </Link>
          {/* Only failures are announced; "Saving…" on every edit would be noise for a screen reader. */}
          {saveError ? (
            <span className="save-status error" role="alert">
              {`Couldn’t save: ${saveError}. Your changes are still here, and saving tries again with your next edit.`}
            </span>
          ) : (
            <span className="save-status muted">{saving ? 'Saving…' : user ? 'Saved to your account' : 'Saved in this browser'}</span>
          )}
        </div>

        <TitleField value={song.title} onChange={(title) => update((x) => ({ ...x, title }), { coalesce: 'title' })} />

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
                if (n >= LIMITS.minBpm && n <= LIMITS.maxBpm) update((x) => setBpm(x, n), { coalesce: 'bpm' })
              }}
              onBlur={(e) => commitBpm(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && commitBpm(e.currentTarget.value)}
              aria-describedby="bpm-range"
            />
            <span className="muted unit" id="bpm-range" title={`${LIMITS.minBpm}–${LIMITS.maxBpm} BPM`}>
              BPM · 4/4
            </span>
          </label>
          <div className="toolbar-field mix-field" role="group" aria-label="Volume for the whole song">
            <span>Volume</span>
            {(['chords', 'melody'] as const).map((which) => {
              const level = (song.mix ?? DEFAULT_MIX)[which]
              const noMelody = which === 'melody' && !song.parts.some((p) => (p.notes?.length ?? 0) > 0)
              const name = which === 'chords' ? 'Chords' : 'Melody'
              return (
                <label key={which} className={`mix-control ${noMelody ? 'is-idle' : ''}`} title={noMelody ? 'No part has a melody yet' : `${name} volume for the whole song`}>
                  <span className="mix-label">{name}</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={level}
                    aria-valuetext={level === 0 ? 'Muted' : `${level}%`}
                    onChange={(e) => update((x) => setMixLevel(x, which, Number(e.target.value)), { coalesce: `mix-${which}` })}
                  />
                  <span className="mix-value" aria-hidden="true">
                    {level === 0 ? 'Off' : `${level}%`}
                  </span>
                </label>
              )
            })}
          </div>
          {bpmNote && (
            <p className="field-note" role="status">
              {bpmNote}
            </p>
          )}
        </div>
      </header>

      {view === 'lyrics' ? (
        <LyricsSheet
          leading={viewSwitch}
          autoFocus={switchedTo}
          value={song.lyrics ?? ''}
          onChange={(lyrics, session) => update((x) => ({ ...x, lyrics }), { coalesce: `lyrics-${session}`, session: true })}
        />
      ) : view === 'gear' ? (
        <SongGearTab song={song} update={update} leading={viewSwitch} />
      ) : (
        <>
          <div className="view-row">{viewSwitch}</div>
          <Palette
            song={song}
            extra={
              <button
                type="button"
                className="info-button"
                aria-label="How to edit parts"
                aria-expanded={helpOpen}
                aria-controls="grid-help"
                title="How to edit parts"
                onClick={() => setHelpOpen((v) => !v)}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 16v-5" />
                  <path d="M12 8h.01" />
                </svg>
              </button>
            }
            armedId={armedId}
            selectedChordId={selected ? song.parts.find((p) => p.id === selected.partId)?.events.find((e) => e.id === selected.eventId)?.chordId : null}
            onArm={(chordId) => {
              setArmedId(chordId)
              const chord = song.palette.find((c) => c.id === chordId)
              if (!chord) return
              // From the keyboard: go straight to the cursor of the part being worked on.
              gridRefs.current.get(activePart.id)?.focus()
              announce(`${chord.name} ready. Move the cursor and press Enter to place it.`)
            }}
            onEdit={(chordId) => setPicker({ mode: 'edit', chordId })}
            onChordPointerDown={onChordPointerDown}
          />

          <section className="arrangement" aria-label="Parts">
            {helpOpen && (
              <dl id="grid-help" className="grid-help">
                <dt>Add</dt>
                <dd>Drag a chord from Chords onto a part, or pick a chord and then a beat. Pick an empty beat to find a new chord.</dd>
                <dt>Change</dt>
                <dd>Drag a chord to move it, or its edges to make it longer or shorter. Drop a chord from Chords onto one to replace it. Select it to change the chord or how it strums.</dd>
                <dt>Play</dt>
                <dd>Space plays the highlighted part. Pick a bar number to play from there. With Count-in on, a bar of clicks comes first, and the bar above Play shows the chord to hold and the one coming next.</dd>
                <dt>Melody</dt>
              <dd>
                Pick + Melody under a part to write a melody as guitar tab. Click a string at a step to add a note, then type its fret. Drag a note to move it, or its end to make it ring
                longer. Each string plays one note at a time.
              </dd>
              <dt className="hint-keys">Keys</dt>
                <dd className="hint-keys">
                  Arrows move the cursor a beat (Alt: a sixteenth, ↑↓: a bar). Enter selects, 1–9 place a chord, P plays from the cursor. On a selected chord: arrows move it a sixteenth (⌘ or Ctrl: a beat), Shift+arrows move its end, Shift+Alt+arrows its start, 1–9 replace it, Delete removes, Esc goes back to the grid. ⌘Z or Ctrl+Z undoes.
                </dd>
              </dl>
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
                      canPlay={hasSound(part) || metronome}
                      melody={{
                        shown: melodyShown(part),
                        notes: part.notes?.length ?? 0,
                        onAdd: () => openMelody(part.id),
                        onRemove: () => removeMelody(part),
                      }}
                      playing={isActive && playState === 'playing'}
                      canAdd={canAddPart}
                      collapsed={collapsed.has(part.id)}
                      onToggleCollapsed={() => toggleCollapsed(part.id)}
                      onRename={(name) => update((x) => renamePart(x, part.id, name), { coalesce: `name-${part.id}` })}
                      onBars={(bars) => update((x) => setPartBars(x, part.id, bars))}
                      onPlay={() => (isActive && playState === 'playing' ? player.pause() : playPart(part.id))}
                      onMove={(dir) => update((x) => movePart(x, part.id, dir))}
                      onDuplicate={() => update((x) => duplicatePart(x, part.id).song)}
                      onRemove={() => {
                        const name = part.name.trim() || `Part ${i + 1}`
                        if (selected?.partId === part.id) setSelected(null)
                        if (isActive) player.stop()
                        update((x) => removePart(x, part.id))
                        showToast(part.events.length ? `Deleted ${name} and its ${part.events.length} chord${part.events.length === 1 ? '' : 's'}` : `Deleted ${name}`)
                      }}
                      footer={(() => {
                        // The selected chord's options take the footer's place, so nothing above them moves.
                        const ev = selected?.partId === part.id ? part.events.find((e) => e.id === selected.eventId) : undefined
                        const note = selectedNote?.partId === part.id ? part.notes?.find((n) => n.id === selectedNote.noteId) : undefined
                        return ev ? selectedPanel(part, ev) : note ? notePanel(part, note) : partFooter(part)
                      })()}
                    >
                      <TabLane
                        notes={part.notes ?? []}
                        tuning={song.tuning}
                        bars={part.bars}
                        label={part.name.trim() || `Part ${i + 1}`}
                        open={melodyShown(part)}
                        selectedId={selectedNote?.partId === part.id ? selectedNote.noteId : null}
                        onSelect={(noteId) => {
                          setSelectedNote(noteId ? { partId: part.id, noteId } : null)
                          if (noteId) {
                            setSelected(null)
                            focusPart(part.id)
                          }
                        }}
                        onChange={(notes) => {
                          focusPart(part.id)
                          update((x) => setPartNotes(x, part.id, notes))
                        }}
                        onSeek={(step) => (isActive && playState === 'playing' ? player.seek(step) : playPart(part.id, step))}
                        onAnnounce={announce}
                        onRefuse={(text) => showToast(text, false)}
                        playing={isActive && playState === 'playing'}
                        focusRequest={melodyFocus?.partId === part.id ? melodyFocus.n : undefined}
                      >
                        {(renderLane) => (
                          <SongGrid
                            ref={(api) => {
                              if (api) gridRefs.current.set(part.id, api)
                              else gridRefs.current.delete(part.id)
                            }}
                            song={playablePart(song, part)}
                            label={part.name.trim() || `Part ${i + 1}`}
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
                            onChangeChord={(ev) => setPicker({ mode: 'replace', partId: part.id, eventId: ev.id })}
                            onRemoveEvent={(ev) => removeEvent(part.id, ev)}
                            armedChordId={armedId}
                            onEmptyClick={(step) => {
                              // Always the same: place the picked-up chord, or find one for this beat.
                              focusPart(part.id)
                              setSelected(null)
                              if (armedId) place(part.id, armedId, step)
                              else setPicker({ mode: 'add', partId: part.id, step })
                            }}
                            onEmptyKey={(step) => {
                              focusPart(part.id)
                              setSelected(null)
                              if (armedId) place(part.id, armedId, step)
                              else setPicker({ mode: 'add', partId: part.id, step })
                            }}
                            onPlaceChord={(index, step) => {
                              const chord = song.palette[index]
                              if (chord) place(part.id, chord.id, step, false)
                              else announce(song.palette.length ? `Chords has ${song.palette.length} chord${song.palette.length === 1 ? '' : 's'}; there is no chord ${index + 1}` : 'This song has no chords yet. Press Enter to find one.')
                            }}
                            onAnnounce={announce}
                            onRefuse={(text) => showToast(text, false)}
                            onReplaceWith={(ev, index) => {
                              const chord = song.palette[index]
                              if (!chord) announce(`There is no chord ${index + 1} in Chords`)
                              else if (chord.id === ev.chordId) announce(`Already ${chord.name}`)
                              else replaceChord(part.id, ev.id, chord.id)
                            }}
                            onTouchEdit={() => setTouchLearned(true)}
                          renderLane={renderLane}
                          />
                        )}
                      </TabLane>
                    </PartSection>
                  </div>
                )
              })}
            </div>

            <button type="button" className="secondary add-part" onClick={addNewPart} disabled={!canAddPart} title={canAddPart ? undefined : `A song can have up to ${LIMITS.maxParts} parts`}>
              + Add part
            </button>
          </section>
        </>
      )}

      <TransportBar
        state={playState}
        partName={(view !== 'parts' ? 'Part: ' : '') + (activePart.name.trim() || `Part ${song.parts.indexOf(activePart) + 1}`)}
        compactHud={view !== 'parts'}
        loop={loop}
        metronome={metronome}
        canPlay={canPlay}
        chordsAt={chordsAt}
        countIn={countIn}
        onCountInChange={setCountIn}
        onPlay={playActive}
        onLoopChange={setLoop}
        onMetronomeChange={setMetronome}
        undoLabel={history.undoLabel}
        redoLabel={history.redoLabel}
        onUndo={undo}
        quiet={toast != null}
        onRedo={redo}
      />

      {pickerPart && picker?.mode === 'add' && (
        <ChordPickerDialog
          tuning={song.tuning}
          title={`Add a chord to ${pickerPart.name.trim() || `Part ${pickerPartIndex + 1}`}`}
          subtitle={describePosition(picker.step).replace(/^b/, 'B')}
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
      {replacing && (
        <ChordPickerDialog
          key={replacing.event.id}
          tuning={song.tuning}
          title={`Change ${replacing.name}`}
          subtitle={`${replacing.partName}, ${describePosition(replacing.event.start)}. Only this chord changes.`}
          initial={replacing.shape}
          submitLabel={(name) => `Use ${name}`}
          onSubmit={(chord) => {
            addAndReplace(replacing.partId, replacing.event.id, chord)
            setPicker(null)
          }}
          songChords={song.palette}
          excludeChordId={replacing.event.chordId}
          pickVerb="Use"
          onPickExisting={(chordId) => {
            replaceChord(replacing.partId, replacing.event.id, chordId)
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
          onRemove={() => {
            removeChord(editing.id)
            setPicker(null)
          }}
          removeLabel={editingUses ? `Remove from song (${editingUses} placement${editingUses === 1 ? '' : 's'})` : 'Remove from song'}
          onClose={() => setPicker(null)}
        />
      )}

      <p className="sr-only" aria-live="polite" key={announcement.n}>
        {announcement.text}
      </p>

      {toast && (
        <div className="editor-toast" role="status" key={toast.id}>
          <span>{toast.message}</span>
          {toast.undo && (
            <button type="button" className="link-button" onClick={undo}>
              Undo
            </button>
          )}
          <button type="button" className="toast-close link-button" aria-label="Dismiss" onClick={() => setToast(null)}>
            ×
          </button>
        </div>
      )}

      {chip && (
        <div className="palette-drag-chip" style={{ left: chip.x, top: chip.y, background: chordColor(chordIndex.get(chip.chordId) ?? 0) } as CSSProperties}>
          {song.palette.find((c) => c.id === chip.chordId)?.name}
        </div>
      )}
    </div>
  )
}

