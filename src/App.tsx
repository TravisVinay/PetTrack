import { Navigate, Route, Routes } from 'react-router'
import AppLayout from './components/AppLayout.tsx'
import AppointmentFormPage from './features/appointments/AppointmentFormPage.tsx'
import AuthProvider from './features/auth/AuthProvider.tsx'
import CareHistoryPage from './features/logs/CareHistoryPage.tsx'
import RequireAuth from './features/auth/RequireAuth.tsx'
import SignInPage from './features/auth/SignInPage.tsx'
import HouseholdGate from './features/household/HouseholdGate.tsx'
import JoinHouseholdPage from './features/household/JoinHouseholdPage.tsx'
import HealthPage from './features/health/HealthPage.tsx'
import MedicationFormPage from './features/medications/MedicationFormPage.tsx'
import PetDetailPage from './features/pets/PetDetailPage.tsx'
import PetFormPage from './features/pets/PetFormPage.tsx'
import PetsPage from './features/pets/PetsPage.tsx'
import SettingsPage from './features/settings/SettingsPage.tsx'
import PhotoViewerPage from './features/photos/PhotoViewerPage.tsx'
import TodayPage from './features/today/TodayPage.tsx'
import TriageResultPage from './features/triage/TriageResultPage.tsx'
import EmergencyPage from './features/triage/EmergencyPage.tsx'
import SymptomCheckPage from './features/triage/SymptomCheckPage.tsx'

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="sign-in" element={<SignInPage />} />
        <Route element={<RequireAuth />}>
          {/* Outside HouseholdGate: people joining have no household yet. */}
          <Route path="join/:code" element={<JoinHouseholdPage />} />
          <Route element={<HouseholdGate />}>
            {/* Full screen, so outside the app's header and bottom nav. */}
            <Route
              path="pets/:petId/photos/:photoId"
              element={<PhotoViewerPage />}
            />
            <Route element={<AppLayout />}>
              <Route index element={<TodayPage />} />
              <Route path="pets" element={<PetsPage />} />
              <Route path="pets/new" element={<PetFormPage />} />
              <Route path="pets/:petId" element={<PetDetailPage />} />
              <Route path="pets/:petId/edit" element={<PetFormPage />} />
              <Route path="pets/:petId/history" element={<CareHistoryPage />} />
              <Route
                path="pets/:petId/medications/new"
                element={<MedicationFormPage />}
              />
              <Route
                path="pets/:petId/medications/:medicationId/edit"
                element={<MedicationFormPage />}
              />
              <Route path="health" element={<HealthPage />} />
              <Route path="health/check" element={<SymptomCheckPage />} />
              <Route
                path="health/check/emergency"
                element={<EmergencyPage />}
              />
              <Route
                path="health/check/result"
                element={<TriageResultPage />}
              />
              <Route
                path="health/appointments/new"
                element={<AppointmentFormPage />}
              />
              <Route
                path="health/appointments/:appointmentId/edit"
                element={<AppointmentFormPage />}
              />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Route>
        </Route>
      </Routes>
    </AuthProvider>
  )
}
