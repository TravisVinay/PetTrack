import { describe, expect, it, vi } from 'vitest'
import { checkConnection } from './checkConnection.ts'

describe('checkConnection', () => {
  it('calls the auth settings endpoint with the key and reports connected', async () => {
    const fetchFn = vi.fn().mockResolvedValue(new Response('{}'))

    const result = await checkConnection(
      'https://abc.supabase.co/',
      'key-123',
      fetchFn,
    )

    expect(result).toEqual({ status: 'connected' })
    expect(fetchFn).toHaveBeenCalledWith(
      'https://abc.supabase.co/auth/v1/settings',
      { headers: { apikey: 'key-123' } },
    )
  })

  it('reports rejected when the project refuses the key', async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValue(new Response('nope', { status: 401 }))

    const result = await checkConnection(
      'https://abc.supabase.co',
      'bad',
      fetchFn,
    )

    expect(result).toEqual({ status: 'rejected', detail: 'HTTP 401' })
  })

  it('reports unreachable when the request fails', async () => {
    const fetchFn = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))

    const result = await checkConnection(
      'https://abc.supabase.co',
      'k',
      fetchFn,
    )

    expect(result).toEqual({ status: 'unreachable', detail: 'Failed to fetch' })
  })
})
