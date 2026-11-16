import { Navigate, Route, Routes } from 'react-router'
import AppLayout from './components/AppLayout.tsx'
import HealthPage from './features/health/HealthPage.tsx'
import PetsPage from './features/pets/PetsPage.tsx'
import SettingsPage from './features/settings/SettingsPage.tsx'
import TodayPage from './features/today/TodayPage.tsx'

export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<TodayPage />} />
        <Route path="pets" element={<PetsPage />} />
        <Route path="health" element={<HealthPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
