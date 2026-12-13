import { Link } from 'react-router'
import LoadError from '../../components/LoadError.tsx'
import { useLoad } from '../../lib/useLoad.ts'
import { formatLogTime, logTitle } from './careLogs.ts'
import { listRecentLogs } from './logsApi.ts'
import { useQuickLog } from './quickLogContext.ts'

type Props = {
  petId: string
  /** Turns a user id into a display name. */
  nameOf: (userId: string | null) => string
}

/** A pet's latest care logs: what, who and when. */
export default function RecentActivity({ petId, nameOf }: Props) {
  const { version } = useQuickLog()
  const logs = useLoad(`logs:${petId}`, () => listRecentLogs(petId), version)
  const now = new Date()

  return (
    <div>
      <h2 className="text-sm font-semibold text-slate-700">Recent activity</h2>

      {logs.status === 'loading' && (
        <p role="status" className="mt-2 text-sm text-slate-500">
          Loading…
        </p>
      )}

      {logs.status === 'error' && (
        <div className="mt-2">
          <LoadError message={logs.error} onRetry={logs.reload} />
        </div>
      )}

      {logs.status === 'ready' && logs.data.length === 0 && (
        <p className="mt-2 text-sm text-slate-600">
          Nothing logged yet. It shows up here as soon as someone checks
          something off.
        </p>
      )}

      {logs.status === 'ready' && logs.data.length > 0 && (
        <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200">
          {logs.data.map((log) => {
            const who = nameOf(log.logged_by)
            return (
              <li key={log.id} className="px-3 py-2.5">
                <p className="flex items-baseline justify-between gap-3">
                  <span className="font-medium">
                    {logTitle(log)}
                    {who && (
                      <span className="font-normal text-slate-600">
                        {' '}
                        by {who}
                      </span>
                    )}
                  </span>
                  <time
                    dateTime={log.logged_at}
                    className="shrink-0 text-sm text-slate-600"
                  >
                    {formatLogTime(log.logged_at, now)}
                  </time>
                </p>
                {log.note && (
                  <p className="mt-0.5 text-sm break-words text-slate-600">
                    {log.note}
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {logs.status === 'ready' && logs.data.length > 0 && (
        <Link
          to={`/pets/${petId}/history`}
          className="mt-1 flex min-h-11 items-center px-1 text-sm font-semibold text-teal-700 dark:text-teal-300"
        >
          See full history
        </Link>
      )}
    </div>
  )
}
