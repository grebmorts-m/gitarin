import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './ui/Layout'
import { AnalyzerPage } from './features/analyzer/AnalyzerPage'
import { SongsPage } from './features/composer/SongsPage'
import { SongEditorPage } from './features/composer/SongEditorPage'
import { LoginPage } from './auth/LoginPage'
import { LocalRepo } from './storage/LocalRepo'
import { SongStoreProvider } from './storage/SongStore'

// Guest mode for now; phase 6 switches to Supabase for logged-in users.
const localRepo = new LocalRepo()

export function App() {
  return (
    <SongStoreProvider repo={localRepo}>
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
    </SongStoreProvider>
  )
}
