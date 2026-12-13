import { NavLink } from 'react-router'

const items = [
  {
    to: '/',
    label: 'Today',
    // sun
    icon: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 1v3M12 20v3M4.200 4.200l2.100 2.100M17.700 17.700l2.100 2.100M1 12h3M20 12h3M4.200 19.800l2.100-2.100M17.700 6.300l2.100-2.100',
  },
  {
    to: '/pets',
    label: 'Pets',
    // heart
    icon: 'M12 21s-8-5.200-8-11a4.500 4.500 0 0 1 8-2.800A4.500 4.500 0 0 1 20 10c0 5.800-8 11-8 11z',
  },
  {
    to: '/health',
    label: 'Health',
    // medical cross
    icon: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
  },
  {
    to: '/settings',
    label: 'Settings',
    // sliders
    icon: 'M4 6h10M18 6h2M4 12h2M10 12h10M4 18h10M18 18h2M16 4v4M8 10v4M16 16v4',
  },
]

export default function BottomNav() {
  return (
    <nav
      aria-label="Main"
      className="border-t border-slate-200 bg-surface pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="grid grid-cols-4">
        {items.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-medium ${
                  isActive
                    ? 'text-teal-700 dark:text-teal-300'
                    : 'text-slate-500'
                }`
              }
            >
              <svg
                viewBox="0 0 24 24"
                className="h-6 w-6"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d={item.icon} />
              </svg>
              {item.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
