import { useMemo } from 'react'
import type { ReactNode } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './ui/Layout'
import { AnalyzerPage } from './features/analyzer/AnalyzerPage'
import { SongsPage } from './features/composer/SongsPage'
import { SongEditorPage } from './features/composer/SongEditorPage'
import { LoginPage } from './auth/LoginPage'
import { AuthProvider } from './auth/AuthProvider'
import { useAuth } from './auth/authContext'
import { localRepo } from './storage/localRepoInstance'
import { SupabaseRepo } from './storage/SupabaseRepo'
import { SongStoreProvider } from './storage/SongStore'
import { supabase } from './storage/supabaseClient'
import { GearStoreProvider } from './storage/GearStore'
import { localGearRepo } from './storage/LocalGearRepo'
import { SupabaseGearRepo } from './storage/SupabaseGearRepo'
import { GearPage } from './features/gear/GearPage'
import { EquipmentList } from './features/gear/EquipmentList'
import { EquipmentEditor } from './features/gear/EquipmentEditor'
import { ComboList } from './features/gear/ComboList'
import { ComboEditor } from './features/gear/ComboEditor'

/** Gives logged-in users their account's songs and gear and guests the browser's; switching user starts fresh stores. */
function SongsForCurrentUser({ children }: { children: ReactNode }) {
  const { status, user } = useAuth()
  const userId = user?.id ?? null
  const repo = useMemo(() => (userId && supabase ? new SupabaseRepo(supabase, userId) : localRepo), [userId])
  const gearRepo = useMemo(() => (userId && supabase ? new SupabaseGearRepo(supabase, userId) : localGearRepo), [userId])
  if (status === 'loading') return <p className="app-loading">Loading…</p>
  return (
    <SongStoreProvider key={userId ?? 'guest'} repo={repo}>
      <GearStoreProvider key={userId ?? 'guest'} repo={gearRepo}>
        {children}
      </GearStoreProvider>
    </SongStoreProvider>
  )
}

export function App() {
  return (
    <AuthProvider client={supabase}>
      <SongsForCurrentUser>
        <HashRouter>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<Navigate to="/analyzer" replace />} />
              <Route path="analyzer" element={<AnalyzerPage />} />
              <Route path="songs" element={<SongsPage />} />
              <Route path="songs/:id" element={<SongEditorPage />} />
              <Route path="gear" element={<GearPage />}>
                <Route index element={<Navigate to="equipment" replace />} />
                <Route path="equipment" element={<EquipmentList />} />
                <Route path="combos" element={<ComboList />} />
              </Route>
              <Route path="gear/equipment/new" element={<EquipmentEditor />} />
              <Route path="gear/equipment/:id" element={<EquipmentEditor />} />
              <Route path="gear/combos/new" element={<ComboEditor />} />
              <Route path="gear/combos/:id" element={<ComboEditor />} />
              <Route path="login" element={<LoginPage />} />
              <Route path="*" element={<Navigate to="/analyzer" replace />} />
            </Route>
          </Routes>
        </HashRouter>
      </SongsForCurrentUser>
    </AuthProvider>
  )
}
