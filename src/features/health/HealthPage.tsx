import AppointmentsSection from '../appointments/AppointmentsSection.tsx'
import ClinicSection from '../clinic/ClinicSection.tsx'

export default function HealthPage() {
  return (
    <section>
      <h1 className="text-2xl font-semibold">Health</h1>
      <p className="mt-1 text-slate-600">
        Your vet and your pets’ visits. Medications are on each pet’s page.
      </p>
      <div className="mt-5">
        <ClinicSection />
      </div>
      <div className="mt-6">
        <AppointmentsSection />
      </div>
    </section>
  )
}
