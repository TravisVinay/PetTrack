export type ConnectionResult =
  | { status: 'connected' }
  | { status: 'rejected'; detail: string }
  | { status: 'unreachable'; detail: string }

/**
 * Asks the Supabase project's auth service for its public settings. This needs
 * no tables and no signed-in user, so it works on a brand-new project and proves
 * both that the URL is reachable and that the key is accepted.
 */
export async function checkConnection(
  url: string,
  anonKey: string,
  fetchFn: typeof fetch = fetch,
): Promise<ConnectionResult> {
  let response: Response
  try {
    response = await fetchFn(`${url.replace(/\/+$/, '')}/auth/v1/settings`, {
      headers: { apikey: anonKey },
    })
  } catch (error) {
    return {
      status: 'unreachable',
      detail: error instanceof Error ? error.message : String(error),
    }
  }

  if (response.ok) return { status: 'connected' }
  return { status: 'rejected', detail: `HTTP ${response.status}` }
}
