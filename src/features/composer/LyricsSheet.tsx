import { useLayoutEffect, useRef, useState } from 'react'
import { LIMITS } from '../../songs'
import './LyricsSheet.css'

interface Props {
  value: string
  onChange: (lyrics: string) => void
}

/** A line that is only `[Something]` names a section. */
const SECTION = /^\s*\[(.+)\]\s*$/

/**
 * The song's lyric sheet. Read mode lays the lyrics out to play from, with [Section] lines as
 * headings; edit mode is plain text that grows with what's written, so the page scrolls rather than the box.
 * An empty sheet opens straight in edit mode.
 */
export function LyricsSheet({ value, onChange }: Props) {
  const [editing, setEditing] = useState(() => value.trim() === '')
  const textRef = useRef<HTMLTextAreaElement>(null)
  const editRef = useRef<HTMLButtonElement>(null)
  // Focus follows a switch the user made, not the first render.
  const switched = useRef(false)

  useLayoutEffect(() => {
    const el = textRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }, [value, editing])

  useLayoutEffect(() => {
    if (!switched.current) return
    if (editing) textRef.current?.focus()
    else editRef.current?.focus()
  }, [editing])

  const switchTo = (next: boolean) => {
    switched.current = true
    setEditing(next)
  }

  const hasLyrics = value.trim() !== ''

  return (
    <section className={`lyrics ${editing ? 'is-editing' : ''}`} aria-label="Lyrics">
      <div className="lyrics-bar">
        {editing ? (
          <>
            <span className="lyrics-hint muted">Start a line with [Verse] or [Chorus] to mark sections.</span>
            <button type="button" className="lyrics-mode" onClick={() => switchTo(false)} disabled={!hasLyrics} title={hasLyrics ? 'Done (Esc)' : 'Write something first'}>
              Done
            </button>
          </>
        ) : (
          <button type="button" className="secondary lyrics-mode" ref={editRef} onClick={() => switchTo(true)}>
            Edit lyrics
          </button>
        )}
      </div>

      {editing ? (
        <textarea
          ref={textRef}
          className="lyrics-text"
          aria-label="Lyrics"
          value={value}
          maxLength={LIMITS.maxLyrics}
          placeholder={'Write the lyrics here.\n\n[Verse]\nFirst line…'}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && hasLyrics) {
              e.preventDefault()
              switchTo(false)
            }
          }}
        />
      ) : !hasLyrics ? (
        // Reachable when an undo empties the sheet while it's being read.
        <p className="muted lyrics-empty">No lyrics yet.</p>
      ) : (
        <div className="lyrics-read" onDoubleClick={() => switchTo(true)}>
          {splitStanzas(value).map((stanza, i) => (
            <div className="lyrics-stanza" key={i}>
              {stanza.map((line, j) => {
                const section = SECTION.exec(line)
                return section ? (
                  <h3 className="lyrics-section" key={j}>
                    {section[1].trim()}
                  </h3>
                ) : (
                  <p className="lyrics-line" key={j}>
                    {line}
                  </p>
                )
              })}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

/** Groups lines into stanzas at blank lines; a section heading also starts a new stanza. */
function splitStanzas(text: string): string[][] {
  const stanzas: string[][] = []
  let current: string[] = []
  const flush = () => {
    if (current.length) stanzas.push(current)
    current = []
  }
  for (const raw of text.replace(/\s+$/, '').split('\n')) {
    const line = raw.replace(/\s+$/, '')
    if (line === '') flush()
    else {
      if (SECTION.test(line)) flush()
      current.push(line)
    }
  }
  flush()
  return stanzas
}
