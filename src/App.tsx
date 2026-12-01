import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './ui/Layout'
import { AnalyzerPage } from './features/analyzer/AnalyzerPage'
import { SongsPage } from './features/composer/SongsPage'
import { LoginPage } from './auth/LoginPage'

export function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Navigate to="/analyzer" replace />} />
          <Route path="analyzer" element={<AnalyzerPage />} />
          <Route path="songs" element={<SongsPage />} />
          <Route path="login" element={<LoginPage />} />
          <Route path="*" element={<Navigate to="/analyzer" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  )
}
