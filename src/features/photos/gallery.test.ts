import { describe, expect, it } from 'vitest'
import {
  MAX_PER_UPLOAD,
  MIN_URL_LIFE_MS,
  afterDelete,
  photoPosition,
  pickImages,
  reuseSignedUrl,
  uploadProblem,
} from './gallery.ts'

const file = (type: string) => ({ type })
const list = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]

describe('pickImages', () => {
  it('keeps images and counts other files', () => {
    const picked = pickImages([
      file('image/jpeg'),
      file('application/pdf'),
      file('image/heic'),
    ])
    expect(picked.images).toHaveLength(2)
    expect(picked.skippedNonImages).toBe(1)
    expect(picked.overLimit).toBe(0)
  })

  it('takes at most MAX_PER_UPLOAD images', () => {
    const many = Array.from({ length: MAX_PER_UPLOAD + 3 }, () =>
      file('image/png'),
    )
    const picked = pickImages(many)
    expect(picked.images).toHaveLength(MAX_PER_UPLOAD)
    expect(picked.overLimit).toBe(3)
  })

  it('handles an empty pick', () => {
    expect(pickImages([])).toEqual({
      images: [],
      skippedNonImages: 0,
      overLimit: 0,
    })
  })
})

describe('uploadProblem', () => {
  it('says nothing when everything uploaded', () => {
    expect(
      uploadProblem({ failed: 0, skippedNonImages: 0, overLimit: 0 }),
    ).toBeNull()
  })

  it('counts failures, skipped files and photos over the limit', () => {
    expect(
      uploadProblem({ failed: 1, skippedNonImages: 0, overLimit: 0 }),
    ).toBe('1 photo couldn’t be uploaded.')
    expect(
      uploadProblem({ failed: 2, skippedNonImages: 1, overLimit: 0 }),
    ).toBe(
      '2 photos couldn’t be uploaded. 1 file wasn’t a photo and was skipped.',
    )
    expect(
      uploadProblem({ failed: 0, skippedNonImages: 3, overLimit: 5 }),
    ).toBe(
      `3 files weren’t photos and were skipped. Only ${MAX_PER_UPLOAD} photos can be added at once; 5 photos left out.`,
    )
  })
})

describe('photoPosition', () => {
  it('finds the photo and its neighbours', () => {
    expect(photoPosition(list, 'a')).toEqual({
      index: 0,
      prev: null,
      next: { id: 'b' },
    })
    expect(photoPosition(list, 'b')).toEqual({
      index: 1,
      prev: { id: 'a' },
      next: { id: 'c' },
    })
    expect(photoPosition(list, 'c')).toEqual({
      index: 2,
      prev: { id: 'b' },
      next: null,
    })
  })

  it('returns null for a photo that is gone', () => {
    expect(photoPosition(list, 'zzz')).toBeNull()
  })
})

describe('afterDelete', () => {
  it('goes to the next photo, else the previous, else nowhere', () => {
    expect(afterDelete(list, 'a')).toEqual({ id: 'b' })
    expect(afterDelete(list, 'c')).toEqual({ id: 'b' })
    expect(afterDelete([{ id: 'a' }], 'a')).toBeNull()
    expect(afterDelete(list, 'zzz')).toBeNull()
  })
})

describe('reuseSignedUrl', () => {
  const now = 1_000_000_000
  it('reuses a link with enough time left', () => {
    expect(
      reuseSignedUrl({ url: 'u', expiresAt: now + MIN_URL_LIFE_MS }, now),
    ).toBe('u')
  })
  it('refuses a link about to expire, or none', () => {
    expect(
      reuseSignedUrl({ url: 'u', expiresAt: now + MIN_URL_LIFE_MS - 1 }, now),
    ).toBeNull()
    expect(reuseSignedUrl(undefined, now)).toBeNull()
  })
})
