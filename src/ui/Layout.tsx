import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { ErrorBoundary } from './ErrorBoundary'
import { useAuth } from '../auth/authContext'
import { ImportPrompt } from '../auth/ImportPrompt'
import { AccountMenu } from './AccountMenu'
import './Layout.css'

export function Layout() {
  const { configured, user, signOut } = useAuth()
  const location = useLocation()

  return (
    <div className="layout">
      <header className="topbar">
        <Link to="/" className="brand">
          Gitarin
        </Link>
        <nav className="nav" aria-label="Main">
          <NavLink to="/analyzer">Chord analyzer</NavLink>
          <NavLink to="/songs">Songs</NavLink>
          <NavLink to="/gear">Gear</NavLink>
        </nav>
        <div className="topbar-right">
          {user ? (
            <AccountMenu username={user.username} onSignOut={() => void signOut()} />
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
