import { THEME_SETTINGS, type ThemeSetting } from '../../lib/theme.ts'
import { useThemeSetting } from '../../lib/themeStore.ts'

const LABELS: Record<ThemeSetting, string> = {
  system: 'System',
  light: 'Light',
  dark: 'Dark',
}

/** Light / dark theme for this device. */
export default function AppearanceSection() {
  const [setting, setSetting] = useThemeSetting()

  return (
    <div className="mt-6 rounded-lg border border-slate-200 p-3">
      <fieldset>
        <legend className="text-sm font-semibold text-slate-700">
          Appearance
        </legend>
        <p className="mt-1 text-sm text-slate-600">
          System matches your phone’s light or dark setting. Saved on this
          device.
        </p>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {THEME_SETTINGS.map((value) => (
            <label
              key={value}
              className="flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-slate-300 px-2 text-sm font-medium has-checked:border-teal-700 has-checked:bg-teal-50 has-checked:text-teal-900 has-focus-visible:ring-2 has-focus-visible:ring-teal-600/40 dark:has-checked:border-teal-500"
            >
              <input
                type="radio"
                name="theme"
                value={value}
                className="sr-only"
                checked={setting === value}
                onChange={() => setSetting(value)}
              />
              {LABELS[value]}
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  )
}
