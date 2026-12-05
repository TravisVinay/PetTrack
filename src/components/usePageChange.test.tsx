import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { Link, MemoryRouter, Outlet, Route, Routes } from 'react-router'
import { describe, expect, it } from 'vitest'
import { pageTitle, usePageChange } from './usePageChange.ts'

function Layout() {
  const main = usePageChange()
  return (
    <main ref={main} data-testid="main" style={{ overflowY: 'auto' }}>
      <Outlet />
    </main>
  )
}

function SlowPage() {
  const [loaded, setLoaded] = useState(false)
  return loaded ? (
    <h1>Biscuit</h1>
  ) : (
    <button type="button" onClick={() => setLoaded(true)}>
      Finish loading
    </button>
  )
}

function renderApp() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route element={<Layout />}>
          <Route
            index
            element={
              <>
                <h1>Today</h1>
                <Link to="/pets">Pets</Link>
                <Link to="/slow">Slow</Link>
              </>
            }
          />
          <Route path="pets" element={<h1>Pets</h1>} />
          <Route path="slow" element={<SlowPage />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

describe('pageTitle', () => {
  it('names the tab after the page heading', () => {
    expect(pageTitle('Pets')).toBe('Pets · PetTrack')
    expect(pageTitle('  ')).toBe('PetTrack')
    expect(pageTitle(null)).toBe('PetTrack')
  })
})

describe('usePageChange', () => {
  it('sets the title but leaves focus alone on the first page', () => {
    renderApp()
    expect(document.title).toBe('Today · PetTrack')
    expect(screen.getByRole('heading', { name: 'Today' })).not.toHaveFocus()
  })

  it('starts the next page at the top, focused on its heading', async () => {
    const user = userEvent.setup()
    renderApp()
    const main = screen.getByTestId('main')
    main.scrollTop = 500

    await user.click(screen.getByRole('link', { name: 'Pets' }))

    expect(main.scrollTop).toBe(0)
    expect(screen.getByRole('heading', { name: 'Pets' })).toHaveFocus()
    expect(document.title).toBe('Pets · PetTrack')
  })

  it('focuses the page itself when the heading isn’t there yet, and updates the title once it is', async () => {
    const user = userEvent.setup()
    renderApp()
    await user.click(screen.getByRole('link', { name: 'Slow' }))
    expect(screen.getByTestId('main')).toHaveFocus()
    expect(document.title).toBe('PetTrack')

    await user.click(screen.getByRole('button', { name: 'Finish loading' }))
    expect(document.title).toBe('Biscuit · PetTrack')
  })
})
