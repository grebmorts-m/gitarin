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

/** Gives logged-in users their account's songs and guests the browser's; switching user starts a fresh store. */
function SongsForCurrentUser({ children }: { children: ReactNode }) {
  const { status, user } = useAuth()
  const userId = user?.id ?? null
  const repo = useMemo(() => (userId && supabase ? new SupabaseRepo(supabase, userId) : localRepo), [userId])
  if (status === 'loading') return <p className="app-loading">Loading…</p>
  return (
    <SongStoreProvider key={userId ?? 'guest'} repo={repo}>
      {children}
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
              <Route path="login" element={<LoginPage />} />
              <Route path="*" element={<Navigate to="/analyzer" replace />} />
            </Route>
          </Routes>
        </HashRouter>
      </SongsForCurrentUser>
    </AuthProvider>
  )
}
