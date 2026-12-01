import { useState } from 'react'
import type { FormEvent } from 'react'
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
        <label className="field">
          <span>Password</span>
          <input
            type="password"
            name="password"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={mode === 'signup' ? MIN_PASSWORD : undefined}
          />
          {mode === 'signup' && <small className="muted">At least {MIN_PASSWORD} characters. There’s no password reset, so keep it somewhere safe.</small>}
        </label>
        {mode === 'signup' && (
          <label className="field">
            <span>Repeat password</span>
            <input type="password" name="confirm" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
          </label>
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
