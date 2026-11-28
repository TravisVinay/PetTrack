import PlaceholderPage from '../../components/PlaceholderPage.tsx'
import AccountSection from './AccountSection.tsx'
import BackendStatus from './BackendStatus.tsx'
import HouseholdSection from './HouseholdSection.tsx'
import InvitesSection from './InvitesSection.tsx'
import MembersSection from './MembersSection.tsx'

export default function SettingsPage() {
  return (
    <>
      <PlaceholderPage
        title="Settings"
        description="Your account, household and members."
      />
      <HouseholdSection />
      <MembersSection />
      <InvitesSection />
      <AccountSection />
      <BackendStatus />
    </>
  )
}
