import { useSyncExternalStore } from 'react'
import {
  THEME_STORAGE_KEY,
  applyTheme,
  parseThemeSetting,
  resolveTheme,
  type ThemeSetting,
} from './theme.ts'

const DARK_QUERY = '(prefers-color-scheme: dark)'
const listeners = new Set<() => void>()

function systemDark() {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia(DARK_QUERY).matches
  )
}

function readStored(): ThemeSetting {
  try {
    return parseThemeSetting(localStorage.getItem(THEME_STORAGE_KEY))
  } catch {
    return 'system' // storage blocked (private mode, settings)
  }
}

let setting: ThemeSetting = readStored()

function apply() {
  applyTheme(resolveTheme(setting, systemDark()))
}

export function getThemeSetting(): ThemeSetting {
  return setting
}

export function setThemeSetting(next: ThemeSetting) {
  setting = next
  try {
    if (next === 'system') localStorage.removeItem(THEME_STORAGE_KEY)
    else localStorage.setItem(THEME_STORAGE_KEY, next)
  } catch {
    // Not saved, but still applied for this visit.
  }
  apply()
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useThemeSetting(): [ThemeSetting, (s: ThemeSetting) => void] {
  return [useSyncExternalStore(subscribe, getThemeSetting), setThemeSetting]
}

/** Apply the theme now and follow the phone's setting while on "system". Call once. */
export function startTheme() {
  apply()
  if (typeof window.matchMedia !== 'function') return
  window.matchMedia(DARK_QUERY).addEventListener('change', () => {
    if (setting === 'system') apply()
  })
}
