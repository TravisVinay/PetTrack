import { useEffect, useRef, useState } from 'react'

/**
 * Moves focus to the first field marked aria-invalid in `form`, scrolling it
 * into view. Returns false if there is none.
 */
export function focusFirstInvalid(form: HTMLElement | null): boolean {
  const field = form?.querySelector<HTMLElement>('[aria-invalid="true"]')
  if (!field) return false
  field.focus()
  field.scrollIntoView?.({ block: 'center' })
  return true
}

/**
 * After a failed submit, take the owner to the first problem. On a phone the
 * error can be off-screen above the Save button, so without this a tap on
 * Save can look like it did nothing.
 *
 *   const [formRef, focusInvalid] = useFocusInvalid()
 *   <form ref={formRef} ...>
 *   if (hasErrors) { focusInvalid(); return }
 */
export function useFocusInvalid() {
  const ref = useRef<HTMLFormElement>(null)
  // Bumped on each failed submit; the effect runs after the errors render.
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (attempt > 0) focusFirstInvalid(ref.current)
  }, [attempt])

  const focus = () => setAttempt((n) => n + 1)
  return [ref, focus] as const
}
