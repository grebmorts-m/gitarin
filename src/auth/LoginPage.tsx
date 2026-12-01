import { useId, useState } from 'react'
import type { FormEvent, InputHTMLAttributes } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from './authContext'
import { MIN_PASSWORD, USERNAME_RULES } from './username'
import { usePageTitle } from '../ui/usePageTitle'
import './LoginPage.css'

type Mode = 'login' | 'signup'

export function LoginPage() {
  const { configured, user, signIn, signUp, signOut } = useAuth()
  const navigate = useNavigate()
  const [mode, setMode] = useState<Mode>('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const passwordId = useId()
  const confirmId = useId()
  usePageTitle(user ? 'Your account' : mode === 'login' ? 'Log in' : 'Create account')

  if (!configured) {
    return (
      <section className="auth">
        <h1>Accounts</h1>
        <div className="panel">
          <p>Accounts aren’t switched on for this site yet.</p>
          <p className="muted">
            Everything works without one: your songs are saved in this browser. <Link to="/songs">Go to your songs</Link>
          </p>
        </div>
      </section>
    )
  }

  if (user) {
    return (
      <section className="auth">
        <h1>Your account</h1>
        <div className="panel auth-card">
          <p>
            You’re logged in as <strong>{user.username}</strong>. Your songs are saved to your account, so they’re there on any device.
          </p>
          <div className="auth-actions">
            <button type="button" onClick={() => navigate('/songs')}>
              Go to your songs
            </button>
            <button type="button" className="secondary" onClick={() => void signOut()}>
              Log out
            </button>
          </div>
        </div>
      </section>
    )
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (mode === 'signup' && password !== confirm) {
      setError('The passwords don’t match.')
      return
    }
    setBusy(true)
    setError(null)
    const err = mode === 'login' ? await signIn(username, password) : await signUp(username, password)
    setBusy(false)
    if (err) setError(err)
    else navigate('/songs')
  }

  const switchMode = (next: Mode) => {
    setMode(next)
    setError(null)
    setConfirm('')
  }

  return (
    <section className="auth">
      <h1>{mode === 'login' ? 'Log in' : 'Create an account'}</h1>
      <p className="muted auth-intro">
        An account keeps your songs safe and on every device. You can also{' '}
        <Link to="/analyzer">use Gitarin without one</Link>: songs then stay in this browser.
      </p>

      <div className="auth-tabs" role="tablist" aria-label="Log in or sign up">
        <button type="button" role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'is-active' : ''} onClick={() => switchMode('login')}>
          Log in
        </button>
        <button type="button" role="tab" aria-selected={mode === 'signup'} className={mode === 'signup' ? 'is-active' : ''} onClick={() => switchMode('signup')}>
          Create account
        </button>
      </div>

      <form className="panel auth-card" onSubmit={(e) => void submit(e)} noValidate>
        <label className="field">
          <span>Username</span>
          <input
            type="text"
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
          {mode === 'signup' && <small className="muted">{USERNAME_RULES} Not case-sensitive.</small>}
        </label>
        <div className="field">
          <label htmlFor={passwordId}>Password</label>
          <PasswordInput
            id={passwordId}
            revealable
            name="password"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={mode === 'signup' ? MIN_PASSWORD : undefined}
          />
          {mode === 'signup' && <small className="muted">At least {MIN_PASSWORD} characters. There’s no password reset, so keep it somewhere safe.</small>}
        </div>
        {mode === 'signup' && (
          <div className="field">
            <label htmlFor={confirmId}>Repeat password</label>
            <PasswordInput id={confirmId} revealable name="confirm" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
          </div>
        )}

        {error && (
          <p className="error auth-error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" disabled={busy}>
          {busy ? 'One moment…' : mode === 'login' ? 'Log in' : 'Create account'}
        </button>
      </form>
    </section>
  )
}

type PasswordInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & { revealable?: boolean }

function PasswordInput({ revealable = false, ...props }: PasswordInputProps) {
  const [shown, setShown] = useState(false)
  const visible = revealable && shown
  return (
    <div className={revealable ? 'password-input is-revealable' : 'password-input'}>
      <input {...props} type={visible ? 'text' : 'password'} />
      {revealable && (
        <button type="button" className="password-toggle" onClick={() => setShown((v) => !v)} aria-label={visible ? 'Hide password' : 'Show password'} aria-pressed={visible} title={visible ? 'Hide password' : 'Show password'}>
          {visible ? <EyeOffIcon /> : <EyeIcon />}
        </button>
      )}
    </div>
  )
}

function EyeIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

function EyeOffIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10.6 5.1A10.9 10.9 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.2M6.6 6.6C3.7 8.5 2 12 2 12s3.5 7 10 7c1.9 0 3.6-.6 5-1.4" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
      <path d="M2 2l20 20" />
    </svg>
  )
}
