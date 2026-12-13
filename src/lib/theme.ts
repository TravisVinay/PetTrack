/**
 * Light / dark theme. The person's choice is kept per device in localStorage; "system"
 * follows the phone's setting. index.html has an inline copy of `resolveTheme` that runs
 * before first paint (theme.test.ts checks the two agree).
 */

export type ThemeSetting = 'system' | 'light' | 'dark'
export type Theme = 'light' | 'dark'

export const THEME_STORAGE_KEY = 'pettrack-theme'
export const THEME_SETTINGS: readonly ThemeSetting[] = [
  'system',
  'light',
  'dark',
]

/** A stored value, or anything else (missing, old, tampered) as "system". */
export function parseThemeSetting(
  raw: string | null | undefined,
): ThemeSetting {
  return raw === 'light' || raw === 'dark' ? raw : 'system'
}

export function resolveTheme(
  setting: ThemeSetting,
  systemDark: boolean,
): Theme {
  if (setting === 'system') return systemDark ? 'dark' : 'light'
  return setting
}

/** Put the theme on <html>: the `dark` class drives the styles, color-scheme the
 * browser's own controls (date pickers, scrollbars). */
export function applyTheme(
  theme: Theme,
  root: HTMLElement = document.documentElement,
) {
  root.classList.toggle('dark', theme === 'dark')
  root.style.colorScheme = theme
}
