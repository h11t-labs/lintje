/**
 * The text field's types and its two commit rhythms. The shared states — error,
 * disabled, the `name` gate — are `../shared/input.test.ts`; this file is what `type` and
 * `commit` add.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import './text-input'
import type { LintjeTextInput } from './text-input'

async function mount(props: Partial<LintjeTextInput> = {}): Promise<LintjeTextInput> {
  const element = document.createElement('lintje-text-input')
  element.label = 'Zoeken'
  Object.assign(element, props)
  document.body.append(element)
  await element.updateComplete
  return element
}

const control = (element: LintjeTextInput): HTMLInputElement =>
  element.renderRoot.querySelector('.lintje-text-input__control')!

/** Every value the field told the host, in order. */
function listen(element: LintjeTextInput): unknown[] {
  const seen: unknown[] = []
  element.addEventListener('lintje-values-change', (event) =>
    seen.push((event as CustomEvent).detail),
  )
  return seen
}

function type(element: LintjeTextInput, text: string): void {
  const input = control(element)
  input.value = text
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

beforeEach(() => {
  document.body.innerHTML = ''
})

afterEach(() => {
  vi.useRealTimers()
})

describe('lintje-text-input commit', () => {
  it('commits on change by default, not on a keystroke', async () => {
    const element = await mount({ name: 'p.zoek' })
    const seen = listen(element)
    type(element, 'rooster')
    expect(seen).toEqual([])
    control(element).dispatchEvent(new Event('change'))
    expect(seen).toEqual([{ 'p.zoek': 'rooster' }])
  })

  it('with commit="input" bundles the keystrokes for 300 ms', async () => {
    vi.useFakeTimers()
    const element = await mount({ name: 'p.zoek', commitOn: 'input' })
    const seen = listen(element)
    type(element, 'r')
    vi.advanceTimersByTime(200)
    type(element, 'ro')
    vi.advanceTimersByTime(299)
    expect(seen).toEqual([])
    vi.advanceTimersByTime(1)
    expect(seen).toEqual([{ 'p.zoek': 'ro' }])
    // Leaving the field afterwards sends nothing twice.
    control(element).dispatchEvent(new Event('change'))
    expect(seen).toHaveLength(1)
  })

  it('commits at once on Enter', async () => {
    vi.useFakeTimers()
    const element = await mount({ name: 'p.zoek', commitOn: 'input' })
    const seen = listen(element)
    type(element, 'rooster')
    control(element).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    expect(seen).toEqual([{ 'p.zoek': 'rooster' }])
    vi.advanceTimersByTime(500)
    expect(seen).toHaveLength(1)
  })

  it('commits once on Enter and the native change that follows it', async () => {
    const element = await mount({ name: 'p.zoek' })
    const seen = listen(element)
    type(element, 'rooster')
    control(element).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    control(element).dispatchEvent(new Event('change'))
    expect(seen).toEqual([{ 'p.zoek': 'rooster' }])
  })

  it('commits nothing while readonly, with commit="input" too', async () => {
    vi.useFakeTimers()
    const element = await mount({ name: 'p.zoek', commitOn: 'input', readonly: true })
    const seen = listen(element)
    type(element, 'rooster')
    vi.advanceTimersByTime(500)
    control(element).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    control(element).dispatchEvent(new Event('change'))
    expect(seen).toEqual([])
  })

  it('keeps the focus in the field on the clear button, and commits only the empty value', async () => {
    const element = await mount({ name: 'p.zoek', clearable: true, value: 'oud' })
    const seen = listen(element)
    type(element, 'rooster')
    await element.updateComplete
    const clear = element.renderRoot.querySelector<HTMLButtonElement>('.lintje-text-input__clear')!
    // No blur, so no `change` commits the half-typed text first.
    const press = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    clear.dispatchEvent(press)
    expect(press.defaultPrevented).toBe(true)
    clear.click()
    await element.updateComplete
    expect(element.value).toBe('')
    expect(seen).toEqual([{ 'p.zoek': '' }])
  })

  it('clears typed text that was never committed without committing anything', async () => {
    const element = await mount({ name: 'p.zoek', clearable: true })
    const seen = listen(element)
    type(element, 'rooster')
    await element.updateComplete
    element.renderRoot.querySelector<HTMLButtonElement>('.lintje-text-input__clear')!.click()
    await element.updateComplete
    expect(element.value).toBe('')
    expect(seen).toEqual([])
  })

  it.each(['cross', 'Escape'])('sends an `input` event on the clear by %s', async (way) => {
    const element = await mount({ type: 'search', name: 'p.zoek' })
    const seen = listen(element)
    type(element, 'rooster')
    await element.updateComplete
    const typed: string[] = []
    element.addEventListener('input', () => typed.push(element.value))
    if (way === 'cross') {
      element.renderRoot.querySelector<HTMLButtonElement>('.lintje-text-input__clear')!.click()
    } else {
      control(element).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    }
    await element.updateComplete
    expect(typed).toEqual([''])
    expect(seen).toEqual([])
  })

  it('commits a clear at once, and once, with `commit="input"`', async () => {
    vi.useFakeTimers()
    try {
      const element = await mount({
        name: 'p.zoek',
        commitOn: 'input',
        clearable: true,
        value: 'oud',
      })
      const seen = listen(element)
      element.renderRoot.querySelector<HTMLButtonElement>('.lintje-text-input__clear')!.click()
      expect(seen).toEqual([{ 'p.zoek': '' }])
      vi.runAllTimers()
      expect(seen).toEqual([{ 'p.zoek': '' }])
    } finally {
      vi.useRealTimers()
    }
  })

  it('reads the attribute `commit`', async () => {
    document.body.innerHTML = '<lintje-text-input commit="input"></lintje-text-input>'
    const element = document.querySelector('lintje-text-input')!
    await element.updateComplete
    expect(element.commitOn).toBe('input')
  })
})

describe('lintje-text-input type="search"', () => {
  it('is a searchbox with the magnifier and a live hint line', async () => {
    const element = await mount({ type: 'search', hint: '3 resultaten' })
    const input = control(element)
    expect(input.type).toBe('search')
    expect(input.getAttribute('role')).toBe('searchbox')
    expect(input.getAttribute('enterkeyhint')).toBe('search')
    expect(element.renderRoot.querySelector('.lintje-text-input__search')).not.toBeNull()
    const hint = element.renderRoot.querySelector('.lintje-field__hint')!
    expect(hint.getAttribute('aria-live')).toBe('polite')
    expect(hint.textContent).toBe('3 resultaten')
  })

  it('keeps the live line in the tree before there is a count', async () => {
    const element = await mount({ type: 'search' })
    const hint = element.renderRoot.querySelector('.lintje-field__hint')!
    // In the tree and only out of sight, so its first count is read out.
    expect(hint.hasAttribute('hidden')).toBe(false)
    expect(hint.classList.contains('visually-hidden')).toBe(true)
    expect(hint.getAttribute('aria-live')).toBe('polite')
    expect(control(element).hasAttribute('aria-describedby')).toBe(false)
    element.hint = '12 resultaten'
    await element.updateComplete
    expect(element.renderRoot.querySelector('.lintje-field__hint')).toBe(hint)
    expect(hint.textContent).toBe('12 resultaten')
    expect(hint.classList.contains('visually-hidden')).toBe(false)
  })

  it('shows the cross as soon as there is text, and Escape clears', async () => {
    const element = await mount({ type: 'search', name: 'p.zoek' })
    const seen = listen(element)
    expect(element.renderRoot.querySelector('.lintje-text-input__clear')).toBeNull()
    type(element, 'rooster')
    control(element).dispatchEvent(new Event('change'))
    await element.updateComplete
    expect(element.renderRoot.querySelector('.lintje-text-input__clear')).not.toBeNull()
    expect(
      element.renderRoot.querySelector('.lintje-text-input__clear')!.closest('lintje-tooltip')!
        .text,
    ).toBe('Wissen')
    control(element).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await element.updateComplete
    expect(element.value).toBe('')
    expect(seen).toEqual([{ 'p.zoek': 'rooster' }, { 'p.zoek': '' }])
  })
})

describe('lintje-text-input type="password"', () => {
  it('hides the text until "Tonen" is pressed', async () => {
    const element = await mount({ type: 'password' })
    expect(control(element).type).toBe('password')
    const button = element.renderRoot.querySelector('lintje-button')!
    expect(button.textContent?.trim()).toBe('Tonen')
    button.click()
    await element.updateComplete
    expect(control(element).type).toBe('text')
    expect(button.textContent?.trim()).toBe('Verbergen')
  })

  it('passes autocomplete on and draws no clear button', async () => {
    const element = await mount({
      type: 'password',
      clearable: true,
      value: 'geheim',
      autocomplete: 'current-password',
    })
    expect(control(element).getAttribute('autocomplete')).toBe('current-password')
    expect(element.renderRoot.querySelector('.lintje-text-input__clear')).toBeNull()
  })
})

describe('lintje-text-input type="tel"', () => {
  it('asks for the keypad, and keeps the number as typed', async () => {
    const element = await mount({ type: 'tel', value: '+31 6 12345678', autocomplete: 'tel' })
    expect(control(element).type).toBe('tel')
    expect(control(element).getAttribute('inputmode')).toBe('tel')
    expect(control(element).value).toBe('+31 6 12345678')
  })
})

describe('lintje-text-input type="email"', () => {
  it('asks for the e-mail keyboard', async () => {
    const element = await mount({ type: 'email' })
    expect(control(element).type).toBe('email')
    expect(control(element).getAttribute('inputmode')).toBe('email')
  })

  it('lets the message replace the hint', async () => {
    const element = await mount({
      type: 'email',
      hint: 'Je werkadres',
      error: 'Vul een volledig e-mailadres in',
    })
    expect(element.renderRoot.querySelector('.lintje-field__hint')).toBeNull()
    expect(element.renderRoot.querySelector('.lintje-field__error')?.textContent).toContain(
      'Vul een volledig e-mailadres in',
    )
    expect(control(element).getAttribute('aria-describedby')).toBe('lintje-input-error')
  })
})

describe('lintje-text-input with an addition', () => {
  const addon = (element: LintjeTextInput, side: 'prefix' | 'suffix'): HTMLElement =>
    element.renderRoot.querySelector(`.lintje-field__addon--${side}`)!
  const button = (element: LintjeTextInput): HTMLElement & { disabled: boolean } =>
    element.renderRoot.querySelector('.lintje-text-input__action')!

  it('describes the field by its prefix and suffix, in that order, before the hint', async () => {
    const element = await mount({ prefix: 'www.', suffix: '.nl', hint: 'Zonder https' })
    const hint = element.renderRoot.querySelector('.lintje-field__hint')!
    expect(addon(element, 'prefix').textContent).toBe('www.')
    expect(addon(element, 'suffix').textContent).toBe('.nl')
    expect(control(element).getAttribute('aria-describedby')).toBe(
      `${addon(element, 'prefix').id} ${addon(element, 'suffix').id} ${hint.id}`,
    )
  })

  it('keeps the addition out of the value', async () => {
    const element = await mount({ name: 'p.site', prefix: 'www.', suffix: '.nl' })
    const seen = listen(element)
    type(element, 'rijksoverheid')
    control(element).dispatchEvent(new Event('change'))
    expect(seen).toEqual([{ 'p.site': 'rijksoverheid' }])
  })

  it('commits the typed text first, then sends lintje-action with it', async () => {
    vi.useFakeTimers()
    const element = await mount({ name: 'p.kenteken', commitOn: 'input', action: 'Zoek' })
    const order: string[] = []
    element.addEventListener('lintje-values-change', (event) =>
      order.push(`commit ${JSON.stringify((event as CustomEvent).detail)}`),
    )
    element.addEventListener('lintje-action', (event) =>
      order.push(`action ${JSON.stringify((event as CustomEvent).detail)}`),
    )
    type(element, 'AB-12-CD')
    button(element).click()
    vi.advanceTimersByTime(400)
    expect(order).toEqual(['commit {"p.kenteken":"AB-12-CD"}', 'action {"value":"AB-12-CD"}'])
  })

  it('does not commit an unchanged value twice', async () => {
    const element = await mount({ name: 'p.kenteken', value: 'AB-12-CD', action: 'Zoek' })
    const seen = listen(element)
    const actions: unknown[] = []
    element.addEventListener('lintje-action', (event) =>
      actions.push((event as CustomEvent).detail.value),
    )
    button(element).click()
    expect(seen).toEqual([])
    expect(actions).toEqual(['AB-12-CD'])
  })

  it('disables the button with the field, and keeps it working when read-only', async () => {
    const off = await mount({ action: 'Zoek', disabled: true })
    expect(button(off).disabled).toBe(true)
    const fixed = await mount({
      name: 'p.dossier',
      value: '2026-0412',
      action: 'Controleer',
      readonly: true,
    })
    const seen = listen(fixed)
    const actions: unknown[] = []
    fixed.addEventListener('lintje-action', (event) =>
      actions.push((event as CustomEvent).detail.value),
    )
    expect(button(fixed).disabled).toBe(false)
    button(fixed).click()
    expect(actions).toEqual(['2026-0412'])
    expect(seen).toEqual([])
  })

  it('draws no second button on a password', async () => {
    const element = await mount({ type: 'password', action: 'Zoek' })
    expect(element.renderRoot.querySelectorAll('lintje-button')).toHaveLength(1)
    expect(element.renderRoot.querySelector('.lintje-text-input__action')).toBeNull()
  })
})
