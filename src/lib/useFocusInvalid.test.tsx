import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState, type FormEvent } from 'react'
import { describe, expect, it } from 'vitest'
import { focusFirstInvalid, useFocusInvalid } from './useFocusInvalid.ts'

function Form() {
  const [formRef, focusInvalid] = useFocusInvalid()
  const [name, setName] = useState('')
  const [error, setError] = useState(false)
  function submit(event: FormEvent) {
    event.preventDefault()
    setError(!name)
    if (!name) focusInvalid()
  }
  return (
    <form ref={formRef} onSubmit={submit} noValidate>
      <label>
        Name
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-invalid={error ? true : undefined}
        />
      </label>
      <button type="submit">Save</button>
    </form>
  )
}

describe('focusFirstInvalid', () => {
  it('finds nothing to focus in a valid form', () => {
    const form = document.createElement('form')
    form.innerHTML = '<input />'
    expect(focusFirstInvalid(form)).toBe(false)
    expect(focusFirstInvalid(null)).toBe(false)
  })

  it('focuses the first invalid field in page order', () => {
    const form = document.createElement('form')
    form.innerHTML =
      '<input id="a" /><input id="b" aria-invalid="true" /><input id="c" aria-invalid="true" />'
    document.body.append(form)
    expect(focusFirstInvalid(form)).toBe(true)
    expect(document.activeElement?.id).toBe('b')
    form.remove()
  })
})

describe('useFocusInvalid', () => {
  it('takes the owner to the problem after a failed submit, every time', async () => {
    const user = userEvent.setup()
    render(<Form />)
    const name = screen.getByLabelText('Name')

    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(name).toHaveFocus()

    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(name).toHaveFocus()
  })
})
