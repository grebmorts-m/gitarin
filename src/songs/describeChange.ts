import type { ChordEvent, MelodyNote, Song } from './types'

/**
 * Names an edit as a short verb phrase ("move G", "change tempo"), for undo labels:
 * "Undo move G", "Undid move G". Looks at what differs between the two songs.
 */
export function describeChange(before: Song, after: Song): string {
  const nameIn = (song: Song, chordId: string) => song.palette.find((c) => c.id === chordId)?.name ?? 'chord'
  const eventCount = (song: Song) => song.parts.reduce((n, p) => n + p.events.length, 0)

  if (before.title !== after.title) return 'rename song'
  if (before.bpm !== after.bpm) return 'change tempo'
  if ((before.mix?.chords ?? 100) !== (after.mix?.chords ?? 100)) return 'change chord volume'
  if ((before.mix?.melody ?? 100) !== (after.mix?.melody ?? 100)) return 'change melody volume'
  if ((before.lyrics ?? '') !== (after.lyrics ?? '')) return 'edit lyrics'
  if (JSON.stringify(before.gear ?? []) !== JSON.stringify(after.gear ?? [])) return 'change gear setup'
  if (JSON.stringify(before.tuning) !== JSON.stringify(after.tuning)) return 'change tuning'
  if (after.parts.length > before.parts.length) {
    // A copy sits right after its source, with the same bars and chords.
    const i = after.parts.findIndex((p) => !before.parts.some((b) => b.id === p.id))
    const src = before.parts[i - 1]
    const copy = after.parts[i]
    const same = (a: ChordEvent, b: ChordEvent) => a.chordId === b.chordId && a.start === b.start && a.length === b.length && a.strum === b.strum
    if (src && copy && src.bars === copy.bars && src.events.length > 0 && src.events.length === copy.events.length && src.events.every((e, k) => same(e, copy.events[k]))) {
      return `duplicate ${src.name.trim() || `part ${i}`}`
    }
    return 'add part'
  }
  if (after.parts.length < before.parts.length) return 'delete part'
  if (after.parts.some((p, i) => p.id !== before.parts[i].id)) return 'move part'

  const removed = before.palette.find((c) => !after.palette.some((a) => a.id === c.id))
  if (removed) {
    // A shape edit that merged into a twin drops a palette chord but keeps its placements.
    return eventCount(after) < eventCount(before) || !before.parts.some((p) => p.events.some((e) => e.chordId === removed.id))
      ? `remove ${removed.name}`
      : `edit ${removed.name}`
  }
  const edited = before.palette.find((c) => {
    const now = after.palette.find((a) => a.id === c.id)
    return now && (now.name !== c.name || now.frets.some((f, i) => f !== c.frets[i]))
  })
  if (edited) return `edit ${edited.name}`

  for (let i = 0; i < after.parts.length; i++) {
    const was = before.parts[i]
    const now = after.parts[i]
    if (was === now) continue
    if (was.name !== now.name) return 'rename part'
    if (was.bars !== now.bars) return 'change bar count'
    if (was.notes !== now.notes && was.events === now.events) return describeNotes(was.notes ?? [], now.notes ?? [])
    const added = now.events.filter((e) => !was.events.some((w) => w.id === e.id))
    const gone = was.events.filter((e) => !now.events.some((n) => n.id === e.id))
    if (added.length === 1 && gone.length === 0) return `add ${nameIn(after, added[0].chordId)}`
    if (gone.length === 1 && added.length === 0) return `remove ${nameIn(before, gone[0].chordId)}`
    const pairs = now.events
      .map((e) => [was.events.find((w) => w.id === e.id), e] as const)
      .filter((pair): pair is readonly [ChordEvent, ChordEvent] => pair[0] != null && pair[0] !== pair[1])
    if (added.length === 0 && gone.length === 0 && pairs.length === 1) {
      const [a, b] = pairs[0]
      const chord = nameIn(before, a.chordId)
      if (a.chordId !== b.chordId) return `replace ${chord} with ${nameIn(after, b.chordId)}`
      if (a.start !== b.start) return `move ${chord}`
      if (a.length !== b.length) return `resize ${chord}`
      if (a.strum !== b.strum) return `change strum of ${chord}`
    }
    return 'edit chords'
  }

  const fresh = after.palette.find((c) => !before.palette.some((b) => b.id === c.id))
  if (fresh) return `add chord ${fresh.name}`
  return 'edit'
}

/** Names a melody edit within one part. */
function describeNotes(was: MelodyNote[], now: MelodyNote[]): string {
  if (now.length === 0 && was.length > 1) return 'remove melody'
  const added = now.filter((n) => !was.some((w) => w.id === n.id))
  const gone = was.filter((w) => !now.some((n) => n.id === w.id))
  if (added.length === 1 && gone.length === 0) return 'add note'
  if (gone.length === 1 && added.length === 0) return 'remove note'
  const changed = now.flatMap((n) => {
    const w = was.find((x) => x.id === n.id)
    return w && w !== n ? [[w, n] as const] : []
  })
  if (added.length === 0 && gone.length === 0 && changed.length === 1) {
    const [a, b] = changed[0]
    if (a.start !== b.start || a.string !== b.string) return 'move note'
    if (a.fret !== b.fret) return 'change note'
    if (a.length !== b.length) return 'resize note'
  }
  return 'edit melody'
}
