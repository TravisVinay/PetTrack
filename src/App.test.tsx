import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import App from './App.tsx'

function renderApp(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

describe('App', () => {
  it('shows the Today page and all four nav links', () => {
    renderApp()

    expect(screen.getByRole('heading', { name: 'Today' })).toBeInTheDocument()
    for (const name of ['Today', 'Pets', 'Health', 'Settings']) {
      expect(screen.getByRole('link', { name })).toBeInTheDocument()
    }
  })

  it('navigates when a nav link is tapped', async () => {
    renderApp()

    await userEvent.click(screen.getByRole('link', { name: 'Pets' }))

    expect(screen.getByRole('heading', { name: 'Pets' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Pets' })).toHaveAttribute(
      'aria-current',
      'page',
    )
  })

  it('sends unknown URLs back to Today', () => {
    renderApp('/nope')

    expect(screen.getByRole('heading', { name: 'Today' })).toBeInTheDocument()
  })
})
