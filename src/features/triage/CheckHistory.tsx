import { useContext } from 'react'
import { Link } from 'react-router'
import LoadError from '../../components/LoadError.tsx'
import { useLoad } from '../../lib/useLoad.ts'
import { formatLogTime } from '../logs/careLogs.ts'
import { QuickLogContext } from '../logs/quickLogContext.ts'
import {
  URGENCY_INFO,
  checkSummary,
  mergeHistory,
  urgencyOf,
} from './checkHistory.ts'
import { pendingChecks } from './pendingChecks.ts'
import { listSymptomChecks } from './symptomChecksApi.ts'

/** A pet's past symptom checks, newest first, on the pet's page. */
export default function CheckHistory({ petId }: { petId: string }) {
  const version = useContext(QuickLogContext)?.version ?? 0
  const saved = useLoad(
    `symptom-checks:${petId}`,
    () => listSymptomChecks(petId),
    version,
  )
  const now = new Date()
  const checks =
    saved.status === 'ready'
      ? mergeHistory(saved.data, pendingChecks(), petId)
      : // Offline: at least show what's waiting on this phone.
        mergeHistory([], pendingChecks(), petId)

  return (
    <div>
      <h2 className="mb-2 text-sm font-semibold text-slate-700">
        Health checks
      </h2>
      {saved.status === 'loading' && checks.length === 0 && (
        <p role="status" className="text-sm text-slate-500">
          Loading…
        </p>
      )}
      {saved.status === 'error' && (
        <LoadError message={saved.error} onRetry={saved.reload} />
      )}
      {saved.status === 'ready' && checks.length === 0 && (
        <p className="rounded-xl border border-dashed border-slate-300 p-3 text-sm text-slate-600">
          No health checks yet. Use “Something’s wrong?” when you’re worried.
        </p>
      )}
      {checks.length > 0 && (
        <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
          {checks.map((check) => {
            const info = URGENCY_INFO[urgencyOf(check.urgency)]
            return (
              <li key={check.id}>
                <Link
                  to={`/health/check/result?check=${check.id}`}
                  className="flex min-h-14 items-center gap-3 px-3 py-2.5"
                >
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${info.badge}`}
                  >
                    {info.label}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm break-words">
                      {checkSummary(check)}
                    </span>
                    <span className="block text-xs text-slate-500">
                      {formatLogTime(check.created_at, now)}
                      {check.pending && ' · Not synced yet'}
                    </span>
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
