/** The sortable list in a browser: a row dragged by its grip with a mouse and a finger, and the focus after. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cdp, page, server, userEvent } from 'vitest/browser'
import { deepActiveElement } from '../../../core/focus'
import './sortable-list'
import type { LintjeSortableList, SortableItem } from './sortable-list'
import { frames } from '../../../core/test-frames'

const ITEMS: SortableItem[] = [
  { id: 'naam', label: 'Naam' },
  { id: 'datum', label: 'Datum' },
  { id: 'status', label: 'Status' },
  { id: 'eigenaar', label: 'Eigenaar' },
]

async function mount(items: SortableItem[] = ITEMS): Promise<LintjeSortableList> {
  const element = Object.assign(document.createElement('lintje-sortable-list'), {
    items,
    name: 'kolommen',
    label: 'Volgorde van de kolommen',
  })
  element.style.width = '400px'
  document.body.append(element)
  await element.updateComplete
  return element
}

const rows = (element: LintjeSortableList): HTMLElement[] => [
  ...element.shadowRoot!.querySelectorAll<HTMLElement>('.lintje-sortable-list__row'),
]
const grip = (element: LintjeSortableList, id: string): HTMLElement =>
  element.shadowRoot!.querySelector<HTMLElement>(`.lintje-sortable-list__grip[data-id="${id}"]`)!
const labels = (element: LintjeSortableList): string[] =>
  [...element.shadowRoot!.querySelectorAll('.lintje-sortable-list__label')].map(
    (node) => node.textContent ?? '',
  )

function collect(element: LintjeSortableList, name: string): unknown[] {
  const details: unknown[] = []
  element.addEventListener(name, (event) => details.push((event as CustomEvent).detail))
  return details
}

async function settle(element: LintjeSortableList): Promise<void> {
  await element.updateComplete
  await frames()
  await element.updateComplete
}

afterEach(() => {
  document.body.replaceChildren()
})

describe('lintje-sortable-list with a mouse', () => {
  it('moves the first row below the last and gives its grip no focus it did not have', async () => {
    const element = await mount()
    const local = collect(element, 'lintje-change')
    const values = collect(element, 'lintje-values-change')
    const before = deepActiveElement()
    const last = rows(element)[3]!
    await userEvent.dragAndDrop(grip(element, 'naam'), last, {
      targetPosition: { x: 40, y: last.offsetHeight - 2 },
    })
    await settle(element)
    expect(labels(element)).toEqual(['Datum', 'Status', 'Eigenaar', 'Naam'])
    expect(local).toEqual([{ value: ['datum', 'status', 'eigenaar', 'naam'] }])
    expect(values).toEqual([{ kolommen: ['datum', 'status', 'eigenaar', 'naam'] }])
    expect(deepActiveElement()).toBe(before)
  })

  it('keeps the focus on a grip that had it before the drag', async () => {
    const element = await mount()
    grip(element, 'naam').focus()
    const last = rows(element)[3]!
    await userEvent.dragAndDrop(grip(element, 'naam'), last, {
      targetPosition: { x: 40, y: last.offsetHeight - 2 },
    })
    await settle(element)
    expect(labels(element)).toEqual(['Datum', 'Status', 'Eigenaar', 'Naam'])
    expect(deepActiveElement()).toBe(grip(element, 'naam'))
  })

  it('tells no order when a row is put down where it was picked up', async () => {
    const element = await mount()
    const local = collect(element, 'lintje-change')
    const second = rows(element)[1]!
    // A short drag that stays above the next row's middle.
    await userEvent.dragAndDrop(grip(element, 'datum'), second, {
      targetPosition: { x: 40, y: second.offsetHeight - 2 },
    })
    await settle(element)
    expect(labels(element)).toEqual(['Naam', 'Datum', 'Status', 'Eigenaar'])
    expect(local).toEqual([])
  })
})

describe('lintje-sortable-list with the keyboard', () => {
  it('moves a row down and keeps the focus on its grip at every step', async () => {
    const element = await mount()
    const local = collect(element, 'lintje-change')
    grip(element, 'datum').focus()
    await userEvent.keyboard(' ')
    await userEvent.keyboard('{ArrowDown}')
    await settle(element)
    expect(deepActiveElement()).toBe(grip(element, 'datum'))
    await userEvent.keyboard('{ArrowDown}')
    await userEvent.keyboard(' ')
    await settle(element)
    expect(labels(element)).toEqual(['Naam', 'Status', 'Eigenaar', 'Datum'])
    expect(local).toEqual([{ value: ['naam', 'status', 'eigenaar', 'datum'] }])
    expect(deepActiveElement()).toBe(grip(element, 'datum'))
    expect(grip(element, 'datum').getAttribute('aria-pressed')).toBe('false')
  })
})

// Playwright drives no touch in WebKit; Chromium takes it through the DevTools protocol.
describe.skipIf(server.browser !== 'chromium')('lintje-sortable-list with a finger', () => {
  async function touch(
    type: 'touchStart' | 'touchMove' | 'touchEnd',
    x: number,
    y: number,
  ): Promise<void> {
    // The test runs in a scaled frame; the protocol speaks in the page's coordinates.
    const frame = window.frameElement!.getBoundingClientRect()
    const scale = frame.width / window.innerWidth
    const touchPoints =
      type === 'touchEnd' ? [] : [{ x: frame.left + x * scale, y: frame.top + y * scale }]
    await cdp().send('Input.dispatchTouchEvent', { type, touchPoints })
  }

  it('moves a row by its grip, the others making room, without the page taking the gesture for a scroll', async () => {
    const element = await mount()
    const local = collect(element, 'lintje-change')
    const kinds: string[] = []
    const before = deepActiveElement()
    const start = grip(element, 'naam')
    start.addEventListener('pointerdown', (event) => kinds.push(event.pointerType))
    start.addEventListener('pointercancel', () => kinds.push('cancel'))
    const from = start.getBoundingClientRect()
    const to = rows(element)[2]!.getBoundingClientRect()
    const x = from.left + from.width / 2
    await touch('touchStart', x, from.top + from.height / 2)
    for (const step of [0.25, 0.5, 0.75, 1]) {
      const y = from.top + (to.bottom - 2 - from.top) * step
      await touch('touchMove', x, y)
    }
    await settle(element)
    // The rows it passed have moved up into its place; the one below stays.
    const step = rows(element)[1]!.offsetTop - rows(element)[0]!.offsetTop
    expect(rows(element).map((row) => row.style.transform)).toEqual([
      expect.stringMatching(/^translateY/),
      `translateY(${-step}px)`,
      `translateY(${-step}px)`,
      '',
    ])
    await touch('touchEnd', x, to.bottom - 2)
    await settle(element)
    expect(kinds).toEqual(['touch'])
    expect(labels(element)).toEqual(['Datum', 'Status', 'Naam', 'Eigenaar'])
    expect(local).toEqual([{ value: ['datum', 'status', 'naam', 'eigenaar'] }])
    expect(deepActiveElement()).toBe(before)
  })
})

const middle = (box: DOMRect): number => box.top + box.height / 2

/** The box of the first line of a text. */
function firstLine(text: Element): DOMRect {
  const range = document.createRange()
  range.selectNodeContents(text)
  return range.getClientRects()[0]!
}

/** The middles of a row's grip, its box and the first line of its label. */
function line(row: HTMLElement): number[] {
  const check = row.querySelector('lintje-checkbox')!.shadowRoot!
  return [
    middle(row.querySelector('.lintje-sortable-list__grip')!.getBoundingClientRect()),
    middle(check.querySelector('.lintje-choice__box')!.getBoundingClientRect()),
    middle(firstLine(check.querySelector('.lintje-choice__label')!)),
  ]
}

describe('lintje-sortable-list rows', () => {
  afterEach(() => {
    document.documentElement.style.fontSize = ''
  })

  it('stand at the touch height on one line and grow with a label that wraps', async () => {
    const element = await mount()
    const touchHeight = rows(element)[0]!.getBoundingClientRect().height
    expect(touchHeight).toBe(48)
    element.checkable = true
    element.items = [
      { id: 'naam', label: 'Naam' },
      { id: 'lang', label: 'Datum van de laatste wijziging door de behandelaar van de aanvraag' },
    ]
    await settle(element)
    const [short, long] = rows(element).map((row) => row.getBoundingClientRect())
    expect(short!.height).toBe(touchHeight)
    expect(long!.height).toBeGreaterThan(touchHeight)
    const label = rows(element)[1]!.querySelector('lintje-checkbox')!
    const text = label.shadowRoot!.querySelector('.lintje-choice__label')!.getBoundingClientRect()
    expect(text.bottom).toBeLessThanOrEqual(long!.bottom)
  })

  // At the default size and at 200 %: a larger letter makes the row and its line taller alike.
  for (const size of ['', '32px']) {
    it(`keep grip, box and the first line of a label on one line${size ? ' at 200 %' : ''}`, async () => {
      document.documentElement.style.fontSize = size
      const element = await mount()
      element.checkable = true
      element.items = [
        { id: 'naam', label: 'Naam' },
        { id: 'lang', label: 'Datum van de laatste wijziging door de behandelaar van de aanvraag' },
      ]
      await settle(element)
      const [short, long] = rows(element)
      const one = middle(short!.getBoundingClientRect())
      for (const at of line(short!)) expect(Math.abs(at - one)).toBeLessThan(2)
      const [atGrip, atBox, atFirst] = line(long!)
      expect(Math.abs(atGrip! - atFirst!)).toBeLessThan(2)
      expect(Math.abs(atBox! - atFirst!)).toBeLessThan(2)
      expect(atFirst!).toBeLessThan(middle(long!.getBoundingClientRect()) - 10)
      // The row is as tall as the label's text and its own padding and border, no more.
      const style = getComputedStyle(long!)
      const edges = ['paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth'] as const
      const around = edges.reduce((sum, edge) => sum + parseFloat(style[edge]), 0)
      const text = long!
        .querySelector('lintje-checkbox')!
        .shadowRoot!.querySelector('.lintje-choice__label')!
        .getBoundingClientRect()
      expect(long!.getBoundingClientRect().height).toBeCloseTo(text.height + around, 0)
      // The grip's hit area is the row's height.
      const hit = getComputedStyle(grip(element, 'lang'), '::after')
      expect(parseFloat(hit.height)).toBeCloseTo(long!.getBoundingClientRect().height, 0)
    })
  }
})

describe('lintje-sortable-list with a row that opens, at 390 px', () => {
  const viewport = { width: window.innerWidth, height: window.innerHeight }
  // WebKit resizes the frame after `viewport()` resolves.
  async function resize(width: number, height: number): Promise<void> {
    await page.viewport(width, height)
    await expect.poll(() => window.innerWidth).toBe(width)
  }
  afterEach(async () => {
    await resize(viewport.width, viewport.height)
    document.body.style.removeProperty('margin')
  })

  it('lifts the row only from the grip in its header, never from its content or the strip beside it', async () => {
    const element = Object.assign(document.createElement('lintje-sortable-list'), {
      label: 'Stukken',
      items: [
        { id: 'brief', label: 'Brief', content: 'brief', open: true, sub: '2 pagina’s' },
        { id: 'tekening', label: 'Tekening', content: 'tekening' },
      ],
    })
    element.innerHTML =
      '<p slot="brief">De aanvraag zelf, ondertekend door de aanvrager, met de bijlagen.</p>' +
      '<p slot="tekening">Plattegrond.</p>'
    document.body.style.margin = '0'
    document.body.append(element)
    await element.updateComplete
    // Mounted first, then narrowed: WebKit keeps a stale media query otherwise.
    await resize(390, 800)
    const row = rows(element)[0]!
    const head = row
      .querySelector<HTMLElement>('.lintje-sortable-list__head')!
      .getBoundingClientRect()
    const body = row.querySelector<HTMLElement>('.lintje-disclosure__body')!.getBoundingClientRect()
    const toggle = row.querySelector<HTMLElement>('.lintje-sortable-list__toggle')!
    expect(body.height).toBeGreaterThan(0)
    // The grip is 48 px wide against the edge, the title button at least 48 px high.
    expect(grip(element, 'brief').getBoundingClientRect().width).toBeCloseTo(48, 0)
    expect(toggle.getBoundingClientRect().height).toBeGreaterThanOrEqual(48)
    // The content stays in line with the title.
    const title = toggle.querySelector('.lintje-sortable-list__title')!.getBoundingClientRect()
    const text = element.querySelector('p')!.getBoundingClientRect()
    expect(text.left).toBeCloseTo(title.left, 0)
    const at = (x: number, y: number) => element.shadowRoot!.elementFromPoint(x, y)
    // In the grip's column: the grip down to the header's bottom, then no longer.
    expect(at(24, head.bottom - 2)).toBe(grip(element, 'brief'))
    expect(at(24, body.top + body.height / 2)).not.toBe(grip(element, 'brief'))
    expect(getComputedStyle(at(24, body.top + body.height / 2)!).touchAction).not.toBe('none')
    expect(document.elementFromPoint(text.left + 4, text.top + 4)).toBe(element.querySelector('p'))

    const values = collect(element, 'lintje-values-change')
    await userEvent.dragAndDrop(element.querySelector('p')!, rows(element)[1]!)
    await settle(element)
    expect(rows(element).map((entry) => entry.dataset.id)).toEqual(['brief', 'tekening'])
    expect(values).toEqual([])
  })
})

describe('new items during a drag', () => {
  /** A made-up pointer cannot be captured: without this the press throws before the drag begins. */
  beforeEach(() => {
    vi.spyOn(Element.prototype, 'setPointerCapture').mockImplementation(() => {})
  })
  afterEach(() => vi.restoreAllMocks())

  it.each([
    ['keeps the drag while the rows are as high', false, 'Bee'],
    ['ends the drag when a row beside it opens', true, 'Bee'],
    ['ends the drag when a title beside it wraps', false, 'Een heel lange titel '.repeat(8)],
  ])('%s', async (_, open, label) => {
    const rowsOf = (opened: boolean, title: string): SortableItem[] => [
      { id: 'a', label: 'A', content: 'a', open: opened },
      // Another word on one line leaves the row as high as it was.
      { id: 'b', label: title },
      { id: 'c', label: 'C' },
    ]
    const element = await mount(rowsOf(false, 'B'))
    element.checkable = true
    await settle(element)
    const local = collect(element, 'lintje-change')
    const from = grip(element, 'c')
    const y = from.getBoundingClientRect().top + 10
    const send = (type: string, clientY: number): boolean =>
      from.dispatchEvent(
        new PointerEvent(type, { bubbles: true, composed: true, button: 0, pointerId: 1, clientY }),
      )
    send('pointerdown', y)
    send('pointermove', y - 60)
    await settle(element)
    element.items = rowsOf(open, label)
    await settle(element)
    send('pointerup', y - 60)
    await settle(element)
    expect(local).toHaveLength(open || label !== 'Bee' ? 0 : 1)
  })

  it('ends the drag, so no other row is moved', async () => {
    const element = await mount()
    const local = collect(element, 'lintje-change')
    const from = grip(element, 'datum')
    const y = from.getBoundingClientRect().top + 10
    const send = (type: string, clientY: number): boolean =>
      from.dispatchEvent(
        new PointerEvent(type, { bubbles: true, composed: true, button: 0, pointerId: 1, clientY }),
      )
    send('pointerdown', y)
    send('pointermove', y + 60)
    await settle(element)
    element.items = [{ id: 'nieuw', label: 'Nieuw' }, ...ITEMS]
    await settle(element)
    send('pointerup', y + 60)
    await settle(element)
    expect(local).toEqual([])
    expect(labels(element)).toEqual(['Nieuw', 'Naam', 'Datum', 'Status', 'Eigenaar'])
  })
})
