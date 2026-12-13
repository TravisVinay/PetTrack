import { Outlet } from 'react-router'
import QuickLogProvider from '../features/logs/QuickLogProvider.tsx'
import { useSendPendingChecks } from '../features/triage/useSendPendingChecks.ts'
import BottomNav from './BottomNav.tsx'
import { usePageChange } from './usePageChange.ts'

export default function AppLayout() {
  // Symptom checks saved while offline are sent once there's a connection.
  useSendPendingChecks()
  const main = usePageChange()

  return (
    <div className="mx-auto flex h-full max-w-md flex-col bg-surface shadow-sm">
      <header className="flex items-center gap-2 bg-teal-700 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 text-white">
        <img src="/favicon.svg" alt="" className="h-7 w-7" />
        <span className="text-lg font-semibold">PetTrack</span>
      </header>
      {/* The Undo bar appears between the page and the bottom nav. */}
      <QuickLogProvider after={<BottomNav />}>
        <main ref={main} className="flex-1 overflow-y-auto px-4 py-4">
          <Outlet />
        </main>
      </QuickLogProvider>
    </div>
  )
}
