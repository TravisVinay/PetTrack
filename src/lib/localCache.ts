/**
 * A tiny wrapper around localStorage for data the app must have even with a
 * bad connection (e.g. the vet's phone number on the emergency screen).
 *
 * Storage can be missing or throw (private mode, full, blocked), so every
 * call is wrapped and failures are treated as "nothing cached".
 */

const PREFIX = 'pettrack:'

export function readCache<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(PREFIX + key)
    return raw === null ? null : (JSON.parse(raw) as T)
  } catch {
    return null
  }
}

export function writeCache(key: string, value: unknown): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value))
  } catch {
    // Not cached; the app still works online.
  }
}

export function removeCache(key: string): void {
  try {
    localStorage.removeItem(PREFIX + key)
  } catch {
    // Nothing to do.
  }
}
