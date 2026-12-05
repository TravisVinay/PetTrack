import { Link } from 'react-router'
import type { Reminder } from './reminders.ts'

const ICON: Record<Reminder['kind'], string> = {
  dose: '💊',
  appointment: '📅',
  bath: '🛁',
}

/** The reminders box at the top of Today; nothing at all when there are none. */
export default function Reminders({ items }: { items: Reminder[] }) {
  if (items.length === 0) return null

  return (
    <section aria-labelledby="reminders" className="mt-3">
      <h2 id="reminders" className="sr-only">
        Reminders
      </h2>
      <ul className="space-y-2">
        {items.map((r) => {
          const tone =
            r.level === 'now'
              ? 'border-amber-300 bg-amber-50 text-amber-950'
              : 'border-slate-200 bg-slate-50 text-slate-800'
          const content = (
            <>
              <span aria-hidden="true">{ICON[r.kind]}</span>
              <span className="min-w-0 flex-1 break-words">{r.text}</span>
              <span aria-hidden="true" className="text-slate-500">
                ›
              </span>
            </>
          )
          const className = `flex min-h-11 items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium ${tone}`
          return (
            <li key={r.id}>
              {/* Same-page anchors (e.g. the medications list) are plain links. */}
              {r.to.startsWith('#') ? (
                <a href={r.to} className={className}>
                  {content}
                </a>
              ) : (
                <Link to={r.to} className={className}>
                  {content}
                </Link>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
