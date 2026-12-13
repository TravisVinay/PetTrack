import PlaceholderPage from '../../components/PlaceholderPage.tsx'
import NotificationsSection from '../notifications/NotificationsSection.tsx'
import AccountSection from './AccountSection.tsx'
import AppearanceSection from './AppearanceSection.tsx'
import BackendStatus from './BackendStatus.tsx'
import HouseholdSection from './HouseholdSection.tsx'
import InvitesSection from './InvitesSection.tsx'
import MembersSection from './MembersSection.tsx'

export default function SettingsPage() {
  return (
    <>
      <PlaceholderPage
        title="Settings"
        description="Your account, household, members, notifications and appearance."
      />
      <HouseholdSection />
      <MembersSection />
      <InvitesSection />
      <NotificationsSection />
      <AppearanceSection />
      <AccountSection />
      <BackendStatus />
    </>
  )
}
