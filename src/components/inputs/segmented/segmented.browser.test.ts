/**
 * The row and the column in a real layout: a row wider than its room stands as a column, and
 * the room is the frame's own cell — in a settings row the control's column, not the host.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { TAB } from '../../../core/test-keys'
import './segmented'
import type { LintjeSegmented } from './segmented'

const SHORT = ['Week', 'Maand', 'Jaar'].map((label) => ({ value: label, label }))
const LONG = ['Afgelopen zeven dagen', 'Afgelopen dertig dagen', 'Afgelopen kwartaal'].map(
  (label) => ({ value: label, label }),
)

async function mount(props: Partial<LintjeSegmented>, width: number): Promise<LintjeSegmented> {
  const element = document.createElement('lintje-segmented') as LintjeSegmented
  Object.assign(element, { label: 'Periode', value: 'Week', options: SHORT }, props)
  element.style.width = `${width}px`
  document.body.append(element)
  await element.updateComplete
  await element.updateComplete
  return element
}

const frame = (element: LintjeSegmented): HTMLElement =>
  element.renderRoot.querySelector<HTMLElement>('.lintje-segmented')!

afterEach(() => {
  document.body.replaceChildren()
})

describe('lintje-segmented and its room', () => {
  it('stays a row while the options fit the host, and stands as a column when they do not', async () => {
    const element = await mount({}, 800)
    expect(frame(element).classList.contains('is-column')).toBe(false)
    element.style.width = '120px'
    // The observer reports after the frame's layout and measures in the next, so the third
    // frame sees its update.
    await new Promise(requestAnimationFrame)
    await new Promise(requestAnimationFrame)
    await new Promise(requestAnimationFrame)
    await element.updateComplete
    expect(frame(element).classList.contains('is-column')).toBe(true)
    expect(frame(element).getBoundingClientRect().right).toBeLessThanOrEqual(
      element.getBoundingClientRect().right,
    )
  })

  it('measures against the control cell of a settings row, not against the whole row', async () => {
    const element = await mount({ layout: 'row', options: LONG, value: LONG[0].value }, 800)
    expect(frame(element).classList.contains('is-column')).toBe(true)
    expect(frame(element).getBoundingClientRect().right).toBeLessThanOrEqual(
      element.getBoundingClientRect().right + 0.5,
    )
    // Options that fit the cell make a row again.
    element.options = SHORT
    element.value = 'Week'
    await element.updateComplete
    await element.updateComplete
    expect(frame(element).classList.contains('is-column')).toBe(false)
  })
})

describe('lintje-segmented with icons and a second line', () => {
  const VIEWS = [
    { value: 'lijst', label: 'Lijstweergave', icon: 'functioneel-kolommen' },
    { value: 'kalender', label: 'Kalenderweergave', icon: 'functioneel-kalender' },
    { value: 'kaart', label: 'Kaartweergave', icon: 'functioneel-locatiemarker' },
  ]
  const settle = async (element: LintjeSegmented): Promise<void> => {
    await new Promise(requestAnimationFrame)
    await new Promise(requestAnimationFrame)
    await new Promise(requestAnimationFrame)
    await element.updateComplete
  }
  const form = (element: LintjeSegmented): string =>
    ['is-icons', 'is-column'].find((name) => frame(element).classList.contains(name)) ?? 'row'

  it('drops its labels before it stands as a column, and takes them back with the room', async () => {
    const element = await mount({ options: VIEWS, value: 'lijst' }, 800)
    expect(form(element)).toBe('row')
    element.style.width = '200px'
    await settle(element)
    expect(form(element)).toBe('is-icons')
    const [first] = element.renderRoot.querySelectorAll<HTMLElement>('.lintje-segmented__option')
    expect(first.title).toBe('Lijstweergave')
    expect(first.getBoundingClientRect().width).toBeGreaterThanOrEqual(48)
    element.style.width = '100px'
    await settle(element)
    expect(form(element)).toBe('is-column')
    element.style.width = '800px'
    await settle(element)
    expect(form(element)).toBe('row')
    expect(first.hasAttribute('title')).toBe(false)
  })

  it('holds its form in the control cell of a settings row, update after update', async () => {
    const element = await mount({ layout: 'row', options: VIEWS, value: 'lijst' }, 560)
    await settle(element)
    expect(form(element)).toBe('is-icons')
    for (const value of ['kalender', 'kaart']) {
      element.value = value
      await element.updateComplete
      expect(form(element)).toBe('is-icons')
    }
    expect(frame(element).getBoundingClientRect().right).toBeLessThanOrEqual(
      element.getBoundingClientRect().right + 0.5,
    )
  })

  it('keeps its labels where one option has no icon', async () => {
    const mixed = [...VIEWS.slice(0, 2), { value: 'tabel', label: 'Tabelweergave' }]
    const element = await mount({ options: mixed, value: 'lijst' }, 200)
    await settle(element)
    expect(form(element)).toBe('is-column')
  })

  it('is one line higher with a second line', async () => {
    const parts = [
      {
        value: 'aanvraag',
        label: 'Aanvraag',
        sub: 'afgerond · 12 stukken',
        tone: 'success' as const,
      },
      { value: 'beoordeling', label: 'Beoordeling', sub: '4 stukken' },
    ]
    const element = await mount({ options: parts, value: 'aanvraag' }, 800)
    expect(frame(element).getBoundingClientRect().height).toBe(64)
    element.singleLine = true
    await element.updateComplete
    expect(frame(element).getBoundingClientRect().height).toBe(48)
  })
})

describe('lintje-segmented and the focus ring', () => {
  const options = (element: LintjeSegmented): HTMLElement[] => [
    ...element.renderRoot.querySelectorAll<HTMLElement>('.lintje-segmented__option'),
  ]
  const layer = (option: HTMLElement): number => Number(getComputedStyle(option).zIndex) || 0

  /**
   * Tabs onto "Week", beside the chosen "Maand": the ring is the keyboard's. From a field before
   * it: WebKit takes a key only in a document that holds the focus.
   */
  async function focusBesideChosen(element: LintjeSegmented): Promise<void> {
    const start = Object.assign(document.createElement('input'), { ariaLabel: 'Zoeken' })
    element.before(start)
    start.focus()
    await userEvent.keyboard(TAB)
    expect(element.shadowRoot!.activeElement).toBe(options(element)[0])
    expect(options(element)[0].matches(':focus-visible')).toBe(true)
  }

  it('lays the focused option over the chosen one in a row', async () => {
    const element = await mount({ value: 'Maand' }, 800)
    expect(frame(element).classList.contains('is-column')).toBe(false)
    await focusBesideChosen(element)
    const [focused, chosen] = options(element)
    expect(layer(focused)).toBeGreaterThan(layer(chosen))
  })

  it('lays the focused option over the chosen one in a column', async () => {
    const element = await mount({ value: 'Maand' }, 120)
    await new Promise(requestAnimationFrame)
    await new Promise(requestAnimationFrame)
    await element.updateComplete
    expect(frame(element).classList.contains('is-column')).toBe(true)
    await focusBesideChosen(element)
    const [focused, chosen] = options(element)
    expect(layer(focused)).toBeGreaterThan(layer(chosen))
  })
})
