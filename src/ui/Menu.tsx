import { useId, useRef } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'
import './Menu.css'

export interface MenuItem {
  label: string
  onSelect: () => void
  disabled?: boolean
  /** Shown under the label when the item is disabled, so the reason isn't hidden in a tooltip. */
  hint?: string
  danger?: boolean
}

interface Props {
  /** Accessible name of the trigger, e.g. "More for Verse". */
  label: string
  items: MenuItem[]
  children: ReactNode
  className?: string
}

/**
 * A button that opens a short list of actions. Uses the browser's popover layer, so it escapes
 * scrolling containers and closes on Esc or a click outside; placed under the button by hand.
 */
export function Menu({ label, items, children, className = '' }: Props) {
  const id = useId()
  const buttonRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  const place = () => {
    const b = buttonRef.current?.getBoundingClientRect()
    const m = menuRef.current
    if (!b || !m) return
    const w = m.offsetWidth
    const h = m.offsetHeight
    const left = Math.max(8, Math.min(b.right - w, window.innerWidth - w - 8))
    const below = b.bottom + 4
    const top = below + h > window.innerHeight - 8 ? Math.max(8, b.top - h - 4) : below
    m.style.left = `${left}px`
    m.style.top = `${top}px`
  }

  const enabled = () => [...(menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? [])]

  const onMenuKey = (e: KeyboardEvent) => {
    const list = enabled()
    const i = list.indexOf(document.activeElement as HTMLButtonElement)
    let next = -1
    if (e.key === 'ArrowDown') next = (i + 1) % list.length
    else if (e.key === 'ArrowUp') next = (i - 1 + list.length) % list.length
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = list.length - 1
    else if (e.key === 'Tab') {
      menuRef.current?.hidePopover()
      return
    } else return
    e.preventDefault()
    list[next]?.focus()
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={`menu-button ${className}`}
        aria-label={label}
        aria-haspopup="menu"
        popoverTarget={id}
        title={label}
      >
        {children}
      </button>
      <div
        ref={menuRef}
        id={id}
        popover="auto"
        role="menu"
        aria-label={label}
        className="menu"
        onKeyDown={onMenuKey}
        onToggle={(e) => {
          const open = (e.nativeEvent as ToggleEvent).newState === 'open'
          buttonRef.current?.setAttribute('aria-expanded', String(open))
          if (open) {
            place()
            enabled()[0]?.focus()
          }
        }}
      >
        {items.map((item) => (
          <button
            key={item.label}
            type="button"
            role="menuitem"
            className={`menu-item ${item.danger ? 'is-danger' : ''}`}
            disabled={item.disabled}
            onClick={() => {
              menuRef.current?.hidePopover()
              buttonRef.current?.focus()
              item.onSelect()
            }}
          >
            <span>{item.label}</span>
            {item.disabled && item.hint && <small className="muted">{item.hint}</small>}
          </button>
        ))}
      </div>
    </>
  )
}
