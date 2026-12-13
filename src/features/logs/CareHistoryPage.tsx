import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import LoadError from '../../components/LoadError.tsx'
import { useLoad } from '../../lib/useLoad.ts'
import { getPet } from '../pets/petsApi.ts'
import { formatClock, logTitle } from './careLogs.ts'
import {
  HISTORY_PAGE,
  PERIODS,
  groupByDay,
  parsePeriod,
  parseType,
  periodSince,
  typeFilters,
  type TypeFilter,
} from './history.ts'
import { listPetHistory } from './logsApi.ts'
import { useQuickLog } from './quickLogContext.ts'
import { useMemberName } from './useCareData.ts'

function Chips({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: readonly { value: string; label: string }[]
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`min-h-11 rounded-full border px-3 text-sm font-medium ${
            value === o.value
              ? 'border-teal-700 dark:border-teal-500 bg-teal-700 text-white'
              : 'border-slate-300 text-slate-700'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

function HistoryList({
  petId,
  filters,
}: {
  petId: string
  filters: TypeFilter[]
}) {
  const [search, setSearch] = useSearchParams()
  const type = parseType(search.get('type'), filters)
  const period = parsePeriod(search.get('period'))
  const [pages, setPages] = useState(1)
  const { version } = useQuickLog()
  const nameOf = useMemberName()
  const now = new Date()

  const key = `history:${petId}:${type}:${period}:${pages}`
  const history = useLoad(
    key,
    () =>
      listPetHistory(petId, {
        type: type === 'all' ? null : type,
        since: periodSince(period, new Date()),
        limit: HISTORY_PAGE * pages,
      }),
    version,
  )

  function choose(name: 'type' | 'period', value: string) {
    const next = new URLSearchParams(search)
    next.set(name, value)
    setSearch(next, { replace: true })
    setPages(1)
  }

  const periodLabel = PERIODS.find((p) => p.value === period)!.label
  const typeLabel = filters.find((f) => f.value === type)!.label

  return (
    <>
      <div className="mt-4 space-y-2">
        <Chips
          label="Type of care"
          options={filters}
          value={type}
          onChange={(v) => choose('type', v)}
        />
        <Chips
          label="Period"
          options={PERIODS}
          value={period}
          onChange={(v) => choose('period', v)}
        />
      </div>

      <div className="mt-4">
        {history.status === 'loading' && (
          <p role="status" className="text-slate-500">
            Loading…
          </p>
        )}
        {history.status === 'error' && (
          <LoadError message={history.error} onRetry={history.reload} />
        )}
        {history.status === 'ready' && history.data.logs.length === 0 && (
          <p className="rounded-xl border border-dashed border-slate-300 p-4 text-center text-slate-600">
            {type === 'all' ? 'Nothing logged' : `No “${typeLabel}”`}{' '}
            {period === 'all' ? 'yet' : `in the last ${periodLabel}`}.
          </p>
        )}
        {history.status === 'ready' && history.data.logs.length > 0 && (
          <>
            <p role="status" className="sr-only">
              {history.data.logs.length}
              {history.data.more ? '+' : ''} entries
            </p>
            <div className="space-y-4">
              {groupByDay(history.data.logs, now).map((group) => (
                <section key={group.key} aria-label={group.label}>
                  <h2 className="text-sm font-semibold text-slate-700">
                    {group.label}
                  </h2>
                  <ul className="mt-1 divide-y divide-slate-100 rounded-xl border border-slate-200">
                    {group.logs.map((log) => {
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
                              className="shrink-0 text-sm text-slate-600 tabular-nums"
                            >
                              {formatClock(log.logged_at)}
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
                </section>
              ))}
            </div>
            {history.data.more && (
              <button
                type="button"
                onClick={() => setPages((n) => n + 1)}
                className="mt-4 min-h-12 w-full rounded-lg border border-slate-300 px-4 font-medium text-slate-800"
              >
                Show more
              </button>
            )}
          </>
        )}
      </div>
    </>
  )
}

/** /pets/:petId/history: a pet's full care log, filtered by type and period. */
export default function CareHistoryPage() {
  const { petId = '' } = useParams()
  const pet = useLoad(`pet:${petId}`, () => getPet(petId))

  return (
    <section>
      <Link
        to={`/pets/${petId}`}
        className="text-sm font-medium text-teal-700 dark:text-teal-300"
      >
        ← {pet.status === 'ready' && pet.data ? pet.data.name : 'Pet'}
      </Link>
      {pet.status === 'loading' && (
        <p role="status" className="mt-3 text-slate-500">
          Loading…
        </p>
      )}
      {pet.status === 'error' && (
        <div className="mt-3">
          <LoadError message={pet.error} onRetry={pet.reload} />
        </div>
      )}
      {pet.status === 'ready' && !pet.data && (
        <p className="mt-3 text-slate-600">
          This pet doesn't exist or has been removed.
        </p>
      )}
      {pet.status === 'ready' && pet.data && (
        <>
          <h1 className="mt-3 text-2xl font-semibold break-words">
            {pet.data.name}’s care history
          </h1>
          <HistoryList
            petId={pet.data.id}
            filters={typeFilters(pet.data.quick_logs)}
          />
        </>
      )}
    </section>
  )
}
