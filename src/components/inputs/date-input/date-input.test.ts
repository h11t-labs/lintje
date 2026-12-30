/**
 * The date input: what it shows, what it sends, what it refuses, and the calendar's keys.
 * The arithmetic itself is `date-format.test.ts`.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import './date-input'
import type { LintjeDateInput } from './date-input'

// A calendar left open would be an open layer under the next test's.
afterEach(() => document.body.replaceChildren())

async function mount(props: Partial<LintjeDateInput> = {}): Promise<LintjeDateInput> {
  const element = Object.assign(document.createElement('lintje-date-input'), {
    label: 'Datum',
    today: '2026-10-04',
    ...props,
  })
  document.body.append(element)
  await element.updateComplete
  return element
}

const control = (element: LintjeDateInput): HTMLInputElement =>
  element.shadowRoot!.querySelector('.lintje-date-input__control')!
const toggle = (element: LintjeDateInput): HTMLButtonElement =>
  element.shadowRoot!.querySelector('.lintje-date-input__toggle')!
const cell = (element: LintjeDateInput, day: number): HTMLElement =>
  [...element.shadowRoot!.querySelectorAll<HTMLElement>('.lintje-month-grid__day')].find(
    (node) => node.textContent!.trim() === String(day),
  )!

async function type(element: LintjeDateInput, text: string): Promise<void> {
  control(element).value = text
  control(element).dispatchEvent(new Event('change'))
  await element.updateComplete
}

function listen(element: LintjeDateInput): { local: unknown[]; values: unknown[] } {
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

describe('lintje-date-input', () => {
  it('shows the ISO value as dd-mm-jjjj, with the hint tied to the field', async () => {
    const element = await mount({ value: '2026-10-03' })
    expect(control(element).value).toBe('03-10-2026')
    expect(control(element).getAttribute('inputmode')).toBe('numeric')
    const hint = element.shadowRoot!.querySelector('.lintje-field__hint')!
    expect(hint.textContent).toBe('dd-mm-jjjj')
    expect(control(element).getAttribute('aria-describedby')).toBe(hint.id)
    expect(toggle(element).getAttribute('aria-label')).toBe('Kalender openen')
    expect(toggle(element).getAttribute('aria-expanded')).toBe('false')
  })

  it('reads a short form, writes it back and sends ISO, to the host only with a name', async () => {
    const element = await mount({ name: 'p.datum' })
    const seen = listen(element)
    await type(element, '3.10.26')
    expect(control(element).value).toBe('03-10-2026')
    expect(element.value).toBe('2026-10-03')
    expect(seen.local).toEqual(['2026-10-03'])
    expect(seen.values).toEqual([{ 'p.datum': '2026-10-03' }])

    const loose = await mount()
    const looseSeen = listen(loose)
    await type(loose, '03-10-2026')
    expect(looseSeen.local).toEqual(['2026-10-03'])
    expect(looseSeen.values).toEqual([])
  })

  it.each(['03102026', '031026'])(
    'reads %s, typed on a number pad without a dash, as the day',
    async (text) => {
      const element = await mount()
      const seen = listen(element)
      await type(element, text)
      expect(control(element).value).toBe('03-10-2026')
      expect(seen.local).toEqual(['2026-10-03'])
      expect(element.shadowRoot!.querySelector('.lintje-field__hint')!.textContent).toBe(
        'dd-mm-jjjj',
      )
    },
  )

  it('says off to autocomplete, unless the host names what the day is', async () => {
    const plain = await mount()
    expect(control(plain).getAttribute('autocomplete')).toBe('off')
    const birthday = await mount({ autocomplete: 'bday' })
    expect(control(birthday).getAttribute('autocomplete')).toBe('bday')
  })

  it('sends null for an emptied field', async () => {
    const element = await mount({ value: '2026-10-03' })
    const seen = listen(element)
    await type(element, '')
    expect(seen.local).toEqual([null])
  })

  it('refuses a day that does not exist: the message replaces the hint, nothing is sent', async () => {
    const element = await mount({ value: '2026-10-03' })
    const seen = listen(element)
    await type(element, '31-02-2026')
    const error = element.shadowRoot!.querySelector('.lintje-field__error')!
    expect(error.textContent).toContain('Deze datum bestaat niet')
    expect(element.shadowRoot!.querySelector('.lintje-field__hint')).toBeNull()
    expect(control(element).getAttribute('aria-invalid')).toBe('true')
    expect(control(element).getAttribute('aria-describedby')).toBe(error.id)
    expect(control(element).value).toBe('31-02-2026')
    expect(element.value).toBe('2026-10-03')
    expect(seen.local).toEqual([])
  })

  it('names the bound a day falls outside of', async () => {
    const element = await mount({ min: '2026-10-01', max: '2026-10-31' })
    await type(element, '30-09-2026')
    expect(element.shadowRoot!.textContent).toContain('Kies een datum op of na 01-10-2026')
    await type(element, '01-11-2026')
    expect(element.shadowRoot!.textContent).toContain('Kies een datum op of voor 31-10-2026')
  })

  it('lets the host error win over its own message', async () => {
    const element = await mount({ error: 'Vul de datum van de melding in' })
    await type(element, 'morgen')
    expect(element.shadowRoot!.querySelector('.lintje-field__error')!.textContent).toContain(
      'Vul de datum van de melding in',
    )
  })

  it('moves the day with the arrow keys in the field, held to the bounds', async () => {
    const element = await mount({ value: '2026-10-03', max: '2026-10-04' })
    const seen = listen(element)
    const press = (key: string) =>
      control(element).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
    press('ArrowUp')
    await element.updateComplete
    press('ArrowUp')
    await element.updateComplete
    press('ArrowDown')
    await element.updateComplete
    expect(seen.local).toEqual(['2026-10-04', '2026-10-03'])
  })

  it('picks today with the first arrow in an empty field', async () => {
    const element = await mount()
    const seen = listen(element)
    control(element).dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }))
    await element.updateComplete
    expect(seen.local).toEqual(['2026-10-04'])
  })

  it('commits nothing while disabled', async () => {
    const element = await mount({ disabled: true })
    const seen = listen(element)
    expect(control(element).disabled).toBe(true)
    expect(toggle(element).disabled).toBe(true)
    await type(element, '03-10-2026')
    expect(seen.local).toEqual([])
  })

  it('is read-only like the text field: focusable, unchanged by typing, keys or the calendar', async () => {
    const element = await mount({ value: '2026-10-03', readonly: true })
    const seen = listen(element)
    expect(control(element).readOnly).toBe(true)
    expect(control(element).disabled).toBe(false)
    expect(control(element).classList.contains('is-readonly')).toBe(true)
    expect(toggle(element).disabled).toBe(true)
    await type(element, '05-10-2026')
    control(element).dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }))
    control(element).dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', altKey: true }))
    await element.updateComplete
    expect(element.value).toBe('2026-10-03')
    expect(element.open).toBe(false)
    expect(seen.local).toEqual([])
  })
})

describe('the calendar', () => {
  it('opens as a dialog with a grid: the chosen day selected, today current', async () => {
    const element = await mount({ value: '2026-10-03' })
    toggle(element).click()
    await element.updateComplete
    expect(element.open).toBe(true)
    expect(toggle(element).getAttribute('aria-expanded')).toBe('true')
    const popover = element.shadowRoot!.querySelector('lintje-popover')!
    expect(popover.getAttribute('panel-role')).toBe('dialog')
    expect(element.shadowRoot!.querySelector('[role="grid"]')!.getAttribute('aria-label')).toBe(
      'oktober 2026',
    )
    // One day is chosen: a single-select grid.
    expect(
      element.shadowRoot!.querySelector('[role="grid"]')!.hasAttribute('aria-multiselectable'),
    ).toBe(false)
    expect(cell(element, 3).getAttribute('aria-selected')).toBe('true')
    expect(cell(element, 3).getAttribute('tabindex')).toBe('0')
    expect(cell(element, 4).getAttribute('aria-current')).toBe('date')
    // October 2026 starts on a Thursday: three empty cells before the first.
    const first = element.shadowRoot!.querySelectorAll('.lintje-month-grid__row')[1]
    expect(first.querySelectorAll('.lintje-month-grid__blank')).toHaveLength(3)
  })

  it('moves the focus with the keys and turns the month', async () => {
    const element = await mount({ value: '2026-10-03' })
    toggle(element).click()
    await element.updateComplete
    const grid = element.shadowRoot!.querySelector('[role="grid"]')!
    const press = async (key: string) => {
      grid.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
      await element.updateComplete
    }
    await press('ArrowDown')
    expect(cell(element, 10).getAttribute('tabindex')).toBe('0')
    await press('End')
    expect(cell(element, 11).getAttribute('tabindex')).toBe('0')
    await press('PageDown')
    expect(grid.getAttribute('aria-label')).toBe('november 2026')
    expect(cell(element, 11).getAttribute('tabindex')).toBe('0')
  })

  it('picks a day with a click and closes, without a Toepassen', async () => {
    const element = await mount({ value: '2026-10-03' })
    const seen = listen(element)
    toggle(element).click()
    await element.updateComplete
    cell(element, 15).click()
    await element.updateComplete
    expect(seen.local).toEqual(['2026-10-15'])
    expect(element.open).toBe(false)
    expect(control(element).value).toBe('15-10-2026')
  })

  it('refuses a day outside the bounds', async () => {
    const element = await mount({ value: '2026-10-03', max: '2026-10-10' })
    const seen = listen(element)
    toggle(element).click()
    await element.updateComplete
    expect(cell(element, 20).getAttribute('aria-disabled')).toBe('true')
    cell(element, 20).click()
    expect(seen.local).toEqual([])
    expect(element.open).toBe(true)
  })

  it('closes when its popover asks, and stops that request', async () => {
    const element = await mount()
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
    const element = await mount({ value: '2026-10-03' })
    toggle(element).click()
    await element.updateComplete
    const outside = document.body.appendChild(document.createElement('button'))
    const leave = (to: Node | null): void => {
      cell(element, 3).dispatchEvent(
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

  it('draws each day as a cell of the grid, not as a button with the role of one', async () => {
    const element = await mount({ value: '2026-10-03' })
    toggle(element).click()
    await element.updateComplete
    const grid = element.shadowRoot!.querySelector('[role="grid"]')!
    expect(grid.querySelectorAll('button[role]')).toHaveLength(0)
    const days = [...grid.querySelectorAll('.lintje-month-grid__day')]
    expect(days).toHaveLength(31)
    for (const day of days) {
      expect(day.localName).not.toBe('button')
      expect(day.getAttribute('role')).toBe('gridcell')
      expect(day.getAttribute('tabindex')).toMatch(/^(0|-1)$/)
      expect(day.getAttribute('aria-label')).toBeTruthy()
      expect(day.getAttribute('aria-selected')).toMatch(/^(true|false)$/)
    }
    expect(days.filter((day) => day.getAttribute('tabindex') === '0')).toEqual([cell(element, 3)])
  })

  for (const key of ['Enter', ' ']) {
    it(`picks the day with the focus on ${key === ' ' ? 'Space' : key}, as a click does`, async () => {
      const element = await mount({ value: '2026-10-03', max: '2026-10-20' })
      const seen = listen(element)
      toggle(element).click()
      await element.updateComplete
      const press = async (name: string): Promise<KeyboardEvent> => {
        const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true })
        element
          .shadowRoot!.querySelector('.lintje-month-grid__day[tabindex="0"]')!
          .dispatchEvent(event)
        await element.updateComplete
        return event
      }
      // A click on a blocked day (past `max`) picks nothing, but makes it the tab stop.
      cell(element, 24).click()
      await element.updateComplete
      expect(cell(element, 24).getAttribute('aria-disabled')).toBe('true')
      expect(cell(element, 24).getAttribute('tabindex')).toBe('0')
      expect((await press(key)).defaultPrevented).toBe(true)
      expect(seen.local).toEqual([])
      expect(element.open).toBe(true)
      // The arrows go on from there.
      await press('ArrowRight')
      expect(cell(element, 25).getAttribute('tabindex')).toBe('0')
      await press('ArrowLeft')
      await press('ArrowUp')
      await press(key)
      expect(seen.local).toEqual(['2026-10-17'])
      expect(element.open).toBe(false)
      expect(control(element).value).toBe('17-10-2026')
    })
  }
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

  async function enter(element: LintjeDateInput, text: string): Promise<void> {
    control(element).value = text
    control(element).dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, composed: true }),
    )
    await element.updateComplete
    await new Promise((resolve) => setTimeout(resolve))
  }

  it('reads the day, then submits the form around it, as the text field does', async () => {
    const element = await mount({ name: 'p.datum' })
    const seen = listen(element)
    await enter(element, '03-10-2026')
    expect(seen.local).toEqual(['2026-10-03'])
    expect(submits).toBe(1)
  })

  it('submits nothing when it refused the text, while read-only or while disabled', async () => {
    await enter(await mount(), '31-02-2026')
    await enter(await mount({ min: '2026-10-05' }), '03-10-2026')
    await enter(await mount({ readonly: true }), '03-10-2026')
    await enter(await mount({ disabled: true }), '03-10-2026')
    expect(submits).toBe(0)
  })
})

describe('a refusal', () => {
  it('goes on a form reset and on the same value from the host', async () => {
    const element = await mount({ value: '2026-10-03' })
    const error = (): Element | null => element.shadowRoot!.querySelector('.lintje-field__error')
    await type(element, '31-02-2026')
    expect(error()).not.toBeNull()
    ;(element as unknown as { formResetCallback(): void }).formResetCallback()
    await element.updateComplete
    expect(error()).toBeNull()
    expect(control(element).value).toBe('03-10-2026')

    await type(element, '31-02-2026')
    element.value = '2026-10-03'
    await element.updateComplete
    expect(error()).toBeNull()
    expect(control(element).value).toBe('03-10-2026')
  })
})

describe('a refusal while a pointer is down', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  const error = (element: LintjeDateInput): Element | null =>
    element.shadowRoot!.querySelector('.lintje-field__error')

  it('holds the form at once and draws the message after the release', async () => {
    const element = await mount({ value: '2026-10-03' })
    window.dispatchEvent(new Event('pointerdown'))
    await type(element, '31-02-2026')
    expect(element.refusal).toBe('Deze datum bestaat niet')
    expect(error(element)).toBeNull()
    window.dispatchEvent(new Event('pointerup'))
    await new Promise((resolve) => setTimeout(resolve))
    await element.updateComplete
    expect(error(element)!.textContent).toContain('Deze datum bestaat niet')
  })

  it('draws it anyway when the release never comes', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const element = await mount({ value: '2026-10-03' })
    window.dispatchEvent(new Event('pointerdown'))
    await type(element, '31-02-2026')
    expect(error(element)).toBeNull()
    vi.advanceTimersByTime(1001)
    await element.updateComplete
    expect(error(element)!.textContent).toContain('Deze datum bestaat niet')
    expect(control(element).getAttribute('aria-invalid')).toBe('true')
  })

  it('draws it at once when a context menu ended the press', async () => {
    const element = await mount({ value: '2026-10-03' })
    window.dispatchEvent(new Event('pointerdown'))
    window.dispatchEvent(new Event('contextmenu'))
    await type(element, '31-02-2026')
    expect(error(element)).not.toBeNull()
  })
})

describe('the calendar button', () => {
  it('names the calendar while it is open, in its own root', async () => {
    const element = await mount()
    expect(toggle(element).hasAttribute('aria-controls')).toBe(false)
    toggle(element).click()
    await element.updateComplete
    const id = toggle(element).getAttribute('aria-controls')!
    expect(element.shadowRoot!.getElementById(id)?.getAttribute('panel-role')).toBe('dialog')
  })
})

describe('the calendar when the field is turned off', () => {
  it.each(['disabled', 'readonly'] as const)(
    'closes when %s, and stays closed when it is on again',
    async (off) => {
      const element = await mount({ value: '2026-10-03', open: true })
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

describe('the calendar button’s name', () => {
  it('stands in Lintje’s tooltip, quiet while the calendar is open', async () => {
    const element = await mount()
    const tip = () => toggle(element).closest('lintje-tooltip')?.getAttribute('text')
    expect(tip()).toBe('Kalender openen')
    toggle(element).click()
    await element.updateComplete
    expect(tip()).toBe('')
  })
})

describe('another spelling of the value already there', () => {
  it('is written out as the field writes it', async () => {
    const element = document.createElement('lintje-date-input')
    Object.assign(element, { label: 'Veld', value: '2026-02-01' })
    document.body.append(element)
    await element.updateComplete
    const input = element.shadowRoot!.querySelector('input')!
    input.value = '1-2-26'
    input.dispatchEvent(new Event('change', { bubbles: true }))
    await element.updateComplete
    expect(input.value).toBe('01-02-2026')
    expect(element.value).toBe('2026-02-01')
    element.remove()
  })
})
