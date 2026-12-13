import { describe, expect, it } from 'vitest'
import {
  THEME_SETTINGS,
  applyTheme,
  parseThemeSetting,
  resolveTheme,
} from './theme.ts'
import html from '../../index.html?raw'

describe('parseThemeSetting', () => {
  it('keeps light and dark', () => {
    expect(parseThemeSetting('light')).toBe('light')
    expect(parseThemeSetting('dark')).toBe('dark')
  })

  it('treats anything else as system', () => {
    for (const raw of [null, undefined, '', 'system', 'Dark', 'blue'])
      expect(parseThemeSetting(raw)).toBe('system')
  })
})

describe('resolveTheme', () => {
  it('follows the phone on system', () => {
    expect(resolveTheme('system', true)).toBe('dark')
    expect(resolveTheme('system', false)).toBe('light')
  })

  it('lets a chosen theme win over the phone', () => {
    expect(resolveTheme('light', true)).toBe('light')
    expect(resolveTheme('dark', false)).toBe('dark')
  })
})

describe('applyTheme', () => {
  it('sets the dark class and color-scheme on the root', () => {
    const root = document.createElement('html')
    applyTheme('dark', root)
    expect(root).toHaveClass('dark')
    expect(root.style.colorScheme).toBe('dark')
    applyTheme('light', root)
    expect(root).not.toHaveClass('dark')
    expect(root.style.colorScheme).toBe('light')
  })
})

describe('index.html theme script (runs before first paint)', () => {
  const code = html.match(/<script id="theme-boot">([\s\S]*?)<\/script>/)?.[1]

  /** Run the inline script against a fake page; returns the root it changed. */
  function boot(
    stored: string | null,
    systemDark: boolean | 'no-matchMedia' | 'throws',
  ) {
    const root = document.createElement('html')
    const storage = {
      getItem: () => {
        if (systemDark === 'throws') throw new Error('blocked')
        return stored
      },
    }
    const win =
      systemDark === 'no-matchMedia' || systemDark === 'throws'
        ? {}
        : { matchMedia: () => ({ matches: systemDark }) }
    new Function('localStorage', 'window', 'document', code!)(storage, win, {
      documentElement: root,
    })
    return root
  }

  it('is present', () => {
    expect(code).toBeTruthy()
  })

  it('agrees with resolveTheme for every stored value and phone setting', () => {
    for (const stored of [null, 'junk', ...THEME_SETTINGS])
      for (const systemDark of [true, false]) {
        const expected = resolveTheme(parseThemeSetting(stored), systemDark)
        const root = boot(stored, systemDark)
        expect(root.classList.contains('dark'), `${stored}/${systemDark}`).toBe(
          expected === 'dark',
        )
        expect(root.style.colorScheme).toBe(expected)
      }
  })

  it('falls back to light when it can read neither storage nor the phone setting', () => {
    expect(boot(null, 'throws')).not.toHaveClass('dark')
    expect(boot('dark', 'no-matchMedia')).toHaveClass('dark')
    expect(boot(null, 'no-matchMedia').style.colorScheme).toBe('light')
  })
})
