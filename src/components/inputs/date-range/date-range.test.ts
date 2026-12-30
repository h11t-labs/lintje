/**
 * The period presets: which days each one stands for. Two kinds — the last so many days,
 * counted back from today, and the calendar's week and month — and a period that is still
 * running ends at the last day the data allows. Then the element: what its field and its
 * calendar say, the calendar's keys, and where the focus goes when the popover closes.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { PRESETS, presetRange, type DateRange, type LintjeDateRange } from './date-range'
import type { LintjeButton } from '../../actions/button/button'

beforeEach(() => {
  document.body.innerHTML = ''
})

// Wednesday 7 October 2026.
const TODAY = new Date(2026, 9, 7)

describe('the period presets', () => {
  it('offers the days, the last 7 and 30 days, and the calendar week and month', () => {
    expect(PRESETS.map(([name]) => name)).toEqual([
      'Vandaag',
      'Gisteren',
      'Afgelopen 7 dagen',
      'Afgelopen 30 dagen',
      'Deze week',
      'Vorige week',
      'Deze maand',
      'Kwartaal',
    ])
  })

  it('counts the last 7 and 30 days back from today, today included', () => {
    expect(presetRange('Afgelopen 7 dagen', TODAY)).toEqual({
      from: '01-10-2026',
      to: '07-10-2026',
    })
    expect(presetRange('Afgelopen 30 dagen', TODAY)).toEqual({
      from: '08-09-2026',
      to: '07-10-2026',
    })
  })

  it('takes this week and last week from Monday to Sunday', () => {
    expect(presetRange('Deze week', TODAY)).toEqual({ from: '05-10-2026', to: '11-10-2026' })
    expect(presetRange('Vorige week', TODAY)).toEqual({ from: '28-09-2026', to: '04-10-2026' })
    // A Sunday belongs to the week that started the Monday before it.
    expect(presetRange('Deze week', new Date(2026, 9, 11))).toEqual({
      from: '05-10-2026',
      to: '11-10-2026',
    })
  })

  it('takes this month from its first to its last day', () => {
    expect(presetRange('Deze maand', TODAY)).toEqual({ from: '01-10-2026', to: '31-10-2026' })
    expect(presetRange('Deze maand', new Date(2028, 1, 10))).toEqual({
      from: '01-02-2028',
      to: '29-02-2028',
    })
  })

  it('ends a period that is still running at the last day the data allows', () => {
    expect(presetRange('Deze week', TODAY, TODAY)).toEqual({ from: '05-10-2026', to: '07-10-2026' })
    expect(presetRange('Deze maand', TODAY, TODAY)).toEqual({
      from: '01-10-2026',
      to: '07-10-2026',
    })
    expect(presetRange('Vorige week', TODAY, TODAY)).toEqual({
      from: '28-09-2026',
      to: '04-10-2026',
    })
  })

  it('knows no other name', () => {
    expect(presetRange('Dit jaar', TODAY)).toBeNull()
  })
})

async function mount(props: Partial<LintjeDateRange> = {}): Promise<LintjeDateRange> {
  const element = Object.assign(document.createElement('lintje-date-range'), {
    label: 'Periode',
    today: TODAY,
    ...props,
  })
  document.body.append(element)
  await element.updateComplete
  return element
}

const field = (element: LintjeDateRange): HTMLButtonElement =>
  element.shadowRoot!.querySelector('.lintje-date-range__field')!
const days = (element: LintjeDateRange): HTMLElement[] => [
  ...element.shadowRoot!.querySelectorAll<HTMLElement>('.lintje-month-grid__day'),
]
/** A day of the month in view; the weeks around it are blank. */
const cell = (element: LintjeDateRange, day: number): HTMLElement =>
  days(element).find((node) => node.textContent!.trim() === `${day}`)!
const grid = (element: LintjeDateRange): HTMLElement =>
  element.shadowRoot!.querySelector('[role="grid"]')!

async function openWith(
  range: DateRange,
  props: Partial<LintjeDateRange> = {},
): Promise<LintjeDateRange> {
  const element = await mount({ range, ...props })
  field(element).click()
  await element.updateComplete
  return element
}

describe('lintje-date-range', () => {
  it('names its field by the label and the chosen range, or says there is none', async () => {
    const element = await mount()
    expect(field(element).getAttribute('aria-label')).toBe('Periode, geen periode gekozen')
    element.range = { from: '01-10-2026', to: '07-10-2026' }
    await element.updateComplete
    expect(field(element).getAttribute('aria-label')).toBe('Periode, 01-10-2026 – 07-10-2026')
  })

  it('draws the calendar as a grid of weeks with one tab stop', async () => {
    const element = await openWith({ from: '05-10-2026', to: '07-10-2026' })
    // October 2026 spans five weeks, under the row of weekdays.
    const rows = grid(element).querySelectorAll(':scope > [role="row"]')
    expect(rows).toHaveLength(6)
    expect(rows[0].querySelectorAll('[role="columnheader"]')).toHaveLength(7)
    expect(rows[1].querySelectorAll('[role="gridcell"]')).toHaveLength(7)
    expect(grid(element).getAttribute('aria-label')).toBe('oktober 2026')
    // A range selects every day in it, so the grid takes more than one.
    expect(grid(element).getAttribute('aria-multiselectable')).toBe('true')
    const stops = days(element).filter((day) => day.getAttribute('tabindex') === '0')
    expect(stops).toEqual([cell(element, 5)])
  })

  it('says which day begins and ends the range and which lie in it, besides the fill', async () => {
    const element = await openWith({ from: '05-10-2026', to: '07-10-2026' })
    expect(cell(element, 5).getAttribute('aria-label')).toBe('maandag 5 oktober 2026, begindatum')
    expect(cell(element, 6).getAttribute('aria-label')).toBe('dinsdag 6 oktober 2026, in periode')
    expect(cell(element, 7).getAttribute('aria-label')).toBe('woensdag 7 oktober 2026, einddatum')
    for (const day of [5, 6, 7])
      expect(cell(element, day).getAttribute('aria-selected')).toBe('true')
    expect(cell(element, 8).getAttribute('aria-selected')).toBe('false')
    expect(cell(element, 7).getAttribute('aria-current')).toBe('date')
  })

  it('fills every day between start and end, across a week, and names it in the period', async () => {
    const element = await openWith({ from: '02-10-2026', to: '13-10-2026' })
    const inside = days(element).filter((day) => day.classList.contains('is-in-range'))
    expect(inside.map((day) => Number(day.textContent))).toEqual([3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
    for (const day of inside) expect(day.getAttribute('aria-label')).toMatch(/, in periode$/)
    for (const day of [2, 13]) {
      expect(cell(element, day).classList.contains('is-in-range')).toBe(false)
      expect(cell(element, day).classList.contains('is-selected')).toBe(true)
    }
  })

  it('moves the tab stop with the keys and turns the month on PageDown', async () => {
    const element = await openWith({ from: '05-10-2026', to: '07-10-2026' })
    const press = async (key: string): Promise<void> => {
      grid(element).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
      await element.updateComplete
    }
    await press('ArrowDown')
    expect(cell(element, 12).getAttribute('tabindex')).toBe('0')
    await press('End')
    expect(cell(element, 18).getAttribute('tabindex')).toBe('0')
    expect(element.shadowRoot!.activeElement).toBe(cell(element, 18))
    await press('PageDown')
    expect(grid(element).getAttribute('aria-label')).toBe('november 2026')
    expect(cell(element, 18).getAttribute('tabindex')).toBe('0')
  })

  it('keeps a day after the last allowed one focusable, and refuses it', async () => {
    const element = await openWith({ from: null, to: null }, { maxDate: TODAY })
    expect(cell(element, 8).getAttribute('aria-disabled')).toBe('true')
    expect(cell(element, 8).getAttribute('tabindex')).toBe('-1')
    cell(element, 8).click()
    await element.updateComplete
    expect(element.draft).toEqual({ from: null, to: null })
  })

  it('gives the focus back to the field on Escape and after Toepassen', async () => {
    const element = await openWith({ from: '05-10-2026', to: '07-10-2026' })
    cell(element, 5).focus()
    // From where the focus is, as a key comes: the popover hears it from inside its panel.
    cell(element, 5).dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true }),
    )
    await element.updateComplete
    await element.updateComplete
    expect(element.open).toBe(false)
    expect(element.shadowRoot!.activeElement).toBe(field(element))

    const seen: unknown[] = []
    element.addEventListener('lintje-change', (event) =>
      seen.push((event as CustomEvent).detail.value),
    )
    field(element).click()
    await element.updateComplete
    const apply = [...element.shadowRoot!.querySelectorAll('lintje-button')].find(
      (button) => button.textContent!.trim() === 'Toepassen',
    )!
    // happy-dom has no `delegatesFocus`: the inner button, as a browser would focus it.
    apply.shadowRoot!.querySelector('button')!.focus()
    apply.click()
    await element.updateComplete
    await element.updateComplete
    expect(seen).toEqual([{ from: '05-10-2026', to: '07-10-2026' }])
    expect(element.open).toBe(false)
    expect(element.shadowRoot!.activeElement).toBe(field(element))
  })

  it('closes when the focus leaves the element, not when it moves inside or to nothing', async () => {
    const element = await openWith({ from: null, to: null })
    const outside = document.body.appendChild(document.createElement('button'))
    const leave = (to: Node | null): void => {
      cell(element, 7).dispatchEvent(
        new FocusEvent('focusout', { relatedTarget: to, bubbles: true, composed: true }),
      )
    }
    leave(cell(element, 8))
    leave(null)
    // A press on the popover's text, inside a focusable box such as the shell's main region.
    leave(document.body)
    await element.updateComplete
    expect(element.open).toBe(true)
    leave(outside)
    await element.updateComplete
    expect(element.open).toBe(false)
  })

  it('closes when it is turned off while open', async () => {
    const element = await openWith({ from: null, to: null })
    expect(element.open).toBe(true)
    element.disabled = true
    await element.updateComplete
    expect(element.open).toBe(false)
    expect(element.shadowRoot!.querySelector('lintje-popover')!.open).toBe(false)
    expect(element.shadowRoot!.querySelector('.lintje-month-panel')).toBeNull()
  })

  it('draws the shared month panel and head in a popover dialog named by the label', async () => {
    const element = await openWith({ from: null, to: null })
    const popover = element.shadowRoot!.querySelector('lintje-popover')!
    expect(popover.open).toBe(true)
    expect(popover.getAttribute('panel-role')).toBe('dialog')
    expect(popover.label).toBe('Periode')
    // It hangs under the field, its previous sibling.
    expect(popover.previousElementSibling).toBe(field(element))
    const panel = popover.querySelector(':scope > .lintje-month-panel')!
    expect(panel.querySelector(':scope > .lintje-month-head + .lintje-month-grid')).not.toBeNull()
    const navs = [...panel.querySelectorAll<HTMLButtonElement>('.lintje-month-head__nav')]
    expect(navs.map((nav) => nav.getAttribute('aria-label'))).toEqual([
      'Vorige maand',
      'Volgende maand',
    ])
    expect(popover.querySelector(':scope > .lintje-date-range__presets')).not.toBeNull()
    expect(popover.querySelector(':scope > .lintje-date-range__footer')).not.toBeNull()
  })

  it('turns the month with the head, the tab stop along', async () => {
    const element = await openWith({ from: '05-10-2026', to: '07-10-2026' })
    const nav = (name: string): HTMLButtonElement =>
      element.shadowRoot!.querySelector(`.lintje-month-head__nav[aria-label="${name}"]`)!
    nav('Volgende maand').click()
    await element.updateComplete
    expect(grid(element).getAttribute('aria-label')).toBe('november 2026')
    expect(element.shadowRoot!.querySelector('.lintje-month-head__label')!.textContent).toBe(
      'november 2026',
    )
    expect(cell(element, 5).getAttribute('tabindex')).toBe('0')
    nav('Vorige maand').click()
    await element.updateComplete
    nav('Vorige maand').click()
    await element.updateComplete
    expect(grid(element).getAttribute('aria-label')).toBe('september 2026')
  })

  it('closes on Escape with the focus still on the field, which keeps it', async () => {
    const element = await openWith({ from: null, to: null })
    field(element).focus()
    field(element).dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true }),
    )
    await element.updateComplete
    expect(element.open).toBe(false)
    expect(element.shadowRoot!.activeElement).toBe(field(element))
  })

  it('closes on a press outside, and keeps it to itself', async () => {
    const element = await openWith({ from: null, to: null })
    let heard = 0
    document.addEventListener('lintje-close', () => heard++, { once: true })
    const outside = document.body.appendChild(document.createElement('button'))
    outside.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, composed: true }))
    await element.updateComplete
    expect(element.open).toBe(false)
    expect(heard).toBe(0)
  })

  it('counts a range of one day as "1 dag", and more as "dagen"', async () => {
    const element = await openWith({ from: '07-10-2026', to: '07-10-2026' })
    const footer = (): string =>
      element.shadowRoot!.querySelector('.lintje-date-range__footer [aria-live]')!.textContent!
    expect(footer()).toBe('07-10-2026 – 07-10-2026 · 1 dag')
    cell(element, 1).click()
    cell(element, 2).click()
    await element.updateComplete
    expect(footer()).toBe('01-10-2026 – 02-10-2026 · 2 dagen')
  })

  it('applies "Wissen" over a chosen range, and nothing over an empty one', async () => {
    const element = await openWith({ from: '05-10-2026', to: '07-10-2026' })
    const button = (name: string): LintjeButton =>
      [...element.shadowRoot!.querySelectorAll<LintjeButton>('lintje-button')].find(
        (candidate) => candidate.textContent!.trim() === name,
      )!
    const changes: unknown[] = []
    element.addEventListener('lintje-change', (event) =>
      changes.push((event as CustomEvent).detail.value),
    )
    button('Wissen').click()
    await element.updateComplete
    expect(button('Toepassen').disabled).toBe(false)
    button('Toepassen').click()
    await element.updateComplete
    expect(changes).toEqual([{ from: null, to: null }])
    expect(element.open).toBe(false)

    const empty = await openWith({ from: null, to: null })
    const apply = [...empty.shadowRoot!.querySelectorAll<LintjeButton>('lintje-button')].find(
      (candidate) => candidate.textContent!.trim() === 'Toepassen',
    )!
    expect(apply.disabled).toBe(true)
  })

  it('makes the month heading and the chosen range live', async () => {
    const element = await openWith({ from: null, to: null })
    const live = element.shadowRoot!.querySelectorAll('[aria-live="polite"]')
    expect([...live].map((node) => node.textContent!.trim())).toEqual([
      'oktober 2026',
      'Kies een begin- en einddatum',
    ])
  })

  it('draws each day as a cell of the grid, not as a button with the role of one', async () => {
    const element = await openWith({ from: '05-10-2026', to: '07-10-2026' })
    expect(grid(element).querySelectorAll('button[role]')).toHaveLength(0)
    expect(days(element)).toHaveLength(31)
    for (const day of days(element)) {
      expect(day.localName).not.toBe('button')
      expect(day.getAttribute('role')).toBe('gridcell')
      expect(day.getAttribute('tabindex')).toMatch(/^(0|-1)$/)
      expect(day.getAttribute('aria-label')).toBeTruthy()
      expect(day.getAttribute('aria-selected')).toMatch(/^(true|false)$/)
    }
    expect(days(element).filter((day) => day.getAttribute('tabindex') === '0')).toEqual([
      cell(element, 5),
    ])
  })

  for (const key of ['Enter', ' ']) {
    it(`picks the day with the focus on ${key === ' ' ? 'Space' : key}, as a click does`, async () => {
      const clicked = await openWith({ from: null, to: null }, { maxDate: TODAY })
      cell(clicked, 7).click()
      await clicked.updateComplete

      const element = await openWith({ from: null, to: null }, { maxDate: TODAY })
      const press = async (name: string): Promise<KeyboardEvent> => {
        const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true })
        grid(element).querySelector('[tabindex="0"]')!.dispatchEvent(event)
        await element.updateComplete
        return event
      }
      // A click on a blocked day (past `maxDate`) picks nothing, but makes it the tab stop.
      cell(element, 8).click()
      await element.updateComplete
      expect(cell(element, 8).getAttribute('tabindex')).toBe('0')
      expect((await press(key)).defaultPrevented).toBe(true)
      expect(element.draft).toEqual({ from: null, to: null })
      // The arrows go on from there: one to the left is today.
      await press('ArrowLeft')
      await press(key)
      expect(element.draft).toEqual(clicked.draft)
      expect(element.draft.from).toBe('07-10-2026')
    })
  }
})

describe('lintje-date-range as a field', () => {
  it('is a field: the error bar and a setting row reach it', async () => {
    const element = await mount({ error: 'Kies een periode.', layout: 'row' })
    const root = element.shadowRoot!.querySelector('.lintje-date-range')!
    expect(root.classList.contains('lintje-field')).toBe(true)
    expect(root.querySelector(':scope > .lintje-field__error')).not.toBeNull()
    expect(element.getAttribute('layout')).toBe('row')
  })

  it('draws nothing for the deprecated bold', async () => {
    const element = await mount({ range: { from: '01-10-2026', to: '07-10-2026' } })
    expect(field(element).classList.contains('is-filled')).toBe(true)
    expect(field(element).classList.contains('is-bold')).toBe(false)
    element.bold = true
    await element.updateComplete
    expect(field(element).classList.contains('is-bold')).toBe(false)
  })

  it('takes its name from a hidden label, as the other filters do', async () => {
    const element = await mount({ label: 'Periode', hideLabel: true })
    expect(element.shadowRoot!.querySelector('.visually-hidden')?.textContent).toContain('Periode')
    expect(field(element).getAttribute('aria-label')).toBe('Periode, geen periode gekozen')
  })
})

describe('lintje-date-range in ISO', () => {
  const posted = (element: LintjeDateRange): unknown =>
    (element as unknown as { postedValue: unknown }).postedValue

  it('shows an ISO value as dd-mm-yyyy in the field', async () => {
    const element = await mount({ value: { from: '2026-10-01', to: '2026-10-07' } })
    expect(field(element).getAttribute('aria-label')).toBe('Periode, 01-10-2026 – 07-10-2026')
  })

  it('still reads a dd-mm-yyyy value', async () => {
    const element = await mount({ value: { from: '01-10-2026', to: '07-10-2026' } })
    expect(field(element).getAttribute('aria-label')).toBe('Periode, 01-10-2026 – 07-10-2026')
  })

  it('reads an ISO value back through the old range as dd-mm-yyyy, and range sets value', async () => {
    const element = await mount({ value: { from: '2026-10-01', to: '2026-10-07' } })
    expect(element.range).toEqual({ from: '01-10-2026', to: '07-10-2026' })
    element.range = { from: '02-10-2026', to: '03-10-2026' }
    expect(element.value).toEqual({ from: '02-10-2026', to: '03-10-2026' })
  })

  it('blocks the days after the max attribute, as maxDate does', async () => {
    const element = await mount()
    element.setAttribute('max', '2026-10-07')
    await element.updateComplete
    field(element).click()
    await element.updateComplete
    expect(cell(element, 7).getAttribute('aria-disabled')).toBeNull()
    expect(cell(element, 8).getAttribute('aria-disabled')).toBe('true')
  })

  it('blocks the days before min, and starts a preset there at the earliest', async () => {
    const element = await openWith({ from: null, to: null }, { min: '2026-10-03' })
    expect(cell(element, 2).getAttribute('aria-disabled')).toBe('true')
    expect(cell(element, 3).getAttribute('aria-disabled')).toBeNull()
    const preset = [
      ...element.shadowRoot!.querySelectorAll<HTMLButtonElement>('.lintje-date-range__preset'),
    ].find((button) => button.textContent?.trim() === 'Afgelopen 7 dagen')!
    preset.click()
    await element.updateComplete
    expect(element.draft).toEqual({ from: '03-10-2026', to: '07-10-2026' })
  })

  it('marks the day of the today attribute', async () => {
    const element = document.createElement('lintje-date-range')
    element.label = 'Periode'
    element.setAttribute('today', '2026-10-07')
    document.body.append(element)
    await element.updateComplete
    field(element).click()
    await element.updateComplete
    expect(cell(element, 7).getAttribute('aria-current')).toBe('date')
    expect(grid(element).getAttribute('aria-label')).toBe('oktober 2026')
  })

  it('posts ISO to a form for either format', async () => {
    const element = await mount({ value: { from: '2026-10-01', to: '2026-10-07' } })
    expect(posted(element)).toEqual({ from: '2026-10-01', to: '2026-10-07' })
    element.value = { from: '01-10-2026', to: '07-10-2026' }
    expect(posted(element)).toEqual({ from: '2026-10-01', to: '2026-10-07' })
  })
})

describe('lintje-date-range and the arrow keys on its field', () => {
  const press = (element: LintjeDateRange, key: string, altKey = false): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', { key, altKey, bubbles: true, cancelable: true })
    field(element).dispatchEvent(event)
    return event
  }
  /** Where the focus stands after the field opens. */
  const focused = (element: LintjeDateRange): Element | null => element.shadowRoot!.activeElement
  const RANGE = { from: '05-10-2026', to: '07-10-2026' }

  it.each([
    ['ArrowDown', false],
    ['ArrowDown', true],
    ['ArrowUp', false],
  ])(
    'opens on %s (Alt: %s) as Enter does: the draft, the month and the focus',
    async (key, alt) => {
      const clicked = await mount({ range: RANGE })
      field(clicked).focus()
      field(clicked).click()
      await clicked.updateComplete
      const clickedFocus = focused(clicked)?.className ?? null
      document.body.innerHTML = ''
      const element = await mount({ range: RANGE })
      field(element).focus()
      expect(press(element, key, alt).defaultPrevented).toBe(true)
      await element.updateComplete
      expect(element.open).toBe(true)
      expect(element.draft).toEqual(clicked.draft)
      expect(grid(element).getAttribute('aria-label')).toBe('oktober 2026')
      expect(focused(element)?.className ?? null).toBe(clickedFocus)
    },
  )

  it('does not toggle it shut while open', async () => {
    const element = await openWith(RANGE)
    expect(press(element, 'ArrowDown').defaultPrevented).toBe(false)
    await element.updateComplete
    expect(element.open).toBe(true)
  })

  it('does nothing when turned off, or on another key', async () => {
    const element = await mount({ range: RANGE })
    press(element, 'ArrowLeft')
    await element.updateComplete
    expect(element.open).toBe(false)
    element.disabled = true
    await element.updateComplete
    press(element, 'ArrowDown')
    await element.updateComplete
    expect(element.open).toBe(false)
  })
})

describe('the field', () => {
  it('names the calendar while it is open, in its own root', async () => {
    const element = await mount()
    expect(field(element).hasAttribute('aria-controls')).toBe(false)
    field(element).click()
    await element.updateComplete
    const id = field(element).getAttribute('aria-controls')!
    expect(element.shadowRoot!.getElementById(id)?.getAttribute('panel-role')).toBe('dialog')
  })
})

describe('a preset after the last day', () => {
  it('stays within it', () => {
    const today = new Date(2026, 11, 1)
    const max = new Date(2026, 10, 30)
    for (const name of ['Vandaag', 'Deze maand'])
      expect(presetRange(name, today, max)).toEqual({ from: '30-11-2026', to: '30-11-2026' })
  })
})

describe('a period field the host opens', () => {
  it('starts at the chosen period', async () => {
    const element = document.createElement('lintje-date-range')
    Object.assign(element, {
      label: 'Periode',
      value: { from: '05-03-2026', to: '09-03-2026' },
    })
    document.body.append(element)
    await element.updateComplete
    element.open = true
    await element.updateComplete
    expect(element.draft).toEqual({ from: '05-03-2026', to: '09-03-2026' })
    element.remove()
  })
})
