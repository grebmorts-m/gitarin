import { Link, NavLink, Outlet } from 'react-router-dom'
import './Layout.css'

export function Layout() {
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
          <NavLink to="/login">Log in</NavLink>
        </div>
      </header>
      <main className="content">
        <Outlet />
      </main>
    </div>
  )
}
