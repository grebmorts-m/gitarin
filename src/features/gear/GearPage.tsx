import { NavLink, Outlet } from 'react-router-dom'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/authContext'
import { useGearStore } from '../../storage/gearStoreContext'
import { usePageTitle } from '../../ui/usePageTitle'
import './GearPage.css'

/** The Gear page: an Equipment tab and a Combos tab, each with its own address. */
export function GearPage() {
  usePageTitle('Gear')
  const { configured, user } = useAuth()
  const { saveError } = useGearStore()

  return (
    <section className="gear">
      <h1 className="gear-title">Gear</h1>
      <p className="muted gear-note">
        A notebook for your real rig: the gear you own and the settings you've used. It doesn't change how songs sound.{' '}
        {user ? (
          <>Saved to your account.</>
        ) : configured ? (
          <>
            Saved in this browser. <Link to="/login">Log in</Link> to keep it in your account.
          </>
        ) : (
          <>Saved in this browser.</>
        )}
      </p>
      <nav className="gear-tabs" aria-label="Gear">
        <NavLink to="/gear/equipment">Equipment</NavLink>
        <NavLink to="/gear/combos">Combos</NavLink>
      </nav>
      {saveError && (
        <p className="error" role="alert">
          Couldn't save your gear: {saveError}
        </p>
      )}
      <Outlet />
    </section>
  )
}

/** Shared loading and error states for gear views. Returns null when the library is ready. */
export function GearStatus() {
  const { status, loadError } = useGearStore()
  if (status === 'loading') return <p className="muted">Loading your gear…</p>
  if (status !== 'error') return null
  // The API can't see the gear table: the migration hasn't run in this Supabase project (or its schema cache is stale).
  if (loadError && /gear_libraries|schema cache/i.test(loadError))
    return (
      <p className="error" role="alert">
        The gear table isn't set up in this app's Supabase project yet. Run <code>supabase/migrations/0004_gear.sql</code> in that project's SQL
        editor (if the table already exists, run <code>notify pgrst, 'reload schema';</code> instead), then reload this page.
      </p>
    )
  return (
    <p className="error" role="alert">
      Couldn't load your gear{loadError ? ` (${loadError})` : ''}. Try reloading the page.
    </p>
  )
}
