/**
 * The message from whatever was thrown, or `fallback` if it has none.
 * Supabase database errors are plain objects with a `message`, not `Error`
 * instances, so checking `instanceof Error` alone would hide them.
 */
export function errorMessage(error: unknown, fallback: string): string {
  if (typeof error === 'string' && error.trim()) return error
  if (typeof error === 'object' && error !== null && 'message' in error) {
    const message = (error as { message: unknown }).message
    if (typeof message === 'string' && message.trim()) return message
  }
  return fallback
}
