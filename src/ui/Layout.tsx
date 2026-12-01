import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { ErrorBoundary } from './ErrorBoundary'
import { useAuth } from '../auth/authContext'
import { ImportPrompt } from '../auth/ImportPrompt'
import './Layout.css'

export function Layout() {
  const { configured, user, signOut } = useAuth()
  const location = useLocation()

  return (
    <div className="layout">
      <header className="topbar">
        <Link to="/" className="brand">
          Gitar<span>in</span>
        </Link>
        <nav className="nav" aria-label="Main">
          <NavLink to="/analyzer">Chord analyzer</NavLink>
          <NavLink to="/songs">Songs</NavLink>
        </nav>
        <div className="topbar-right">
          {user ? (
            <>
              <NavLink to="/login" className="topbar-user" title="Your account">
                {user.username}
              </NavLink>
              <button type="button" className="link-button" onClick={() => void signOut()}>
                Log out
              </button>
            </>
          ) : configured ? (
            <NavLink to="/login">Log in</NavLink>
          ) : null}
        </div>
      </header>
      <main className="content">
        <ImportPrompt />
        <ErrorBoundary key={location.pathname}>
          <Outlet />
        </ErrorBoundary>
      </main>
    </div>
  )
}
