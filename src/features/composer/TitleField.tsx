import { useLayoutEffect, useRef } from 'react'
import { LIMITS } from '../../songs'

interface Props {
  value: string
  onChange: (title: string) => void
}

/** A song title that wraps onto more lines instead of being cut off. Enter finishes editing. */
export function TitleField({ value, onChange }: Props) {
  const ref = useRef<HTMLTextAreaElement>(null)

  // Grow to fit the text (also when the window width changes the wrapping).
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const fit = () => {
      el.style.height = 'auto'
      el.style.height = `${el.scrollHeight}px`
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [value])

  return (
    <textarea
      ref={ref}
      className="title-input"
      aria-label="Song title"
      rows={1}
      value={value}
      maxLength={LIMITS.maxTitle}
      placeholder="Untitled song"
      spellCheck={false}
      // Titles are one line: pasted line breaks become spaces.
      onChange={(e) => onChange(e.target.value.replace(/\s*\n\s*/g, ' '))}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault()
          e.currentTarget.blur()
        }
      }}
    />
  )
}
