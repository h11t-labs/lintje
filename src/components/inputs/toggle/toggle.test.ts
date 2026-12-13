/** The switch's count: read with its label, muted at 0, nothing for `null`. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import './toggle'
import type { LintjeToggle } from './toggle'

async function mount(props: Partial<LintjeToggle> = {}): Promise<LintjeToggle> {
  const element = document.createElement('lintje-toggle') as LintjeToggle
  Object.assign(element, { label: 'Mijn favorieten' }, props)
  document.body.append(element)
  await element.updateComplete
  return element
}

/** The label's text without what is hidden from a reader: the name the box gets. */
function name(element: HTMLElement): string {
  const label = element.shadowRoot!.querySelector('label')!.cloneNode(true) as HTMLElement
  for (const hidden of label.querySelectorAll('[aria-hidden="true"]')) hidden.remove()
  return label.textContent!.replace(/\s+/g, ' ').trim()
}

beforeEach(() => {
  document.body.innerHTML = ''
})

describe('lintje-toggle, count', () => {
  it('reads the count with the label of the switch', async () => {
    const element = await mount({ count: 2 })
    expect(name(element)).toMatch(/^Mijn favorieten ?, 2$/)
    expect(element.shadowRoot!.querySelector('input')!.getAttribute('role')).toBe('switch')
  })

  it('draws nothing for null', async () => {
    const element = await mount({ count: null })
    expect(element.shadowRoot!.querySelector('.lintje-choice__count')).toBeNull()
  })

  it('mutes the label at 0 and still switches', async () => {
    const element = await mount({ count: 0 })
    expect(element.shadowRoot!.querySelector('.lintje-choice__label')!.classList).toContain(
      'is-empty',
    )
    element.shadowRoot!.querySelector('input')!.click()
    expect(element.checked).toBe(true)
  })
})

/** A stand-in for `ElementInternals`, which happy-dom lacks, set before the element connects. */
function withInternals(element: LintjeToggle): {
  setFormValue: ReturnType<typeof vi.fn>
  setValidity: ReturnType<typeof vi.fn>
} {
  const internals = { form: null, setFormValue: vi.fn(), setValidity: vi.fn() }
  Object.defineProperty(element, 'internals', { value: internals })
  return internals
}

describe('lintje-toggle, never in a form', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('posts nothing to a form, also with a name and switched on', async () => {
    const element = document.createElement('lintje-toggle') as LintjeToggle
    const internals = withInternals(element)
    Object.assign(element, { label: 'Meldingen', name: 'meldingen', checked: true })
    document.body.append(element)
    await element.updateComplete
    expect(internals.setFormValue).toHaveBeenLastCalledWith(null)
  })

  it('does not hold a form back while required and off', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const element = document.createElement('lintje-toggle') as LintjeToggle
    const internals = withInternals(element)
    Object.assign(element, { label: 'Meldingen', name: 'meldingen', required: true })
    document.body.append(element)
    await element.updateComplete
    expect(element.missingMessage).toBe('')
    expect(internals.setValidity).toHaveBeenLastCalledWith({})
  })

  it('warns once about required in the development build', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const element = await mount({ required: true })
    element.checked = true
    await element.updateComplete
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0][0]).toContain('"required" does nothing')
  })

  it('warns once inside a form', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const form = document.createElement('form')
    document.body.append(form)
    const element = document.createElement('lintje-toggle') as LintjeToggle
    element.label = 'Meldingen'
    form.append(element)
    await element.updateComplete
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0][0]).toContain('never in a form')
  })

  it('switches back to its first value on a form reset', async () => {
    const element = await mount({ checked: false })
    element.checked = true
    await element.updateComplete
    element.formResetCallback()
    await element.updateComplete
    expect(element.checked).toBe(false)
  })
})
