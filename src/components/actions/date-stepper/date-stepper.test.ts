/** The day stepper: what it shows, what it asks, where it stops, and the calendar's way back. */
import { afterEach, describe, expect, it } from 'vitest'
import './date-stepper'
import type { LintjeDateStepper } from './date-stepper'

// A calendar left open would be an open layer under the next test's.
afterEach(() => document.body.replaceChildren())

async function mount(props: Partial<LintjeDateStepper> = {}): Promise<LintjeDateStepper> {
  const element = Object.assign(document.createElement('lintje-date-stepper'), {
    today: '2026-12-07',
    ...props,
  })
  document.body.append(element)
  await element.updateComplete
  return element
}

const steps = (element: LintjeDateStepper): HTMLButtonElement[] => [
  ...element.shadowRoot!.querySelectorAll<HTMLButtonElement>('.lintje-date-stepper__step'),
]
const date = (element: LintjeDateStepper): HTMLButtonElement =>
  element.shadowRoot!.querySelector('.lintje-date-stepper__date')!
const text = (element: LintjeDateStepper): string =>
  element.shadowRoot!.querySelector('.lintje-date-stepper__text')!.textContent!.trim()
const cell = (element: LintjeDateStepper, day: number): HTMLElement =>
  [...element.shadowRoot!.querySelectorAll<HTMLElement>('.lintje-month-grid__day')].find(
    (node) => node.textContent!.trim() === String(day),
  )!
const todayLink = (element: LintjeDateStepper): HTMLButtonElement | null =>
  element.shadowRoot!.querySelector('.lintje-date-stepper__foot .lintje-button')

function listen(element: LintjeDateStepper): string[] {
  const seen: string[] = []
  element.addEventListener('lintje-date-change', (event) =>
    seen.push((event as CustomEvent).detail.value),
  )
  return seen
}

describe('lintje-date-stepper', () => {
  it('shows today without a value, and names the three controls as a group', async () => {
    const element = await mount()
    expect(text(element)).toBe('Vandaag, maandag 7 december')
    const group = element.shadowRoot!.querySelector('[role="group"]')!
    expect(group.getAttribute('aria-label')).toBe('Dag')
    expect(steps(element).map((step) => step.getAttribute('aria-label'))).toEqual([
      'Vorige dag',
      'Volgende dag',
    ])
  })

  it('writes another day in full, with the year when it is not this one', async () => {
    const element = await mount({ value: '2026-12-03' })
    expect(text(element)).toBe('Donderdag 3 december')
    element.value = '2027-01-04'
    await element.updateComplete
    expect(text(element)).toBe('Maandag 4 januari 2027')
  })

  it('steps a day, shows it at once, asks the host and says the new day', async () => {
    const element = await mount({ value: '2026-12-03' })
    const seen = listen(element)
    steps(element)[1].click()
    await element.updateComplete
    expect(seen).toEqual(['2026-12-04'])
    expect(element.value).toBe('2026-12-04')
    expect(text(element)).toBe('Vrijdag 4 december')
    steps(element)[0].click()
    steps(element)[0].click()
    await element.updateComplete
    expect(seen).toEqual(['2026-12-04', '2026-12-03', '2026-12-02'])
    await expect
      .poll(() => element.shadowRoot!.querySelector('[role="status"]')!.textContent)
      .toBe('Woensdag 2 december')
  })

  it('stops at min and max: the arrow stays in the tab order and does nothing', async () => {
    const element = await mount({ min: '2026-12-06', max: '2026-12-07' })
    const seen = listen(element)
    const [back, on] = steps(element)
    expect(on.getAttribute('aria-disabled')).toBe('true')
    expect(on.disabled).toBe(false)
    expect(back.hasAttribute('aria-disabled')).toBe(false)
    on.click()
    expect(seen).toEqual([])
    back.click()
    back.click()
    await element.updateComplete
    expect(seen).toEqual(['2026-12-06'])
    expect(back.getAttribute('aria-disabled')).toBe('true')
  })

  it('opens the calendar on the shown day and closes it on a pick', async () => {
    const element = await mount({ value: '2026-12-03' })
    const seen = listen(element)
    expect(date(element).getAttribute('aria-expanded')).toBe('false')
    date(element).click()
    await element.updateComplete
    expect(element.open).toBe(true)
    expect(date(element).getAttribute('aria-expanded')).toBe('true')
    expect(cell(element, 3).getAttribute('aria-selected')).toBe('true')
    cell(element, 12).click()
    await element.updateComplete
    expect(seen).toEqual(['2026-12-12'])
    expect(element.open).toBe(false)
    expect(element.shadowRoot!.activeElement).toBe(date(element))
  })

  it('takes a focus on the host on the date, not on the first arrow', async () => {
    const element = await mount()
    element.focus()
    expect(element.shadowRoot!.activeElement).toBe(date(element))
  })

  it('draws its icons at 16 px and turns the chevron up while the calendar is open', async () => {
    const element = await mount()
    const icons = () => [...date(element).querySelectorAll('svg')]
    expect(icons().map((icon) => icon.getAttribute('width'))).toEqual(['16', '16'])
    expect(icons()[1]!.classList.contains('lintje-icon--rotate-180')).toBe(false)
    date(element).click()
    await element.updateComplete
    expect(icons()[1]!.classList.contains('lintje-icon--rotate-180')).toBe(true)
  })

  it('does not pick a day past max, and picking the shown day asks nothing', async () => {
    const element = await mount({ value: '2026-12-03', max: '2026-12-07' })
    const seen = listen(element)
    date(element).click()
    await element.updateComplete
    cell(element, 9).click()
    await element.updateComplete
    expect(element.open).toBe(true)
    cell(element, 3).click()
    await element.updateComplete
    expect(seen).toEqual([])
    expect(element.open).toBe(false)
  })

  it('offers the way back to today under the calendar, only from another day', async () => {
    const element = await mount({ value: '2026-12-03' })
    const seen = listen(element)
    date(element).click()
    await element.updateComplete
    todayLink(element)!.click()
    await element.updateComplete
    expect(seen).toEqual(['2026-12-07'])
    date(element).click()
    await element.updateComplete
    expect(todayLink(element)).toBeNull()
  })

  it('leaves the link out when today lies outside the bounds', async () => {
    const element = await mount({ value: '2026-12-03', max: '2026-12-05' })
    date(element).click()
    await element.updateComplete
    expect(todayLink(element)).toBeNull()
  })

  it('pages the calendar by month without changing the day', async () => {
    const element = await mount({ value: '2026-12-03' })
    const seen = listen(element)
    date(element).click()
    await element.updateComplete
    element.shadowRoot!.querySelector<HTMLElement>('.lintje-month-head__nav')!.click()
    await element.updateComplete
    expect(element.shadowRoot!.querySelector('.lintje-month-head__label')!.textContent).toContain(
      'november 2026',
    )
    expect(seen).toEqual([])
  })

  it('holds a day past the bounds inside them, so an arrow still steps', async () => {
    const element = await mount({ value: '2026-12-10', max: '2026-12-07' })
    const seen = listen(element)
    expect(text(element)).toBe('Vandaag, maandag 7 december')
    const [back, on] = steps(element)
    expect(back.hasAttribute('aria-disabled')).toBe(false)
    expect(on.getAttribute('aria-disabled')).toBe('true')
    back.click()
    expect(seen).toEqual(['2026-12-06'])
  })

  it('shows today when the value is no day', async () => {
    const element = await mount({ value: '2026-02-31' })
    expect(text(element)).toBe('Vandaag, maandag 7 december')
  })

  it('turns an open calendar to a day the host sets meanwhile', async () => {
    const element = await mount({ value: '2026-12-03' })
    date(element).click()
    await element.updateComplete
    element.value = '2027-01-04'
    await element.updateComplete
    expect(element.shadowRoot!.querySelector('.lintje-month-head__label')!.textContent).toContain(
      'januari 2027',
    )
    expect(cell(element, 4).getAttribute('aria-selected')).toBe('true')
  })

  it('draws the month of the day when the host opens the calendar', async () => {
    const element = await mount({ value: '2026-10-03', open: true })
    expect(element.shadowRoot!.querySelector('.lintje-month-head__label')!.textContent).toContain(
      'oktober 2026',
    )
  })

  it('tells the host the day it shows when a held-back day is chosen', async () => {
    const element = await mount({ value: '2026-12-10', max: '2026-12-07' })
    const seen = listen(element)
    date(element).click()
    await element.updateComplete
    cell(element, 7).click()
    expect(seen).toEqual(['2026-12-07'])
  })
})

describe('the date button', () => {
  it('names the calendar while it is open, in its own root', async () => {
    const element = await mount({ value: '2026-12-03' })
    expect(date(element).hasAttribute('aria-controls')).toBe(false)
    date(element).click()
    await element.updateComplete
    const id = date(element).getAttribute('aria-controls')!
    expect(element.shadowRoot!.getElementById(id)?.getAttribute('panel-role')).toBe('dialog')
  })
})

describe('the day arrows’ names', () => {
  it('stand in Lintje’s tooltip', async () => {
    const element = await mount()
    expect(
      steps(element).map((step) => step.closest('lintje-tooltip')?.getAttribute('text')),
    ).toEqual(['Vorige dag', 'Volgende dag'])
  })
})
