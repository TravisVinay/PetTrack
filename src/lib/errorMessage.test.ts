import { describe, expect, it } from 'vitest'
import { errorMessage } from './errorMessage.ts'

describe('errorMessage', () => {
  it('reads the message of an Error', () => {
    expect(errorMessage(new Error('Network down'), 'Fallback')).toBe(
      'Network down',
    )
  })

  it('reads the message of a Supabase-style error object', () => {
    const error = {
      code: 'PGRST204',
      message: "Could not find the 'feedings' column of 'pets'",
      details: null,
    }

    expect(errorMessage(error, 'Fallback')).toBe(
      "Could not find the 'feedings' column of 'pets'",
    )
  })

  it('accepts a thrown string', () => {
    expect(errorMessage('Nope', 'Fallback')).toBe('Nope')
  })

  it.each([null, undefined, 42, {}, { message: '' }, { message: 7 }, '  '])(
    'uses the fallback for %j',
    (thrown) => {
      expect(errorMessage(thrown, 'Fallback')).toBe('Fallback')
    },
  )
})
