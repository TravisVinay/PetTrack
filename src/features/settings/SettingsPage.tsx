import PlaceholderPage from '../../components/PlaceholderPage.tsx'
import AccountSection from './AccountSection.tsx'
import BackendStatus from './BackendStatus.tsx'
import HouseholdSection from './HouseholdSection.tsx'

export default function SettingsPage() {
  return (
    <>
      <PlaceholderPage
        title="Settings"
        description="Your account, household and members."
      />
      <HouseholdSection />
      <AccountSection />
      <BackendStatus />
    </>
  )
}
