import { describe, expect, it } from 'vitest'
import {
  describeExpiry,
  describeUses,
  inviteProblem,
  inviteUrl,
  isInviteActive,
  safeNextPath,
  type InviteRow,
} from './invites.ts'

const now = new Date('2026-11-28T12:00:00Z')

const invite: InviteRow = {
  id: 'i1',
  code: 'AbC123-_xyz9',
  created_at: '2026-11-28T10:00:00Z',
  expires_at: '2026-12-05T10:00:00Z',
  max_uses: 1,
  use_count: 0,
}

describe('inviteUrl', () => {
  it('builds a /join link on the current site', () => {
    expect(inviteUrl('https://pet-track.vercel.app', 'AbC123-_xyz9')).toBe(
      'https://pet-track.vercel.app/join/AbC123-_xyz9',
    )
  })

  it('copes with a trailing slash and escapes odd characters', () => {
    expect(inviteUrl('http://localhost:5173/', 'a b')).toBe(
      'http://localhost:5173/join/a%20b',
    )
  })
})

describe('isInviteActive', () => {
  it('is active before it expires and while it has uses left', () => {
    expect(isInviteActive(invite, now)).toBe(true)
    expect(
      isInviteActive({ ...invite, max_uses: null, use_count: 9 }, now),
    ).toBe(true)
  })

  it('is not active once expired', () => {
    expect(
      isInviteActive({ ...invite, expires_at: '2026-11-28T12:00:00Z' }, now),
    ).toBe(false)
  })

  it('is not active once used up', () => {
    expect(isInviteActive({ ...invite, use_count: 1 }, now)).toBe(false)
  })
})

describe('describeExpiry', () => {
  it('counts whole days, hours, or less', () => {
    expect(describeExpiry('2026-12-05T13:00:00Z', now)).toBe(
      'Expires in 7 days',
    )
    expect(describeExpiry('2026-11-29T13:00:00Z', now)).toBe('Expires in 1 day')
    expect(describeExpiry('2026-11-28T17:30:00Z', now)).toBe(
      'Expires in 5 hours',
    )
    expect(describeExpiry('2026-11-28T13:00:00Z', now)).toBe(
      'Expires in 1 hour',
    )
    expect(describeExpiry('2026-11-28T12:20:00Z', now)).toBe(
      'Expires in under an hour',
    )
  })

  it('says expired once the time has passed', () => {
    expect(describeExpiry('2026-11-28T12:00:00Z', now)).toBe('Expired')
    expect(describeExpiry('2026-11-01T00:00:00Z', now)).toBe('Expired')
  })
})

describe('describeUses', () => {
  it('names the kind of link and how often it was used', () => {
    expect(describeUses(invite)).toBe('One person')
    expect(describeUses({ ...invite, max_uses: null })).toBe(
      'Anyone with the link',
    )
    expect(describeUses({ ...invite, max_uses: null, use_count: 1 })).toBe(
      'Anyone with the link · used once',
    )
    expect(describeUses({ ...invite, max_uses: null, use_count: 3 })).toBe(
      'Anyone with the link · used 3 times',
    )
  })
})

describe('inviteProblem', () => {
  it('has no problem for a valid link or an existing member', () => {
    expect(inviteProblem('valid')).toBeNull()
    expect(inviteProblem('already_member')).toBeNull()
  })

  it('explains expired, used and unknown links', () => {
    expect(inviteProblem('expired')).toMatch(/expired/)
    expect(inviteProblem('used_up')).toMatch(/already been used/)
    expect(inviteProblem(null)).toMatch(/isn’t valid/)
  })
})

describe('safeNextPath', () => {
  it('keeps same-site paths', () => {
    expect(safeNextPath('/join/AbC123')).toBe('/join/AbC123')
    expect(safeNextPath('/pets/p1?tab=x')).toBe('/pets/p1?tab=x')
  })

  it('falls back to home for anything else', () => {
    for (const bad of [
      undefined,
      null,
      42,
      '',
      'join/abc',
      '//evil.example',
      '/\\evil.example',
      'https://evil.example/join/abc',
    ]) {
      expect(safeNextPath(bad)).toBe('/')
    }
  })
})
