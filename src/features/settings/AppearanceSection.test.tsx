import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { THEME_STORAGE_KEY } from '../../lib/theme.ts'

/** A phone setting the test can flip, like changing dark mode in the OS. */
function fakePhone(dark: boolean) {
  const listeners = new Set<() => void>()
  const query = {
    get matches() {
      return dark
    },
    addEventListener: (_: string, l: () => void) => listeners.add(l),
    removeEventListener: (_: string, l: () => void) => listeners.delete(l),
  }
  vi.stubGlobal('matchMedia', () => query)
  return {
    set(next: boolean) {
      dark = next
      listeners.forEach((l) => l())
    },
  }
}

// The store reads storage once when loaded, so load a fresh copy per test.
async function setup() {
  vi.resetModules()
  const store = await import('../../lib/themeStore.ts')
  const { default: AppearanceSection } = await import('./AppearanceSection.tsx')
  store.startTheme()
  render(<AppearanceSection />)
  return userEvent.setup()
}

const root = document.documentElement

describe('AppearanceSection', () => {
  beforeEach(() => {
    localStorage.clear()
    root.classList.remove('dark')
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('starts on System and follows the phone', async () => {
    const phone = fakePhone(true)
    await setup()

    expect(screen.getByRole('radio', { name: 'System' })).toBeChecked()
    expect(root).toHaveClass('dark')

    phone.set(false)
    expect(root).not.toHaveClass('dark')
  })

  it('saves a chosen theme on this device and ignores the phone', async () => {
    const phone = fakePhone(false)
    const user = await setup()

    await user.click(screen.getByRole('radio', { name: 'Dark' }))
    expect(screen.getByRole('radio', { name: 'Dark' })).toBeChecked()
    expect(root).toHaveClass('dark')
    expect(root.style.colorScheme).toBe('dark')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')

    phone.set(false)
    expect(root).toHaveClass('dark')

    await user.click(screen.getByRole('radio', { name: 'Light' }))
    expect(root).not.toHaveClass('dark')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')
  })

  it('goes back to the phone setting on System', async () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'light')
    fakePhone(true)
    const user = await setup()

    expect(screen.getByRole('radio', { name: 'Light' })).toBeChecked()
    expect(root).not.toHaveClass('dark')

    await user.click(screen.getByRole('radio', { name: 'System' }))
    expect(root).toHaveClass('dark')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull()
  })
})
