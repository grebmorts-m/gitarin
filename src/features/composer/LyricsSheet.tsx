import { useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { LIMITS } from '../../songs'
import { useLocalStorage } from '../../ui/useLocalStorage'
import './LyricsSheet.css'

interface Props {
  value: string
  /** `session` merges every change between entering edit mode and leaving it into one undo step. */
  onChange: (lyrics: string, session: number) => void
  /** Controls that lead the sheet's toolbar (the Parts/Lyrics switch). */
  leading?: ReactNode
  /** The sheet opened because the user switched to it: put the caret in an empty sheet right away. */
  autoFocus?: boolean
}

/** A line that is only `[Something]` names a section. */
const SECTION = /^\s*\[(.+)\]\s*$/

/** Text sizes for reading at a distance, in rem. Edit and read modes share the size, so nothing jumps. */
const SIZES = [1, 1.125, 1.25, 1.5, 1.75] as const
const isSizeIndex = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < SIZES.length

const nearLimit = Math.floor(LIMITS.maxLyrics * 0.9)
const fmt = (n: number) => n.toLocaleString('en-US')

interface Line {
  text: string
  /** Where the line starts in the lyrics, so a double-click can put the caret on it. */
  offset: number
  section: string | null
}

/**
 * The song's lyric sheet. Read mode lays the lyrics out to play from: [Section] lines become
 * headings, blank lines split stanzas, and on wide screens stanzas flow into two columns. Edit mode is
 * plain text that grows with what's written. An empty sheet opens straight in edit mode.
 */
export function LyricsSheet({ value, onChange, leading, autoFocus = false }: Props) {
  const [editing, setEditing] = useState(() => value.trim() === '')
  const [sizeIndex, setSizeIndex] = useLocalStorage('gitarin.lyrics.size', 1, isSizeIndex)
  const [notice, setNotice] = useState<string | null>(null)
  const session = useRef(0)
  const textRef = useRef<HTMLTextAreaElement>(null)
  const readRef = useRef<HTMLDivElement>(null)
  const modeRef = useRef<HTMLButtonElement>(null)
  /** Set when switching modes: where focus (and the caret) should go once the new mode renders. */
  const pending = useRef<{ caret?: number; keepTop?: number; focus: boolean } | null>(autoFocus && editing ? { focus: true } : null)

  const hasLyrics = value.trim() !== ''

  useLayoutEffect(() => {
    const el = textRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }, [value, editing, sizeIndex])

  useLayoutEffect(() => {
    const p = pending.current
    pending.current = null
    if (!p?.focus) return
    if (!editing) {
      // The sheet itself, not the Edit button: Space then plays and the arrow keys scroll.
      const target = readRef.current ?? modeRef.current
      target?.focus({ preventScroll: true })
      return
    }
    const el = textRef.current
    if (!el) return
    el.focus({ preventScroll: true })
    if (p.caret == null) return
    el.setSelectionRange(p.caret, p.caret)
    // Keep the double-clicked line where it was on screen.
    if (p.keepTop != null) {
      const lineHeight = parseFloat(getComputedStyle(el).lineHeight) || 24
      const row = value.slice(0, p.caret).split('\n').length - 1
      const y = el.getBoundingClientRect().top + parseFloat(getComputedStyle(el).paddingTop) + row * lineHeight
      window.scrollBy({ top: y - p.keepTop })
    }
  }, [editing, value])

  const startEditing = (caret?: number, keepTop?: number) => {
    session.current += 1
    pending.current = { focus: true, caret, keepTop }
    setNotice(null)
    setEditing(true)
  }

  const finishEditing = () => {
    pending.current = { focus: true }
    setNotice(null)
    setEditing(false)
  }

  const lines = splitLines(value)
  const size = SIZES[sizeIndex]
  const counter = value.length >= nearLimit ? `${fmt(value.length)} / ${fmt(LIMITS.maxLyrics)} characters` : null

  return (
    <section className={`lyrics ${editing ? 'is-editing' : 'is-reading'}`} style={{ '--lyrics-size': `${size}rem` } as CSSProperties}>
      <h2 className="sr-only">Lyrics</h2>
      <div className="lyrics-bar">
        {leading}
        <div className="lyrics-tools">
          <div className="lyrics-size" role="group" aria-label="Text size">
            <button type="button" className="secondary lyrics-tool" aria-label="Smaller text" title="Smaller text" disabled={sizeIndex === 0} onClick={() => setSizeIndex(sizeIndex - 1)}>
              <span aria-hidden="true" className="lyrics-size-glyph is-small">A</span>
            </button>
            <button type="button" className="secondary lyrics-tool" aria-label="Larger text" title="Larger text" disabled={sizeIndex === SIZES.length - 1} onClick={() => setSizeIndex(sizeIndex + 1)}>
              <span aria-hidden="true" className="lyrics-size-glyph">A</span>
            </button>
          </div>
          {editing ? (
            <button type="button" className="lyrics-mode" onClick={finishEditing} title="Done (Esc)">
              Done
            </button>
          ) : (
            <button type="button" className="secondary lyrics-mode" ref={modeRef} onClick={() => startEditing()} title={hasLyrics ? 'Edit lyrics (or double-click a line)' : undefined}>
              {hasLyrics ? 'Edit lyrics' : 'Write lyrics'}
            </button>
          )}
        </div>
      </div>

      {editing ? (
        <div className="lyrics-edit">
          <textarea
            ref={textRef}
            className="lyrics-text"
            aria-label="Lyrics text"
            aria-describedby="lyrics-hint"
            value={value}
            maxLength={LIMITS.maxLyrics}
            placeholder={'Write the lyrics here.\n\n[Verse]\nFirst line…'}
            onChange={(e) => onChange(e.target.value, session.current)}
            onPaste={(e) => {
              const el = e.currentTarget
              const room = LIMITS.maxLyrics - (el.value.length - (el.selectionEnd - el.selectionStart))
              if (e.clipboardData.getData('text').length > room) {
                setNotice(`The pasted text was cut off: lyrics can be up to ${fmt(LIMITS.maxLyrics)} characters.`)
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && !e.nativeEvent.isComposing) {
                e.preventDefault()
                e.nativeEvent.stopPropagation()
                finishEditing()
              }
            }}
          />
          <p className="lyrics-hint" id="lyrics-hint">
            {notice ?? counter ?? 'Put [Verse] or [Chorus] on a line of its own to start a section.'}
          </p>
          <p className="sr-only" role="status">
            {notice}
          </p>
        </div>
      ) : !hasLyrics ? (
        <p className="lyrics-empty">No lyrics yet.</p>
      ) : (
        <div
          ref={readRef}
          className="lyrics-read"
          tabIndex={-1}
          aria-label="Lyrics"
          onDoubleClick={(e) => {
            const line = (e.target as HTMLElement).closest<HTMLElement>('[data-offset]')
            window.getSelection()?.removeAllRanges()
            const offset = line ? Number(line.dataset.offset) : value.length
            startEditing(offset, line?.getBoundingClientRect().top)
          }}
        >
          {stanzas(lines).map((stanza, i) => (
            <div className="lyrics-stanza" key={i}>
              {stanza.map((line) =>
                line.section != null ? (
                  <h3 className="lyrics-section" key={line.offset} data-offset={line.offset} data-section="">
                    {line.section}
                  </h3>
                ) : (
                  <p className="lyrics-line" key={line.offset} data-offset={line.offset}>
                    {line.text}
                  </p>
                ),
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

function splitLines(text: string): Line[] {
  const out: Line[] = []
  let offset = 0
  for (const raw of text.split('\n')) {
    const section = SECTION.exec(raw)
    out.push({ text: raw.replace(/\s+$/, ''), offset, section: section ? section[1].trim() : null })
    offset += raw.length + 1
  }
  return out
}

/** Groups lines into stanzas at blank lines; a section heading also starts a new stanza. */
function stanzas(lines: Line[]): Line[][] {
  const out: Line[][] = []
  let current: Line[] = []
  const flush = () => {
    if (current.length) out.push(current)
    current = []
  }
  for (const line of lines) {
    if (line.text === '') flush()
    else {
      if (line.section != null) flush()
      current.push(line)
    }
  }
  flush()
  return out
}
