import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

interface Props {
  username: string
  onSignOut: () => void
}

const initialOf = (username: string) => [...username.trim()][0]?.toUpperCase() ?? '?'

/** The signed-in user's initial in a circle; opens a small dialog to log out. */
export function AccountMenu({ username, onSignOut }: Props) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button type="button" className="avatar-button" aria-label={`Account: ${username}`} aria-haspopup="dialog" title={username} onClick={() => setOpen(true)}>
        {initialOf(username)}
      </button>
      {open && <AccountDialog username={username} onSignOut={onSignOut} onClose={() => setOpen(false)} />}
    </>
  )
}

function AccountDialog({ username, onSignOut, onClose }: Props & { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
  }, [])

  const close = () => ref.current?.close()

  return (
    <dialog
      ref={ref}
      className="account-dialog"
      aria-labelledby="account-dialog-title"
      onClose={onClose}
      // Keep page shortcuts (Space = play) out of the dialog.
      onKeyDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        // A click on the backdrop lands on the dialog element itself.
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="account-dialog-body">
        <span className="avatar-large" aria-hidden="true">
          {initialOf(username)}
        </span>
        <h2 id="account-dialog-title">{username}</h2>
        <p className="muted">
          You’re logged in. Your songs are saved to your account. <Link to="/login" onClick={close}>Account page</Link>
        </p>
        <div className="account-dialog-actions">
          <button type="button" className="secondary" onClick={close}>
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              close()
              onSignOut()
            }}
          >
            Log out
          </button>
        </div>
      </div>
    </dialog>
  )
}
