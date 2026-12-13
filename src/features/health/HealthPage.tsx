import { Link } from 'react-router'
import AppointmentsSection from '../appointments/AppointmentsSection.tsx'
import ClinicSection from '../clinic/ClinicSection.tsx'

export default function HealthPage() {
  return (
    <section>
      <h1 className="text-2xl font-semibold">Health</h1>
      <p className="mt-1 text-slate-600">
        Your vet and your pets’ visits. Medications are on each pet’s page.
      </p>
      <Link
        to="/health/check"
        className="mt-4 flex min-h-14 flex-col justify-center rounded-xl border-2 border-red-700 dark:border-red-500 px-4 py-2 text-red-800"
      >
        <span className="text-lg font-bold">Something’s wrong?</span>
        <span className="text-sm text-slate-700">
          Check for emergency signs and get help fast.
        </span>
      </Link>
      <div className="mt-5">
        <ClinicSection />
      </div>
      <div className="mt-6">
        <AppointmentsSection />
      </div>
    </section>
  )
}
