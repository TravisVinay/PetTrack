import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router'

/** "Pets · PetTrack", from the page's heading. */
export function pageTitle(heading: string | null | undefined): string {
  const text = heading?.trim()
  return text ? `${text} · PetTrack` : 'PetTrack'
}

/**
 * On each new page: start at the top, name the browser tab after the page,
 * and move focus to the page heading so screen readers announce it (and the
 * tapped link, now gone, doesn't leave focus nowhere). Put the returned ref
 * on the scrolling <main>.
 */
export function usePageChange() {
  const main = useRef<HTMLElement>(null)
  const { pathname } = useLocation()
  const firstPage = useRef(true)

  // Keep the tab title in step with the heading, which some pages only
  // show once their data has loaded.
  useEffect(() => {
    const el = main.current
    if (!el) return
    const update = () => {
      document.title = pageTitle(el.querySelector('h1')?.textContent)
    }
    update()
    const observer = new MutationObserver(update)
    observer.observe(el, {
      childList: true,
      subtree: true,
      characterData: true,
    })
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const el = main.current
    if (!el) return
    el.scrollTop = 0
    // Leave focus alone on the first page so it starts where browsers expect.
    if (firstPage.current) {
      firstPage.current = false
      return
    }
    const target = el.querySelector<HTMLElement>('h1') ?? el
    target.setAttribute('tabindex', '-1')
    target.focus({ preventScroll: true })
  }, [pathname])

  return main
}
