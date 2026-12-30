/**
 * The ring of the focus is whole and stands on what has the focus (WCAG 2.4.7): no scroll box
 * cuts it and no neighbour covers it, and it keeps its inner line where a box round the control
 * draws it. And the links of a list each keep the 24 px target that a
 * finger aims at (2.5.8).
 */
import { afterEach, describe, expect, it } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import { deepActiveElement, holdsFocus } from '../../core/focus'
import { SHIFT_TAB, TAB } from '../../core/test-keys'
import '../../components/actions/button/button'
import '../../components/actions/menu-button/menu-button'
import '../../components/content/attachment/attachment'
import '../../components/frame/hero/hero'
import '../../components/frame/page-header/page-header'
import '../../components/inputs/checkbox/checkbox'
import '../../components/inputs/find/find'
import '../../components/inputs/radio-group/radio-group'
import '../../components/inputs/slot-picker/slot-picker'
import '../../components/inputs/tag-input/tag-input'
import '../../components/inputs/text-editor/text-editor'
import '../../components/inputs/toggle/toggle'
import '../../components/tables/card/card'
import '../../components/tables/data-table/data-table'
import '../../components/inputs/text-input/text-input'
import '../../components/inputs/number-input/number-input'
import '../../components/inputs/textarea/textarea'
import '../../components/tables/list/list'
import '../../components/tables/tree-view/tree-view'
import '../../components/graph/graph/graph'
import '../../components/map/map/map'
import type { GraphData, MapData } from '../../types'
import '../../components/chat/chat-composer/chat-composer'
import '../../components/forms/error-summary/error-summary'
import '../../components/tables/link-list/link-list'
import '../../components/frame/shell/shell'
import '../../components/inputs/range/range'
import '../../components/inputs/select/select'
import '../../components/overlays/dialog/dialog'
import '../../components/overlays/drawer/drawer'
import '../../components/overlays/modal/modal'
import '../../components/filters/filter-column/filter-column'
import type { FilterColumnData, FilterDefinition } from '../../types'

type Updating = HTMLElement & { updateComplete?: Promise<unknown> }

async function append<T extends HTMLElement>(element: T): Promise<T> {
  document.body.append(element)
  await (element as Updating).updateComplete
  return element
}

/** A control before the element: a click on it gives the test's frame the keyboard in WebKit. */
async function start(): Promise<void> {
  const before = Object.assign(document.createElement('button'), { textContent: 'Begin' })
  document.body.prepend(before)
  await userEvent.click(before)
}

const shadow = <T extends Element = HTMLElement>(host: Element, selector: string): T =>
  host.shadowRoot!.querySelector<T>(selector)!

/** What draws the ring of the focused element: itself, or the nearest box round it that does. */
function ringOf(element: Element | null): HTMLElement | null {
  let node: Node | null = element
  while (node) {
    if (node instanceof HTMLElement) {
      const style = getComputedStyle(node)
      if (style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0) return node
    }
    node = node.parentNode instanceof ShadowRoot ? node.parentNode.host : node.parentNode
  }
  return null
}

/** The box the ring takes: the element's, out by its offset and its width. */
function ringBox(element: HTMLElement): DOMRect {
  const style = getComputedStyle(element)
  const out = parseFloat(style.outlineOffset) + parseFloat(style.outlineWidth)
  const box = element.getBoundingClientRect()
  return new DOMRect(box.x - out, box.y - out, box.width + 2 * out, box.height + 2 * out)
}

const within = (inner: DOMRect, outer: DOMRect): boolean =>
  inner.top >= outer.top - 0.5 &&
  inner.bottom <= outer.bottom + 0.5 &&
  inner.left >= outer.left - 0.5 &&
  inner.right <= outer.right + 0.5

/** A computed colour as 0–255 channels, whatever syntax the browser writes it in. */
function rgbOf(colour: string): number[] {
  const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
  context.fillStyle = colour
  context.fillRect(0, 0, 1, 1)
  return Array.from(context.getImageData(0, 0, 1, 1).data.slice(0, 3))
}

/** A token's colour on this page. */
function channels(token: string): number[] {
  const probe = document.createElement('span')
  probe.style.color = `var(${token})`
  document.body.append(probe)
  const colour = getComputedStyle(probe).color
  probe.remove()
  return rgbOf(colour)
}

/** How many pixels of a picture of the element have the colour, in each half: left and right. */
async function colouredHalves(element: HTMLElement, rgb: number[]): Promise<[number, number]> {
  const base64 = await page.screenshot({ element, save: false })
  const blob = await (await fetch(`data:image/png;base64,${base64}`)).blob()
  const picture = await createImageBitmap(blob)
  const canvas = document.createElement('canvas')
  canvas.width = picture.width
  canvas.height = picture.height
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  context.drawImage(picture, 0, 0)
  const { data } = context.getImageData(0, 0, picture.width, picture.height)
  const halves: [number, number] = [0, 0]
  for (let index = 0; index < data.length; index += 4) {
    const near = rgb.every((value, channel) => Math.abs(data[index + channel]! - value) < 40)
    if (near) halves[(index / 4) % picture.width < picture.width / 2 ? 0 : 1]++
  }
  return halves
}

afterEach(async () => {
  await page.viewport(1440, 900)
  document.body.replaceChildren()
  delete document.documentElement.dataset.mode
  delete document.documentElement.dataset.styleVersion
})

const GRAPH: GraphData = {
  title: 'Samenwerking',
  description: 'Een ministerie met twee diensten.',
  types: [{ key: 'org', label: 'Organisatie', icon: 'gebouwen-basis-kantoorgebouw' }],
  nodes: [
    { id: 'min', label: 'Ministerie van Wonen', type: 'org' },
    { id: 'a', label: 'Dienst Subsidies', type: 'org' },
  ],
  edges: [{ from: 'min', to: 'a' }],
}

const MAP: MapData = {
  title: 'Loketten',
  variant: 'points',
  geo: 'netherlands',
  unit: 'aanvragen',
  description: 'Loketten in Nederland.',
  values: [{ id: 'utr', label: 'Loket Utrecht', value: 12, lon: 5.12, lat: 52.09 }],
}

describe('the ring of the focus', () => {
  it('stays whole on the first and the last field in the scroll box of lintje-dialog', async () => {
    await page.viewport(1440, 600)
    await start()
    const dialog = Object.assign(document.createElement('lintje-dialog'), {
      heading: 'Gegevens van de aanvrager',
      wide: true,
    })
    // Selects without a visible label: the first box stands at the top of the scroll box, and its
    // ring 5 px outside it.
    const labels = ['Regio', 'Soort loket', 'Periode', 'Behandelaar', 'Status', 'Bron']
    for (const label of [...labels, ...labels.map((label) => `${label}, tweede`)]) {
      const select = Object.assign(document.createElement('lintje-select'), {
        label,
        hideLabel: true,
        value: 'a',
        options: [
          { value: 'a', label: 'Alle' },
          { value: 'b', label: 'Een' },
        ],
      })
      select.style.width = '100%'
      dialog.append(select)
    }
    dialog.open = true
    await append(dialog)
    const body = shadow(dialog, '.lintje-dialog__body')
    await expect.poll(() => body.scrollHeight > body.clientHeight).toBe(true)
    // The first field has the focus; from the keyboard, so the ring shows in every browser.
    await expect.poll(() => holdsFocus(dialog.querySelector('lintje-select')!)).toBe(true)
    await userEvent.keyboard(TAB)
    await userEvent.keyboard(SHIFT_TAB)
    const first = ringOf(deepActiveElement())!
    expect(getComputedStyle(first).outlineWidth).toBe('3px')
    expect(within(ringBox(first), body.getBoundingClientRect()), 'the first field').toBe(true)
    for (let step = 0; step < 11; step++) await userEvent.keyboard(TAB)
    const last = ringOf(deepActiveElement())!
    expect(last).not.toBe(first)
    await expect.poll(() => within(ringBox(last), body.getBoundingClientRect())).toBe(true)
    body.scrollTop = body.scrollHeight
    expect(within(ringBox(last), body.getBoundingClientRect()), 'the last field').toBe(true)
  })

  it('lies over the other half of a split lintje-menu-button', async () => {
    await start()
    const menu = Object.assign(document.createElement('lintje-menu-button'), {
      split: true,
      variant: 'primary',
      label: 'Downloaden',
      action: 'docx',
      items: [{ value: 'pdf', label: 'Als pdf' }],
    })
    await append(menu)
    const main = shadow(menu, '.lintje-menu-button__main')
    const arrow = shadow(menu, '.lintje-menu-button__trigger--split')
    const over = (top: HTMLElement, under: HTMLElement): boolean =>
      getComputedStyle(top).position !== 'static' &&
      Number(getComputedStyle(top).zIndex) > (Number(getComputedStyle(under).zIndex) || 0)
    await userEvent.keyboard(TAB)
    await expect.poll(() => deepActiveElement()).toBe(main)
    expect(getComputedStyle(main).outlineWidth).toBe('3px')
    // The ring reaches over the other half, and is drawn above it.
    expect(ringBox(main).right).toBeGreaterThan(arrow.getBoundingClientRect().left)
    expect(over(main, arrow)).toBe(true)
    await userEvent.keyboard(TAB)
    await expect.poll(() => deepActiveElement()).toBe(arrow)
    expect(ringBox(arrow).left).toBeLessThan(main.getBoundingClientRect().right)
    expect(over(arrow, main)).toBe(true)
  })

  it.each(['lintje-graph', 'lintje-map'] as const)(
    'lies over the next button of the zoom stack in %s',
    async (tag) => {
      await start()
      const element = Object.assign(document.createElement(tag), {
        data: tag === 'lintje-graph' ? GRAPH : MAP,
      })
      element.style.cssText = 'display: block; width: 640px'
      await append(element)
      const prefix = tag === 'lintje-graph' ? 'lintje-graph' : 'lintje-map-chart'
      const zoom = (label: string): HTMLElement | null =>
        element.shadowRoot!.querySelector<HTMLElement>(
          `.${prefix}__zoom-button[aria-label="${label}"]`,
        )
      await expect.poll(() => zoom('Inzoomen')).not.toBeNull()
      const zoomIn = zoom('Inzoomen')!
      const zoomOut = zoom('Uitzoomen')!
      for (let step = 0; step < 20 && deepActiveElement() !== zoomIn; step++)
        await userEvent.keyboard(TAB)
      expect(deepActiveElement()).toBe(zoomIn)
      const over = (top: HTMLElement, under: HTMLElement): boolean =>
        getComputedStyle(top).position !== 'static' &&
        Number(getComputedStyle(top).zIndex) > (Number(getComputedStyle(under).zIndex) || 0)
      // The ring reaches over the button under it, and is drawn above it.
      expect(ringBox(zoomIn).bottom).toBeGreaterThan(zoomOut.getBoundingClientRect().top)
      expect(over(zoomIn, zoomOut)).toBe(true)
    },
  )

  it('stands round the handle of lintje-range with the focus, not round the bar', async () => {
    await start()
    const range = Object.assign(document.createElement('lintje-range'), {
      label: 'Openingstijd',
      steps: ['8:00', '10:00', '12:00', '14:00', '16:00'],
      from: 0,
      to: 4,
    })
    range.style.width = '400px'
    await append(range)
    const [from, to] = range.shadowRoot!.querySelectorAll<HTMLElement>('.lintje-range__input')
    await userEvent.keyboard(TAB)
    await userEvent.keyboard(TAB)
    await expect.poll(() => deepActiveElement()).toBe(to)
    expect(getComputedStyle(to!).outlineStyle).toBe('none')
    expect(getComputedStyle(from!).outlineStyle).toBe('none')
    // The first handle at the start, the second at the end: only the end has the ring's colour.
    const [start_, end] = await colouredHalves(range, channels('--color-focus'))
    expect(end, 'the ring round the second handle').toBeGreaterThan(20)
    expect(start_, 'no ring round the first handle').toBe(0)
  })

  it('rings the completion the keys stand on in lintje-chat-composer, not the one pointed at', async () => {
    const composer = Object.assign(document.createElement('lintje-chat-composer'), {
      vocabulary: [
        { label: 'Amsterdam Centrum', kind: 'loket' },
        { label: 'Amstelveen', kind: 'gemeente' },
        { label: 'Ameland', kind: 'gemeente' },
      ],
    })
    // Low on the page: the completions open above the box.
    composer.style.width = '480px'
    composer.style.marginTop = '320px'
    await append(composer)
    const field = shadow(composer, '.lintje-chat-composer__input')
    await userEvent.click(field)
    await userEvent.keyboard('Am')
    const rows = (): HTMLElement[] => [
      ...composer.shadowRoot!.querySelectorAll<HTMLElement>('.lintje-chat-composer__completion'),
    ]
    await expect.poll(() => rows().length).toBe(3)
    await userEvent.keyboard('{ArrowDown}')
    await expect.poll(() => rows()[1]!.classList.contains('is-active')).toBe(true)
    const active = getComputedStyle(rows()[1]!)
    expect(active.outlineStyle).toBe('solid')
    expect(active.outlineWidth).toBe('3px')
    expect(rgbOf(active.outlineColor)).toEqual(channels('--color-focus'))
    await userEvent.hover(rows()[2]!)
    expect(rows()[2]!.classList.contains('is-active')).toBe(false)
    expect(getComputedStyle(rows()[2]!).outlineStyle).toBe('none')
  })
})

describe('the links of a list', () => {
  it('are each at least 24 px high in lintje-error-summary', async () => {
    const summary = Object.assign(document.createElement('lintje-error-summary'), {
      items: [
        { field: 'voornaam', label: 'Voornaam', message: 'Vul je voornaam in.' },
        {
          field: 'postcode',
          label: 'Postcode',
          message: 'Een postcode is vier cijfers en twee letters.',
        },
        { field: 'plaats', label: 'Plaats', message: 'Vul je woonplaats in.' },
      ],
    })
    await append(summary)
    const links = [
      ...summary.shadowRoot!.querySelectorAll<HTMLElement>('.lintje-error-summary__link'),
    ]
    expect(links).toHaveLength(3)
    for (const link of links) expect(link.getBoundingClientRect().height).toBeGreaterThanOrEqual(24)
  })

  it('are each at least 24 px high in lintje-link-list', async () => {
    const list = Object.assign(document.createElement('lintje-link-list'), {
      items: [
        { label: 'Nieuws', href: '#nieuws' },
        { label: 'Agenda', href: '#agenda' },
      ],
    })
    await append(list)
    const links = [...list.shadowRoot!.querySelectorAll<HTMLElement>('.lintje-link-list__link')]
    expect(links).toHaveLength(2)
    for (const link of links) expect(link.getBoundingClientRect().height).toBeGreaterThanOrEqual(24)
  })
})

/** A colour as this browser writes it, alpha included, so `transparent` is a colour too. */
/* --- A control inside the frame that rings it ---------------------------------- */

/** A control whose ring its frame draws: in the new style it draws no line of its own. */
const FRAMED: {
  name: string
  mount: () => Promise<HTMLElement>
  target: (element: HTMLElement) => HTMLElement
}[] = [
  {
    name: 'the title of lintje-list',
    mount: () =>
      lit('lintje-list', (list) =>
        Object.assign(list, { items: [{ id: 'a', title: 'Eerste', href: '#eerste' }] }),
      ),
    target: (element) => shadow(element, '.lintje-list__title'),
  },
  {
    name: 'an item of lintje-tree-view',
    mount: () =>
      lit('lintje-tree-view', (tree) =>
        Object.assign(tree, { label: 'Organisaties', nodes: [{ id: 'a', label: 'Rijk' }] }),
      ),
    target: (element) => shadow(element, '.lintje-tree__item'),
  },
  {
    name: 'the input of lintje-tag-input',
    mount: () => lit('lintje-tag-input', (tags) => Object.assign(tags, { label: 'Trefwoorden' })),
    target: (element) => shadow(element, '.lintje-tag-input__input'),
  },
  {
    name: 'the control of lintje-find',
    mount: () => lit('lintje-find', (find) => Object.assign(find, { label: 'Zoeken in de tekst' })),
    target: (element) => shadow(element, '.lintje-find__control'),
  },
  {
    name: 'the surface of lintje-text-editor',
    mount: () =>
      lit('lintje-text-editor', (editor) => Object.assign(editor, { label: 'Toelichting' })),
    target: (element) => shadow(element, '.lintje-text-editor__surface'),
  },
  {
    name: 'the plain lintje-textarea',
    mount: () =>
      lit('lintje-textarea', (area) =>
        Object.assign(area, { label: 'Toelichting', variant: 'plain' }),
      ),
    target: (element) => shadow(element, '.lintje-textarea__control'),
  },
  {
    name: 'the chip of lintje-attachment that is a link',
    mount: () =>
      lit('lintje-attachment', (chip) =>
        Object.assign(chip, {
          data: { id: '1', name: 'besluit.pdf', state: 'done', href: '#besluit' },
        }),
      ),
    target: (element) => shadow(element, '.lintje-attachment__main'),
  },
  {
    name: 'the link of lintje-card',
    mount: () =>
      lit('lintje-card', (card) =>
        Object.assign(card, { data: { id: '1', title: 'Aanvragen', href: '#aanvragen' } }),
      ),
    target: (element) => shadow(element, '.lintje-card__link'),
  },
  {
    name: 'a handle of lintje-range',
    mount: () =>
      lit('lintje-range', (range) =>
        Object.assign(range, {
          label: 'Openingstijd',
          steps: ['8:00', '10:00', '12:00'],
          from: 0,
          to: 2,
        }),
      ),
    target: (element) => shadow(element, '.lintje-range__input'),
  },
]

describe.each(FRAMED)('$name, with the focus in the new style', (row) => {
  it('draws no line of its own: the ring is its frame’s', async () => {
    document.documentElement.dataset.styleVersion = 'new'
    await start()
    const element = await row.mount()
    await expect.poll(() => element.dataset.styleVersion).toBe('new')
    const target = row.target(element)
    for (let step = 0; step < 6 && deepActiveElement() !== target; step++)
      await userEvent.keyboard(TAB)
    expect(deepActiveElement()).toBe(target)
    expect(getComputedStyle(target).boxShadow).toBe('none')
  })
})

function normalised(colour: string): string {
  const probe = document.createElement('span')
  probe.style.color = colour
  document.body.append(probe)
  const written = getComputedStyle(probe).color
  probe.remove()
  return written
}

/** The shadows of a computed `box-shadow`: colour, spread and whether it is inset. */
function shadowsOf(value: string): { colour: string; spread: number; inset: boolean }[] {
  if (value === 'none') return []
  return value.split(/,(?![^(]*\))/).map((part) => {
    const [, colour = '', rest = ''] =
      /^\s*((?:rgba?|color|oklch|lab|hsla?)\([^)]*\)|\S+)\s+(.*)$/.exec(part) ?? []
    const lengths = rest.split(/\s+/).filter((word) => word.endsWith('px'))
    return {
      colour: normalised(colour),
      spread: parseFloat(lengths[3] ?? '0'),
      inset: /inset/.test(rest),
    }
  })
}

interface RingRow {
  name: string
  /** Mounts the element; resolves to it. */
  mount: () => Promise<HTMLElement>
  /** What takes the focus from the keyboard. */
  target: (element: HTMLElement) => HTMLElement
  /** What draws the ring. */
  ring: (element: HTMLElement) => HTMLElement
  /** The target is a visible field inside the ring's frame. */
  framed?: boolean
}

const lit = async <T extends HTMLElement>(tag: string, set: (element: T) => void): Promise<T> => {
  const element = document.createElement(tag) as T
  set(element)
  return append(element)
}

const choice = (element: HTMLElement, part: string): HTMLElement => shadow(element, part)

const RING_ROWS: RingRow[] = [
  {
    name: 'the box of lintje-checkbox',
    mount: () => lit('lintje-checkbox', (box) => Object.assign(box, { label: 'Akkoord' })),
    target: (element) => choice(element, '.lintje-choice__input'),
    ring: (element) => choice(element, '.lintje-choice__box'),
  },
  {
    name: 'the circle of lintje-radio-group',
    mount: () =>
      lit('lintje-radio-group', (group) =>
        Object.assign(group, {
          label: 'Soort',
          options: [
            { value: 'a', label: 'Eerste' },
            { value: 'b', label: 'Tweede' },
          ],
        }),
      ),
    target: (element) => choice(element, '.lintje-choice__input'),
    ring: (element) => choice(element, '.lintje-choice__radio'),
  },
  {
    name: 'the track of lintje-toggle, on',
    mount: () =>
      lit('lintje-toggle', (toggle) =>
        Object.assign(toggle, { label: 'Meldingen', checked: true }),
      ),
    target: (element) => choice(element, '.lintje-choice__input'),
    ring: (element) => choice(element, '.lintje-choice__switch'),
  },
  {
    name: 'the box of lintje-find',
    mount: () => lit('lintje-find', (find) => Object.assign(find, { label: 'Zoeken in de tekst' })),
    target: (element) => shadow(element, '.lintje-find__control'),
    ring: (element) => shadow(element, '.lintje-find'),
  },
  {
    name: 'the field of lintje-text-input',
    mount: () => lit('lintje-text-input', (field) => Object.assign(field, { label: 'Naam' })),
    target: (element) => shadow(element, '.lintje-text-input__control'),
    ring: (element) => shadow(element, '.lintje-text-input'),
  },
  {
    name: 'the box of lintje-number-input',
    mount: () => lit('lintje-number-input', (field) => Object.assign(field, { label: 'Aantal' })),
    target: (element) => shadow(element, '.lintje-number-input__control'),
    ring: (element) => shadow(element, '.lintje-number-input'),
  },
  {
    name: 'the field of lintje-tag-input',
    mount: () => lit('lintje-tag-input', (tags) => Object.assign(tags, { label: 'Trefwoorden' })),
    target: (element) => shadow(element, '.lintje-tag-input__input'),
    ring: (element) => shadow(element, '.lintje-tag-input'),
  },
  {
    name: 'the frame of lintje-text-editor',
    mount: () =>
      lit('lintje-text-editor', (editor) => Object.assign(editor, { label: 'Toelichting' })),
    target: (element) => shadow(element, '.lintje-text-editor__surface'),
    ring: (element) => shadow(element, '.lintje-text-editor'),
  },
  {
    name: 'the chosen time of lintje-slot-picker',
    mount: () =>
      lit('lintje-slot-picker', (picker) =>
        Object.assign(picker, {
          label: 'Tijd',
          value: 'b',
          days: [
            {
              date: '2026-10-12',
              slots: [
                { value: 'a', label: '09:00' },
                { value: 'b', label: '09:30' },
              ],
            },
          ],
        }),
      ),
    target: (element) => shadow(element, '.lintje-choice__input:checked'),
    ring: (element) => shadow(element, '.lintje-slot-picker__slot.is-selected'),
  },
  {
    name: 'the chip of lintje-attachment that is a link',
    mount: () =>
      lit('lintje-attachment', (chip) =>
        Object.assign(chip, {
          data: { id: '1', name: 'besluit.pdf', state: 'done', href: '#besluit' },
        }),
      ),
    target: (element) => shadow(element, '.lintje-attachment__main'),
    ring: (element) => shadow(element, '.lintje-attachment'),
  },
  {
    name: 'the cross of lintje-attachment',
    mount: () =>
      lit('lintje-attachment', (chip) =>
        Object.assign(chip, {
          removable: true,
          data: { id: '1', name: 'besluit.pdf', state: 'done' },
        }),
      ),
    target: (element) => shadow(element, '.lintje-attachment__remove'),
    ring: (element) => shadow(element, '.lintje-attachment__remove'),
  },
  {
    name: 'a link of lintje-link-list',
    mount: () =>
      lit('lintje-link-list', (list) =>
        Object.assign(list, { items: [{ label: 'Aanvragen', href: '#aanvragen' }] }),
      ),
    target: (element) => shadow(element, '.lintje-link-list__link'),
    ring: (element) => shadow(element, '.lintje-link-list__link'),
  },
  {
    name: 'a link of lintje-link-list as a band',
    mount: () =>
      lit('lintje-link-list', (list) =>
        Object.assign(list, {
          tone: 'primary',
          items: [{ label: 'Aanvragen', href: '#aanvragen' }],
        }),
      ),
    target: (element) => shadow(element, '.lintje-link-list__link'),
    ring: (element) => shadow(element, '.lintje-link-list__link'),
  },
  {
    name: 'lintje-card as a link',
    mount: () =>
      lit('lintje-card', (card) =>
        Object.assign(card, { data: { id: '1', title: 'Aanvragen', href: '#aanvragen' } }),
      ),
    target: (element) => shadow(element, '.lintje-card__link'),
    ring: (element) => shadow(element, '.lintje-card'),
  },
  {
    name: 'the detail toggle of lintje-data-table',
    mount: () =>
      lit('lintje-data-table', (table) =>
        Object.assign(table, {
          data: {
            caption: 'Loketten',
            rowKey: 'name',
            columns: [
              { key: 'name', header: 'Loket' },
              { key: 'requests', header: 'Aanvragen' },
            ],
            detailFields: [{ key: 'note', label: 'Toelichting' }],
            rows: [{ name: 'Utrecht', requests: 12, note: 'Open' }],
          },
        }),
      ),
    target: (element) => shadow(element, '.lintje-data-table__detail-toggle'),
    ring: (element) => shadow(element, '.lintje-data-table__detail-toggle'),
  },
  {
    name: 'the box of lintje-checkbox on the primary band of lintje-hero',
    mount: async () => {
      const hero = await lit('lintje-hero', (band) =>
        Object.assign(band, { heading: 'Welkom', tone: 'primary' }),
      )
      const box = Object.assign(document.createElement('lintje-checkbox'), { label: 'Akkoord' })
      hero.append(box)
      await (box as Updating).updateComplete
      return box
    },
    target: (element) => choice(element, '.lintje-choice__input'),
    ring: (element) => choice(element, '.lintje-choice__box'),
  },
  {
    name: 'the frame of lintje-chat-composer on the primary band of lintje-hero',
    mount: async () => {
      const hero = await lit('lintje-hero', (band) =>
        Object.assign(band, { heading: 'Welkom', tone: 'primary' }),
      )
      const composer = document.createElement('lintje-chat-composer')
      hero.append(composer)
      await (composer as Updating).updateComplete
      return composer
    },
    target: (element) => shadow(element, '.lintje-chat-composer__input'),
    ring: (element) => shadow(element, '.lintje-chat-composer__frame'),
    framed: true,
  },
  {
    name: 'the search field on the primary band of lintje-shell name-bar',
    mount: async () => {
      const shell = await lit('lintje-shell', (element) => {
        element.setAttribute('name-bar', '')
        Object.assign(element, { data: { name: 'Vergunningen', navigation: [], search: true } })
      })
      const field = shadow(shell, '.lintje-namebar lintje-text-input')
      await (field as Updating).updateComplete
      return field
    },
    target: (element) => shadow(element, '.lintje-text-input__control'),
    ring: (element) => shadow(element, '.lintje-text-input'),
    framed: true,
  },
]

/** Both house styles in both modes; the earlier style is the page without the attribute. */
const LOOKS = (['classic', 'new'] as const).flatMap((style) =>
  (['light', 'dark'] as const).map((mode) => [style, mode] as const),
)

describe.each(RING_ROWS)('the ring of $name', (row) => {
  it.each(LOOKS)('has its inner line in the %s style, %s', async (style, mode) => {
    document.documentElement.dataset.mode = mode
    if (style === 'new') document.documentElement.dataset.styleVersion = 'new'
    await start()
    const element = await row.mount()
    await expect
      .poll(() => (style === 'new') === (element.dataset.styleVersion === 'new'))
      .toBe(true)
    const target = row.target(element)
    for (let step = 0; step < 6 && deepActiveElement() !== target; step++)
      await userEvent.keyboard(TAB)
    expect(deepActiveElement()).toBe(target)
    const ring = row.ring(element)
    const drawn = getComputedStyle(ring)
    const token = (name: string): string => drawn.getPropertyValue(name).trim()
    const inside = parseFloat(drawn.outlineOffset) < 0
    expect(drawn.outlineStyle).toBe('solid')
    expect(drawn.outlineWidth).toBe(token('--focus-width'))
    expect(normalised(drawn.outlineColor)).toBe(
      normalised(token('--lintje-focus') || token('--color-focus')),
    )
    const inner = normalised(token('--lintje-focus-inner') || token('--color-focus-inner'))
    expect(shadowsOf(drawn.boxShadow)).toContainEqual({
      colour: inner,
      spread: parseFloat(token('--focus-offset')),
      inset: inside,
    })
    if (row.name.includes('primary band')) expect(token('--lintje-focus-inner')).not.toBe('')
    // A field inside a frame that draws the ring draws no line of its own.
    if (row.framed) expect(getComputedStyle(target).boxShadow).toBe('none')
  })
})

/* --- Opened from a band ------------------------------------------------------- */

/** The two bands in the primary colour, each holding `child`. */
const BANDS: { name: string; mount: (child: HTMLElement) => Promise<HTMLElement> }[] = [
  {
    name: 'lintje-hero tone="primary"',
    mount: async (child) => {
      const hero = await lit('lintje-hero', (band) =>
        Object.assign(band, { heading: 'Welkom', tone: 'primary' }),
      )
      hero.append(child)
      return hero
    },
  },
  {
    name: 'the band of lintje-page-header',
    mount: async (child) => {
      const header = await lit('lintje-page-header', (head) =>
        Object.assign(head, { data: { title: 'Aanvragen' } }),
      )
      // The band a shell with a light menu sets; without the shell around it.
      ;(header as HTMLElement & { band: boolean }).band = true
      child.slot = 'actions'
      header.append(child)
      await (header as Updating).updateComplete
      return header
    },
  },
]

const BAND_LOOKS = BANDS.flatMap((band) =>
  LOOKS.map(([style, mode]) => [band.name, style, mode] as const),
)
const bandNamed = (name: string) => BANDS.find((band) => band.name === name)!

describe('a menu opened from a band in the primary colour', () => {
  const setLook = (style: string, mode: string): void => {
    document.documentElement.dataset.mode = mode
    if (style === 'new') document.documentElement.dataset.styleVersion = 'new'
  }

  it.each(BAND_LOOKS)('takes the standard ring in %s, %s style, %s', async (name, style, mode) => {
    const band = bandNamed(name)
    setLook(style, mode)
    await start()
    const menu = Object.assign(document.createElement('lintje-menu-button'), {
      label: 'Meer acties',
      items: [
        { value: 'copy', label: 'Kopiëren' },
        { value: 'move', label: 'Verplaatsen' },
      ],
    })
    await band.mount(menu)
    await (menu as Updating).updateComplete
    const trigger = shadow(menu, '.lintje-menu-button__trigger')
    for (let step = 0; step < 6 && deepActiveElement() !== trigger; step++)
      await userEvent.keyboard(TAB)
    expect(deepActiveElement()).toBe(trigger)
    await userEvent.keyboard('{ArrowDown}')
    await expect.poll(() => deepActiveElement()?.classList.contains('lintje-menu__row')).toBe(true)
    const drawn = getComputedStyle(ringOf(deepActiveElement())!)
    expect(rgbOf(drawn.outlineColor)).toEqual(channels('--color-focus'))
    expect(shadowsOf(drawn.boxShadow).map((line) => rgbOf(line.colour))).toContainEqual(
      channels('--color-focus-inner'),
    )
  })

  it.each(BAND_LOOKS)(
    'takes the standard buttons in its panel in %s, %s style, %s',
    async (name, style, mode) => {
      const band = bandNamed(name)
      setLook(style, mode)
      await start()
      const reference = await lit('lintje-button', (button) =>
        Object.assign(button, { label: 'Annuleren', variant: 'secondary' }),
      )
      const menu = Object.assign(document.createElement('lintje-menu-button'), {
        label: 'Verzenden',
      })
      const inPanel = Object.assign(document.createElement('lintje-button'), {
        label: 'Annuleren',
        variant: 'secondary',
      })
      menu.append(inPanel)
      await band.mount(menu)
      await (menu as Updating).updateComplete
      ;(menu as HTMLElement & { open: boolean }).open = true
      await (menu as Updating).updateComplete
      await (inPanel as Updating).updateComplete
      const look = (button: HTMLElement): string[] => {
        const drawn = getComputedStyle(shadow(button, '.lintje-button'))
        return [drawn.color, drawn.borderTopColor, drawn.backgroundColor].map(normalised)
      }
      await expect.poll(() => look(inPanel)).toEqual(look(reference))
    },
  )
})

describe('a window opened from a band in the primary colour', () => {
  const WINDOWS = (['lintje-dialog', 'lintje-drawer', 'lintje-modal'] as const).flatMap((tag) =>
    (['classic', 'new'] as const).map((style) => [tag, style] as const),
  )

  it.each(WINDOWS)('%s takes the standard buttons in the %s style', async (tag, style) => {
    if (style === 'new') document.documentElement.dataset.styleVersion = 'new'
    const reference = await lit('lintje-button', (button) =>
      Object.assign(button, { label: 'Annuleren', variant: 'secondary' }),
    )
    const surface = Object.assign(document.createElement(tag), { heading: 'Gegevens' })
    const inWindow = Object.assign(document.createElement('lintje-button'), {
      label: 'Annuleren',
      variant: 'secondary',
    })
    surface.append(inWindow)
    await bandNamed('lintje-hero tone="primary"').mount(surface)
    ;(surface as HTMLElement & { open: boolean }).open = true
    await (surface as Updating).updateComplete
    await (inWindow as Updating).updateComplete
    const look = (button: HTMLElement): string[] => {
      const drawn = getComputedStyle(shadow(button, '.lintje-button'))
      return [drawn.color, drawn.borderTopColor, drawn.backgroundColor].map(normalised)
    }
    await expect.poll(() => look(inWindow)).toEqual(look(reference))
  })
})

/* --- In the filter column ------------------------------------------------------ */

/**
 * Which sides of the ring a picture of `stage` shows in the ring's colour: one sample across the
 * band the outline takes, at the middle of each side. A side cut by a box or covered by a
 * neighbour has none.
 */
async function ringSides(stage: HTMLElement, ring: HTMLElement): Promise<Record<string, boolean>> {
  const base64 = await page.screenshot({ element: stage, save: false })
  const blob = await (await fetch(`data:image/png;base64,${base64}`)).blob()
  const picture = await createImageBitmap(blob)
  const canvas = document.createElement('canvas')
  canvas.width = picture.width
  canvas.height = picture.height
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  context.drawImage(picture, 0, 0)
  const frame = stage.getBoundingClientRect()
  const scale = picture.width / frame.width
  const rgb = rgbOf(getComputedStyle(ring).outlineColor)
  const style = getComputedStyle(ring)
  const offset = parseFloat(style.outlineOffset)
  const width = parseFloat(style.outlineWidth)
  const box = ring.getBoundingClientRect()
  const hit = (x: number, y: number): boolean => {
    const [r, g, b] = context.getImageData(
      Math.round((x - frame.left) * scale),
      Math.round((y - frame.top) * scale),
      1,
      1,
    ).data
    return [r, g, b].every((value, channel) => Math.abs(value! - rgb[channel]!) < 40)
  }
  const across = (at: (step: number) => [number, number]): boolean => {
    for (let step = offset; step <= offset + width; step += 0.5) if (hit(...at(step))) return true
    return false
  }
  const midX = box.left + box.width / 2
  const midY = box.top + box.height / 2
  return {
    top: across((step) => [midX, box.top - step - 0.5]),
    bottom: across((step) => [midX, box.bottom + step - 0.5]),
    left: across((step) => [box.left - step - 0.5, midY]),
    right: across((step) => [box.right + step - 0.5, midY]),
  }
}

const KIND: FilterDefinition = {
  key: 'soort',
  label: 'Soort',
  kind: 'multiselect',
  value: [],
  default: [],
  options: [
    { value: 'data', label: 'Dataproducten', count: 5 },
    { value: 'ai', label: 'AI-diensten', count: 4 },
    { value: 'dash', label: 'Dashboards', count: 3 },
  ],
}

interface ColumnRingRow {
  name: string
  data: FilterColumnData
  width?: number
  /** What takes the focus from the keyboard, and what draws its ring. */
  target: (column: HTMLElement) => HTMLElement | null
  ring: (target: HTMLElement) => HTMLElement
}

const deep = (column: HTMLElement, ...selectors: string[]): HTMLElement | null => {
  let at: Element | null | undefined = column
  for (const selector of selectors) at = (at?.shadowRoot ?? at)?.querySelector(selector)
  return (at as HTMLElement | null) ?? null
}

const COLUMN_RING_ROWS: ColumnRingRow[] = [
  {
    name: 'a tag of the tags variant, at the column’s left edge',
    data: {
      filters: [
        {
          key: 'thema',
          label: 'Thema',
          kind: 'tags',
          value: [],
          default: [],
          options: [
            { value: 'doc', label: 'Documenten', count: 3 },
            { value: 'taal', label: 'Taal', count: 3 },
          ],
        },
      ],
      count: '12 producten',
    },
    target: (column) => deep(column, 'lintje-checkbox-group', '.lintje-choice__input'),
    ring: (target) => target.closest<HTMLElement>('.lintje-checkbox-group__tag')!,
  },
  {
    name: 'the first checkbox row in the column',
    data: { filters: [KIND], count: '12 producten' },
    target: (column) =>
      deep(column, 'lintje-checkbox-group', 'lintje-checkbox', '.lintje-choice__input'),
    ring: (target) => target.parentElement!.querySelector<HTMLElement>('.lintje-choice__box')!,
  },
  {
    name: 'a group’s name, the button that opens and closes it',
    data: { filters: [{ ...KIND, collapsed: true }], count: '12 producten' },
    target: (column) =>
      column.shadowRoot!.querySelector<HTMLElement>('.lintje-filter-column__toggle'),
    ring: (target) => ringOf(target)!,
  },
  {
    name: '"Nog n tonen" under a long list',
    data: {
      filters: [
        {
          ...KIND,
          options: Array.from({ length: 8 }, (_, index) => ({
            value: `v${index}`,
            label: `Loket ${index + 1}`,
          })),
        },
      ],
      count: '12 producten',
    },
    target: (column) =>
      column
        .shadowRoot!.querySelector('lintje-checkbox-group')
        ?.shadowRoot!.querySelector<HTMLElement>('.lintje-checkbox-group__more') ?? null,
    ring: (target) => ringOf(target)!,
  },
  {
    name: 'a chip’s cross in the line',
    data: { filters: [{ ...KIND, value: ['data'] }], count: '5 van 12 producten' },
    target: (column) =>
      column.shadowRoot!.querySelector<HTMLElement>('.lintje-filter-column__chip-clear'),
    ring: (target) => ringOf(target)!,
  },
  {
    name: 'the "+n" button in the line',
    data: {
      filters: [{ ...KIND, value: ['data', 'ai', 'dash'] }],
      count: '10 van 12 producten',
    },
    width: 560,
    target: (column) =>
      column.shadowRoot!.querySelector<HTMLElement>('.lintje-filter-column__more:not(.is-spare)'),
    ring: (target) => ringOf(target)!,
  },
]

describe.each(COLUMN_RING_ROWS)('the ring in lintje-filter-column: $name', (row) => {
  it('is whole: no box cuts it and nothing covers it', async () => {
    await start()
    const stage = document.createElement('div')
    stage.style.cssText = 'padding: 16px'
    const column = document.createElement('lintje-filter-column') as HTMLElement & {
      data: FilterColumnData
    }
    column.data = row.data
    if (row.width) column.style.width = `${row.width}px`
    column.innerHTML = '<div style="height: 200px">Resultaten</div>'
    stage.append(column)
    await append(stage)
    await expect.poll(() => row.target(column)).not.toBeNull()
    const target = row.target(column)!
    for (let step = 0; step < 12 && deepActiveElement() !== target; step++)
      await userEvent.keyboard(TAB)
    expect(deepActiveElement()).toBe(target)
    const ring = row.ring(target)
    expect(getComputedStyle(ring).outlineStyle).toBe('solid')
    expect(await ringSides(stage, ring)).toEqual({
      top: true,
      bottom: true,
      left: true,
      right: true,
    })
  })
})
