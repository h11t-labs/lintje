/** The time input: what it shows, sends and refuses, and its keys. The arithmetic is `time-format.test.ts`. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import './time-input'
import type { LintjeTimeInput } from './time-input'

// A calendar left open would be an open layer under the next test's.
afterEach(() => document.body.replaceChildren())

async function mount(props: Partial<LintjeTimeInput> = {}): Promise<LintjeTimeInput> {
  const element = Object.assign(document.createElement('lintje-time-input'), {
    label: 'Tijdstip',
    ...props,
  })
  document.body.append(element)
  await element.updateComplete
  return element
}

const control = (element: LintjeTimeInput): HTMLInputElement =>
  element.shadowRoot!.querySelector('.lintje-time-input__control')!

async function type(element: LintjeTimeInput, text: string): Promise<void> {
  control(element).value = text
  control(element).dispatchEvent(new Event('change'))
  await element.updateComplete
}

async function press(element: LintjeTimeInput, key: string): Promise<void> {
  control(element).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
  await element.updateComplete
}

function listen(element: LintjeTimeInput): { local: unknown[]; values: unknown[] } {
  const seen = { local: [] as unknown[], values: [] as unknown[] }
  element.addEventListener('lintje-change', (event) =>
    seen.local.push((event as CustomEvent).detail.value),
  )
  element.addEventListener('lintje-values-change', (event) =>
    seen.values.push((event as CustomEvent).detail),
  )
  return seen
}

// A refusal is drawn after a pointer press ends: end one that another test file left down.
beforeEach(() => {
  window.dispatchEvent(new Event('pointerup'))
})

describe('lintje-time-input', () => {
  it('is a numeric text field named by its label, with the hint tied to it', async () => {
    const element = await mount({ value: '14:35' })
    expect(control(element).value).toBe('14:35')
    expect(control(element).getAttribute('inputmode')).toBe('numeric')
    const label = element.shadowRoot!.querySelector('.lintje-label')!
    expect(control(element).getAttribute('aria-labelledby')).toBe(label.id)
    const hint = element.shadowRoot!.querySelector('.lintje-field__hint')!
    expect(hint.textContent).toBe('uu:mm')
    expect(control(element).getAttribute('aria-describedby')).toBe(hint.id)
  })

  it('reads 1435 as 14:35, writes it back and sends it; to the host only with a name', async () => {
    const element = await mount({ name: 'p.tijd' })
    const seen = listen(element)
    await type(element, '1435')
    expect(control(element).value).toBe('14:35')
    expect(seen.local).toEqual(['14:35'])
    expect(seen.values).toEqual([{ 'p.tijd': '14:35' }])

    const loose = await mount()
    const looseSeen = listen(loose)
    await type(loose, '9')
    expect(control(loose).value).toBe('09:00')
    expect(looseSeen.values).toEqual([])
  })

  it('refuses what is no time: the message replaces the hint, nothing is sent', async () => {
    const element = await mount({ value: '14:35' })
    const seen = listen(element)
    await type(element, '25:00')
    const error = element.shadowRoot!.querySelector('.lintje-field__error')!
    expect(error.textContent).toContain('Vul een tijd in als uu:mm')
    expect(element.shadowRoot!.querySelector('.lintje-field__hint')).toBeNull()
    expect(control(element).getAttribute('aria-invalid')).toBe('true')
    expect(control(element).value).toBe('25:00')
    expect(element.value).toBe('14:35')
    expect(seen.local).toEqual([])
  })

  it('names the bound a time falls outside of', async () => {
    const element = await mount({ min: '08:00', max: '18:00' })
    await type(element, '0730')
    expect(element.shadowRoot!.textContent).toContain('Kies een tijd op of na 08:00')
    await type(element, '1830')
    expect(element.shadowRoot!.textContent).toContain('Kies een tijd op of voor 18:00')
  })

  it('moves one minute with the arrows and a step with PageUp and PageDown', async () => {
    const element = await mount({ value: '14:35', step: 15 })
    const seen = listen(element)
    await press(element, 'ArrowUp')
    await press(element, 'PageUp')
    await press(element, 'PageDown')
    await press(element, 'ArrowDown')
    expect(seen.local).toEqual(['14:36', '14:51', '14:36', '14:35'])
  })

  it('picks the time it is now, rounded to the step, with the first arrow in an empty field', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 9, 4, 10, 52))
    try {
      const element = await mount({ step: 15 })
      const seen = listen(element)
      await press(element, 'ArrowUp')
      expect(seen.local).toEqual(['10:45'])
    } finally {
      vi.useRealTimers()
    }
  })

  it('shows the modified state on the label', async () => {
    const element = await mount({ value: '14:35', modified: true })
    expect(element.shadowRoot!.querySelector('.lintje-label.is-modified')).not.toBeNull()
    expect(element.shadowRoot!.querySelector('.lintje-label__dot')).not.toBeNull()
  })

  it('commits nothing while disabled', async () => {
    const element = await mount({ disabled: true })
    const seen = listen(element)
    expect(control(element).disabled).toBe(true)
    await type(element, '1435')
    expect(seen.local).toEqual([])
  })

  it('is read-only like the text field: focusable, unchanged by typing, keys or the list', async () => {
    const element = await mount({ value: '14:35', readonly: true })
    const seen = listen(element)
    expect(control(element).readOnly).toBe(true)
    expect(control(element).disabled).toBe(false)
    expect(control(element).classList.contains('is-readonly')).toBe(true)
    expect(
      element.shadowRoot!.querySelector<HTMLButtonElement>('.lintje-time-input__toggle')!.disabled,
    ).toBe(true)
    await type(element, '1500')
    await press(element, 'ArrowUp')
    await press(element, 'PageDown')
    control(element).dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', altKey: true }))
    await element.updateComplete
    expect(element.value).toBe('14:35')
    expect(element.open).toBe(false)
    expect(seen.local).toEqual([])
  })
})

const toggle = (element: LintjeTimeInput): HTMLButtonElement =>
  element.shadowRoot!.querySelector('.lintje-time-input__toggle')!

const options = (element: LintjeTimeInput): HTMLButtonElement[] => [
  ...element.shadowRoot!.querySelectorAll<HTMLButtonElement>('.lintje-time-input__option'),
]

const focused = (element: LintjeTimeInput): string | undefined =>
  options(element)
    .find((option) => option.getAttribute('tabindex') === '0')
    ?.textContent?.trim()

describe('the list', () => {
  it('opens as a listbox from min to max by step, the chosen time selected and focused', async () => {
    const element = await mount({ value: '14:30', min: '08:00', max: '18:00', step: 30 })
    toggle(element).click()
    await element.updateComplete
    expect(element.open).toBe(true)
    expect(toggle(element).getAttribute('aria-expanded')).toBe('true')
    expect(element.shadowRoot!.querySelector('[role="listbox"]')).not.toBeNull()
    const list = options(element)
    expect(list).toHaveLength(21)
    expect(list[0]!.textContent!.trim()).toBe('08:00')
    expect(list[20]!.textContent!.trim()).toBe('18:00')
    const chosen = list.find((option) => option.getAttribute('aria-selected') === 'true')!
    expect(chosen.textContent!.trim()).toBe('14:30')
    expect(chosen.getAttribute('tabindex')).toBe('0')
  })

  it('opens on the first time after a value between two, selecting none', async () => {
    const element = await mount({ value: '14:35', step: 15 })
    toggle(element).click()
    await element.updateComplete
    expect(focused(element)).toBe('14:45')
    expect(options(element).some((option) => option.getAttribute('aria-selected') === 'true')).toBe(
      false,
    )
  })

  it('moves the focus with the keys, held to the list', async () => {
    const element = await mount({ value: '08:00', min: '08:00', max: '18:00', step: 15 })
    toggle(element).click()
    await element.updateComplete
    const list = element.shadowRoot!.querySelector('[role="listbox"]')!
    const pressList = async (key: string) => {
      list.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
      await element.updateComplete
    }
    await pressList('ArrowUp')
    expect(focused(element)).toBe('08:00')
    await pressList('ArrowDown')
    expect(focused(element)).toBe('08:15')
    await pressList('PageDown')
    expect(focused(element)).toBe('09:15')
    await pressList('End')
    expect(focused(element)).toBe('18:00')
    await pressList('Home')
    expect(focused(element)).toBe('08:00')
  })

  it('picks a time with a click and closes', async () => {
    const element = await mount({ value: '14:30', min: '08:00', max: '18:00', step: 30 })
    const seen = listen(element)
    toggle(element).click()
    await element.updateComplete
    options(element)[14]!.click()
    await element.updateComplete
    expect(seen.local).toEqual(['15:00'])
    expect(element.open).toBe(false)
    expect(control(element).value).toBe('15:00')
  })

  it('opens with Alt+ArrowDown in the field, and not while disabled', async () => {
    const element = await mount({ value: '09:00' })
    control(element).dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', altKey: true, bubbles: true }),
    )
    await element.updateComplete
    expect(element.open).toBe(true)
    const off = await mount({ value: '09:00', disabled: true })
    expect(toggle(off).disabled).toBe(true)
    toggle(off).click()
    await off.updateComplete
    expect(off.open).toBe(false)
  })

  it('closes when its popover asks, and stops that request', async () => {
    const element = await mount({ value: '09:00' })
    toggle(element).click()
    await element.updateComplete
    let escaped = 0
    document.addEventListener('lintje-close', () => escaped++, { once: true })
    // From where the focus is, as a key comes: in the panel, or on the page.
    const focused = element.shadowRoot!.activeElement ?? document.body
    focused.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true }),
    )
    await element.updateComplete
    expect(element.open).toBe(false)
    expect(escaped).toBe(0)
  })

  it('closes when the focus leaves the element, so it does not cover the next field', async () => {
    const element = await mount({ value: '09:00' })
    toggle(element).click()
    await element.updateComplete
    const outside = document.body.appendChild(document.createElement('button'))
    const leave = (to: Node | null): void => {
      options(element)[0]!.dispatchEvent(
        new FocusEvent('focusout', { relatedTarget: to, bubbles: true, composed: true }),
      )
    }
    leave(toggle(element))
    leave(null)
    await element.updateComplete
    expect(element.open).toBe(true)
    leave(outside)
    await element.updateComplete
    expect(element.open).toBe(false)
  })
})

describe('Enter in a native form', () => {
  const prototype = HTMLElement.prototype as unknown as { attachInternals?: () => unknown }
  const original = prototype.attachInternals
  let submits = 0

  beforeEach(() => {
    submits = 0
    // happy-dom has no `ElementInternals`: a stand-in whose form counts its submits.
    prototype.attachInternals = () => ({
      form: { requestSubmit: () => submits++ },
      setFormValue: () => {},
      setValidity: () => {},
    })
  })

  afterEach(() => {
    prototype.attachInternals = original
  })

  async function enter(element: LintjeTimeInput, text: string): Promise<void> {
    control(element).value = text
    await press(element, 'Enter')
    await new Promise((resolve) => setTimeout(resolve))
  }

  it('reads the time, then submits the form around it, as the text field does', async () => {
    const element = await mount({ name: 'p.tijd' })
    const seen = listen(element)
    await enter(element, '1435')
    expect(seen.local).toEqual(['14:35'])
    expect(submits).toBe(1)
  })

  it('submits nothing when it refused the text, while read-only or while disabled', async () => {
    await enter(await mount(), '25:00')
    await enter(await mount({ max: '12:00' }), '14:35')
    await enter(await mount({ readonly: true }), '14:35')
    await enter(await mount({ disabled: true }), '14:35')
    expect(submits).toBe(0)
  })
})

describe('a refusal', () => {
  it('goes on a form reset and on the same value from the host', async () => {
    const element = await mount({ value: '14:35' })
    const error = (): Element | null => element.shadowRoot!.querySelector('.lintje-field__error')
    await type(element, '25:00')
    expect(error()).not.toBeNull()
    ;(element as unknown as { formResetCallback(): void }).formResetCallback()
    await element.updateComplete
    expect(error()).toBeNull()
    expect(control(element).value).toBe('14:35')

    await type(element, '25:00')
    element.value = '14:35'
    await element.updateComplete
    expect(error()).toBeNull()
    expect(control(element).value).toBe('14:35')
  })
})

describe('the list button', () => {
  it('names the list while it is open, in its own root', async () => {
    const element = await mount()
    expect(toggle(element).hasAttribute('aria-controls')).toBe(false)
    toggle(element).click()
    await element.updateComplete
    const id = toggle(element).getAttribute('aria-controls')!
    expect(element.shadowRoot!.getElementById(id)?.getAttribute('role')).toBe('listbox')
  })
})

describe('the list when the field is turned off', () => {
  it.each(['disabled', 'readonly'] as const)(
    'closes when %s, and stays closed when it is on again',
    async (off) => {
      const element = await mount({ value: '09:00', open: true })
      element[off] = true
      await element.updateComplete
      expect(element.open).toBe(false)
      expect(element.hasAttribute('open')).toBe(false)
      element[off] = false
      await element.updateComplete
      expect(element.open).toBe(false)
      expect(element.shadowRoot!.querySelector('lintje-popover')!.hasAttribute('open')).toBe(false)
    },
  )
})

describe('the list button’s name', () => {
  it('stands in Lintje’s tooltip, quiet while the list is open', async () => {
    const element = await mount()
    const tip = () => toggle(element).closest('lintje-tooltip')?.getAttribute('text')
    expect(tip()).toBe('Tijden openen')
    toggle(element).click()
    await element.updateComplete
    expect(tip()).toBe('')
  })
})

describe('another spelling of the value already there', () => {
  it('is written out as the field writes it', async () => {
    const element = document.createElement('lintje-time-input')
    Object.assign(element, { label: 'Veld', value: '09:00' })
    document.body.append(element)
    await element.updateComplete
    const input = element.shadowRoot!.querySelector('input')!
    input.value = '900'
    input.dispatchEvent(new Event('change', { bubbles: true }))
    await element.updateComplete
    expect(input.value).toBe('09:00')
    expect(element.value).toBe('09:00')
    element.remove()
  })
})
