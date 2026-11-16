import { useHousehold } from '../household/householdContext.ts'

export default function HouseholdSection() {
  const { household, role, displayName } = useHousehold()

  return (
    <div className="mt-6 rounded-lg border border-slate-200 p-3">
      <h2 className="text-sm font-semibold text-slate-700">Household</h2>
      <p className="mt-1 text-lg font-semibold break-words">{household.name}</p>
      <p className="text-sm text-slate-600">
        You're {role === 'owner' ? 'the owner' : 'a member'}, shown to others as{' '}
        <span className="font-medium">{displayName}</span>.
      </p>
    </div>
  )
}
