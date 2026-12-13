import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import PhotoGallery from './PhotoGallery.tsx'
import PhotoViewerPage from './PhotoViewerPage.tsx'
import type { GalleryPhoto } from './photosApi.ts'

const db = vi.hoisted(() => ({ photos: [] as GalleryPhoto[] }))
const api = vi.hoisted(() => ({
  listPhotos: vi.fn(async () => db.photos),
  addPhoto: vi.fn(async () => {}),
  deletePhoto: vi.fn(async (photo: { id: string }) => {
    db.photos = db.photos.filter((p) => p.id !== photo.id)
  }),
  setAsProfilePhoto: vi.fn(async () => {}),
}))
vi.mock('./photosApi.ts', () => api)

const pet = {
  id: 'p1',
  household_id: 'h1',
  name: 'Rex',
  photo_path: null,
}
vi.mock('../pets/petsApi.ts', () => ({ getPet: vi.fn(async () => pet) }))

function photo(
  id: string,
  url: string | null = `https://img/${id}.jpg`,
): GalleryPhoto {
  return {
    id,
    pet_id: 'p1',
    path: `h1/p1/gallery/${id}.jpg`,
    created_at: '2026-12-01T10:00:00Z',
    uploaded_by: 'u1',
    url,
  }
}

const jpeg = (name: string) => new File(['x'], name, { type: 'image/jpeg' })

beforeEach(() => {
  db.photos = []
  vi.clearAllMocks()
})

describe('PhotoGallery', () => {
  function renderGallery() {
    render(
      <MemoryRouter>
        <PhotoGallery pet={pet} />
      </MemoryRouter>,
    )
  }

  it('shows an empty state', async () => {
    renderGallery()
    expect(await screen.findByText(/No photos yet/)).toBeInTheDocument()
  })

  it('uploads several photos, one at a time, and shows them', async () => {
    renderGallery()
    await screen.findByText(/No photos yet/)
    api.addPhoto.mockImplementation(async () => {
      db.photos = [photo(`n${db.photos.length}`), ...db.photos]
    })

    await userEvent.upload(screen.getByLabelText('Add photos'), [
      jpeg('a.jpg'),
      jpeg('b.jpg'),
    ])

    expect(api.addPhoto).toHaveBeenCalledTimes(2)
    expect(api.addPhoto).toHaveBeenCalledWith(pet, expect.any(File))
    const links = await screen.findAllByRole('link')
    expect(links).toHaveLength(2)
    expect(links[0]).toHaveAttribute('href', '/pets/p1/photos/n1')
    expect(within(links[0]).getByRole('img')).toHaveAccessibleName(
      'Photo 1 of Rex',
    )
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('says how many photos failed, and keeps the rest', async () => {
    renderGallery()
    await screen.findByText(/No photos yet/)
    api.addPhoto
      .mockImplementationOnce(async () => {
        db.photos = [photo('ok')]
      })
      .mockRejectedValueOnce(new Error('Network down'))

    await userEvent.upload(screen.getByLabelText('Add photos'), [
      jpeg('a.jpg'),
      jpeg('b.jpg'),
    ])

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '1 photo couldn’t be uploaded.',
    )
    expect(await screen.findAllByRole('link')).toHaveLength(1)
  })

  it('shows nine photos, then all of them', async () => {
    db.photos = Array.from({ length: 11 }, (_, i) => photo(`p${i}`))
    renderGallery()
    expect(await screen.findAllByRole('link')).toHaveLength(9)
    await userEvent.click(
      screen.getByRole('button', { name: 'Show all 11 photos' }),
    )
    expect(screen.getAllByRole('link')).toHaveLength(11)
  })

  it('shows a placeholder when a photo link fails', async () => {
    db.photos = [photo('a', null)]
    renderGallery()
    expect(
      await screen.findByText('Photo 1 (couldn’t load)'),
    ).toBeInTheDocument()
  })
})

describe('PhotoViewerPage', () => {
  function renderViewer(photoId: string) {
    render(
      <MemoryRouter initialEntries={[`/pets/p1/photos/${photoId}`]}>
        <Routes>
          <Route
            path="pets/:petId/photos/:photoId"
            element={<PhotoViewerPage />}
          />
          <Route path="pets/:petId" element={<p>Pet page</p>} />
        </Routes>
      </MemoryRouter>,
    )
  }

  beforeEach(() => {
    db.photos = [photo('a'), photo('b'), photo('c')]
  })

  it('shows the photo and moves between photos', async () => {
    renderViewer('b')
    expect(
      await screen.findByRole('heading', { name: 'Photo 2 of 3 · Rex' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Photo 2 of Rex' })).toHaveAttribute(
      'src',
      'https://img/b.jpg',
    )

    await userEvent.click(screen.getByRole('button', { name: 'Next photo' }))
    expect(
      screen.getByRole('heading', { name: 'Photo 3 of 3 · Rex' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next photo' })).toBeDisabled()

    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}')
    expect(
      screen.getByRole('heading', { name: 'Photo 1 of 3 · Rex' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Previous photo' }),
    ).toBeDisabled()
  })

  it('sets the photo as the profile photo', async () => {
    renderViewer('b')
    await userEvent.click(
      await screen.findByRole('button', { name: 'Set as profile photo' }),
    )
    expect(api.setAsProfilePhoto).toHaveBeenCalledWith(pet, db.photos[1])
    expect(await screen.findByRole('status')).toHaveTextContent(
      'This is now Rex’s profile photo.',
    )
  })

  it('asks before deleting, then shows the next photo', async () => {
    renderViewer('b')
    await userEvent.click(
      await screen.findByRole('button', { name: 'Delete photo' }),
    )
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(api.deletePhoto).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name: 'Delete photo' }))
    await userEvent.click(screen.getByRole('button', { name: 'Yes, delete' }))
    expect(api.deletePhoto).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'b' }),
    )
    expect(
      await screen.findByRole('heading', { name: 'Photo 2 of 2 · Rex' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Photo 2 of Rex' })).toHaveAttribute(
      'src',
      'https://img/c.jpg',
    )
  })

  it('goes back to the pet after deleting the last photo', async () => {
    db.photos = [photo('a')]
    renderViewer('a')
    await userEvent.click(
      await screen.findByRole('button', { name: 'Delete photo' }),
    )
    await userEvent.click(screen.getByRole('button', { name: 'Yes, delete' }))
    expect(await screen.findByText('Pet page')).toBeInTheDocument()
  })

  it('shows an error when deleting fails', async () => {
    api.deletePhoto.mockRejectedValueOnce(new Error('No connection'))
    renderViewer('a')
    await userEvent.click(
      await screen.findByRole('button', { name: 'Delete photo' }),
    )
    await userEvent.click(screen.getByRole('button', { name: 'Yes, delete' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('No connection')
  })

  it('says when the photo is gone', async () => {
    renderViewer('zzz')
    expect(
      await screen.findByText('This photo has been removed.'),
    ).toBeInTheDocument()
  })
})
