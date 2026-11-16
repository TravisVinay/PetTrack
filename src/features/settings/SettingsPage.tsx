import PlaceholderPage from '../../components/PlaceholderPage.tsx'
import AccountSection from './AccountSection.tsx'
import BackendStatus from './BackendStatus.tsx'

export default function SettingsPage() {
  return (
    <>
      <PlaceholderPage
        title="Settings"
        description="Your account, household and members."
      />
      <AccountSection />
      <BackendStatus />
    </>
  )
}
