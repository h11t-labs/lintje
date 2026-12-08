/**
 * Paper: always light and white, no phone form, no controls, no motion, a tile on one sheet where
 * it fits, the shell's logo and name at the top, what folds shut printed open, and a fill that
 * carries meaning printed in its colour.
 */
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { commands, page } from 'vitest/browser'
import { MOBILE } from '../../core/media'
import '../../components/actions/button/button'
import '../../components/actions/icon/icon'
import '../../components/actions/icon-button/icon-button'
import '../../components/layout/accordion/accordion'
import '../../components/layout/expander/expander'
import '../../components/layout/tile/tile'
import '../../components/actions/copy-button/copy-button'
import '../../components/actions/menu-button/menu-button'
import '../../components/charts/chart/chart'
import '../../components/charts/explainer/explainer'
import '../../components/charts/kpi/kpi'
import '../../components/charts/note/note'
import '../../components/chat/chat-composer/chat-composer'
import '../../components/chat/chat-suggestions/chat-suggestions'
import '../../components/feedback/toast/toast'
import '../../components/forms/form-actions/form-actions'
import '../../components/frame/footer/footer'
import '../../components/frame/shell/shell'
import '../../components/map/map/map'
import '../../components/tables/card/card'
import '../../components/tables/data-table/data-table'
import '../../components/filters/filter-column/filter-column'
import type {
  DataTableData,
  ExplainerData,
  FilterColumnData,
  MapData,
  ShellData,
} from '../../types'

declare module 'vitest/browser' {
  interface BrowserCommands {
    emulatePrint: (on: boolean) => Promise<void>
  }
}

const frame = (): Promise<void> => new Promise((resolve) => requestAnimationFrame(() => resolve()))

async function mount<T extends HTMLElement>(tag: string, setup?: (element: T) => void): Promise<T> {
  const element = document.createElement(tag) as T
  setup?.(element)
  document.body.append(element)
  await (element as unknown as { updateComplete: Promise<unknown> }).updateComplete
  await frame()
  return element
}

async function onPaper<R>(read: () => R): Promise<{ screen: R; paper: R }> {
  const screen = read()
  await commands.emulatePrint(true)
  await frame()
  const paper = read()
  await commands.emulatePrint(false)
  await frame()
  return { screen, paper }
}

const shadow = (element: Element, selector: string): Element =>
  element.shadowRoot!.querySelector(selector) as Element

beforeAll(() => page.viewport(1440, 900))

afterEach(async () => {
  await commands.emulatePrint(false)
  document.body.replaceChildren()
  await page.viewport(1440, 900)
})

describe('paper is light', () => {
  it('draws a dark tile in the light surface', async () => {
    const holder = document.createElement('div')
    holder.dataset.mode = 'dark'
    document.body.append(holder)
    const tile = document.createElement('lintje-tile')
    tile.setAttribute('heading', 'Aanvragen')
    holder.append(tile)
    await (tile as unknown as { updateComplete: Promise<unknown> }).updateComplete
    const fill = () => getComputedStyle(shadow(tile, '.lintje-tile')).backgroundColor
    const { screen, paper } = await onPaper(fill)
    expect(screen).not.toBe('rgb(255, 255, 255)')
    expect(paper).toBe('rgb(255, 255, 255)')
  })
})

describe('a fill that carries meaning prints', () => {
  it('keeps the colour of an icon’s surface, also with background graphics off', async () => {
    const icon = await mount('lintje-icon', (element) => {
      element.setAttribute('name', 'functioneel-info')
      element.setAttribute('color', 'sky-blue')
      element.setAttribute('label', 'Aanvraag')
    })
    const surface = shadow(icon, '.lintje-icon-surface')
    const { screen, paper } = await onPaper(() => {
      const style = getComputedStyle(surface)
      return { fill: style.backgroundColor, adjust: style.printColorAdjust }
    })
    expect(paper.fill).toBe(screen.fill)
    expect(paper.adjust).toBe('exact')
  })
})

describe('paper keeps the desktop form', () => {
  it('does not match the phone query at a portrait sheet’s width', async () => {
    await page.viewport(718, 1000)
    await expect.poll(() => window.innerWidth).toBe(718)
    const { screen, paper } = await onPaper(() => matchMedia(MOBILE).matches)
    expect(screen).toBe(true)
    expect(paper).toBe(false)
  })
})

/** A control has nothing to say on paper. */
const CONTROLS: { tag: string; setup?: (element: HTMLElement) => void }[] = [
  { tag: 'lintje-button', setup: (element) => (element.textContent = 'Opslaan') },
  { tag: 'lintje-icon-button', setup: (element) => element.setAttribute('label', 'Vergroot') },
  { tag: 'lintje-menu-button', setup: (element) => element.setAttribute('label', 'Exporteren') },
  { tag: 'lintje-copy-button', setup: (element) => element.setAttribute('text', 'tekst') },
  { tag: 'lintje-toast', setup: (element) => (element.textContent = 'Opgeslagen') },
  { tag: 'lintje-form-actions' },
  { tag: 'lintje-chat-composer' },
  { tag: 'lintje-chat-suggestions' },
  { tag: 'lintje-footer' },
]

describe('controls leave the paper', () => {
  for (const { tag, setup } of CONTROLS) {
    it(`${tag} is not printed`, async () => {
      const element = await mount(tag, setup)
      const { screen, paper } = await onPaper(() => getComputedStyle(element).display)
      expect(screen).not.toBe('none')
      expect(paper).toBe('none')
    })
  }
})

/** What stays on one sheet where it fits, and what breaks between its rows. */
const BREAKS: { tag: string; value: string; setup?: (element: HTMLElement) => void }[] = [
  { tag: 'lintje-tile', value: 'avoid' },
  { tag: 'lintje-chart', value: 'avoid' },
  { tag: 'lintje-map', value: 'avoid' },
  { tag: 'lintje-kpi', value: 'avoid' },
  { tag: 'lintje-card', value: 'avoid' },
  { tag: 'lintje-note', value: 'avoid' },
  { tag: 'lintje-explainer', value: 'avoid' },
  { tag: 'lintje-data-table', value: 'auto' },
  { tag: 'lintje-tile', value: 'auto', setup: (element) => element.setAttribute('breakable', '') },
]

describe('a tile stays on one sheet where it fits', () => {
  for (const { tag, value, setup } of BREAKS) {
    it(`${tag}${setup ? ' (breakable)' : ''} breaks ${value === 'avoid' ? 'nowhere' : 'between rows'}`, async () => {
      const element = await mount(tag, setup)
      const { paper } = await onPaper(() => getComputedStyle(element).breakInside)
      expect(paper).toBe(value)
    })
  }

  it('lintje-tile (breakable) keeps the space between its parts as a block', async () => {
    const tile = await mount('lintje-tile', (element) => {
      Object.assign(element, {
        heading: 'Aanvragen',
        intro: 'Per maand.',
        footnote: 'Bron: fictief',
      })
      element.setAttribute('breakable', '')
    })
    const gaps = (): number[] => {
      const [head, intro, body, note] = [
        '.lintje-tile__head',
        '.lintje-tile__intro',
        '.lintje-tile__body',
        '.lintje-tile__footnote',
      ].map((selector) => shadow(tile, selector).getBoundingClientRect())
      return [intro!.top - head!.bottom, body!.top - intro!.bottom, note!.top - body!.bottom]
    }
    const { screen, paper } = await onPaper(gaps)
    expect(paper).toEqual(screen)
  })
})

describe('no motion on paper', () => {
  // The browser tests run with reduced motion, which keeps an 80 ms transition on opacity.
  it('leaves no transition running', async () => {
    const tile = await mount('lintje-tile')
    const { screen, paper } = await onPaper(
      () => getComputedStyle(shadow(tile, '.lintje-tile')).transitionDuration,
    )
    expect(screen).not.toBe('0s')
    expect(paper).toBe('0s')
  })
})

describe('the shell on paper', () => {
  const data: ShellData = {
    name: 'Dashboard Vergunningen',
    environment: 'Acceptatie',
    emblem: { name: 'embleem-rijksoverheid', label: 'Rijksoverheid' },
    navigation: [{ label: 'Overzicht', href: '#', active: true }],
  }

  for (const layout of ['top', 'side'] as const) {
    it(`says what the page is in the ${layout} layout, without its bars`, async () => {
      const shell = await mount<HTMLElement & { data: ShellData }>('lintje-shell', (element) => {
        element.data = { ...data, layout }
      })
      const head = shadow(shell, '.lintje-shell__print-head')
      const bar = shadow(shell, layout === 'top' ? '.lintje-shell__nav' : '.lintje-nav')
      const { screen, paper } = await onPaper(() => ({
        head: getComputedStyle(head).display,
        bar: getComputedStyle(bar).display,
      }))
      expect(screen).toEqual({ head: 'none', bar: expect.not.stringMatching(/^none$/) })
      expect(paper.head).not.toBe('none')
      expect(paper.bar).toBe('none')
      expect(head.textContent).toContain('Dashboard Vergunningen · Acceptatie')
    })
  }
})

describe('a table on paper', () => {
  const data: DataTableData = {
    caption: 'Aanvragen per afdeling',
    rowKey: 'id',
    selectable: true,
    groupBy: 'unit',
    columns: [
      { key: 'id', header: 'Aanvraag' },
      { key: 'unit', header: 'Afdeling' },
      { key: 'amount', header: 'Bedrag' },
    ],
    rows: [
      { id: '1041', unit: 'Inkoop', amount: 120 },
      { id: '1042', unit: 'Inkoop', amount: 360 },
    ],
    detailFields: [{ key: 'note', label: 'Toelichting' }],
    rowActions: [{ value: 'openen', label: 'Openen' }],
    groupTotals: { Inkoop: { amount: 480 } },
    totals: { amount: 480 },
  }

  it('drops the control cells of a heading and a total, so their first cell lines up', async () => {
    const table = await mount<HTMLElement & { data: DataTableData }>(
      'lintje-data-table',
      (element) => (element.data = data),
    )
    const root = table.shadowRoot!
    const rows = ['__row', '__group-row', '__subtotal', '__total'].map((name) =>
      root.querySelector(`.lintje-data-table__full .lintje-data-table${name}`)!,
    )
    const controls = rows.flatMap((row) => [
      ...row.querySelectorAll(
        ':scope > :is(.lintje-data-table__check-cell, .lintje-data-table__detail-cell, .lintje-data-table__action-cell)',
      ),
    ])
    // A row, a heading, a subtotal and the total, each with a check, a detail and an action cell.
    expect(controls).toHaveLength(12)
    const read = () => ({
      shown: controls.filter((cell) => getComputedStyle(cell).display !== 'none').length,
      starts: rows.map((row) => {
        const first = [...row.children].find((cell) => getComputedStyle(cell).display !== 'none')
        return Math.round(first!.getBoundingClientRect().left)
      }),
    })
    const { screen, paper } = await onPaper(read)
    expect(screen.shown).toBe(12)
    expect(paper.shown).toBe(0)
    expect(new Set(paper.starts).size).toBe(1)
  })
})

describe('what folds shut is printed open', () => {
  it('prints a closed explainer’s terms', async () => {
    const explainer = await mount<HTMLElement & { data: ExplainerData }>(
      'lintje-explainer',
      (element) => {
        element.data = {
          title: 'Hoe deze cijfers worden berekend',
          items: [{ term: 'Aanvragen', description: 'Afgehandeld per kalenderdag.' }],
          defaultOpen: false,
        }
      },
    )
    const body = shadow(explainer, '.lintje-disclosure__body-inner')
    const { screen, paper } = await onPaper(() => getComputedStyle(body).visibility)
    expect(screen).toBe('hidden')
    expect(paper).toBe('visible')
  })
})

describe('an accordion on paper', () => {
  it('prints its closed rows open, without the link that opens them', async () => {
    const accordion = await mount('lintje-accordion', (element) => {
      element.setAttribute('toggle-all', '')
      element.innerHTML =
        '<lintje-expander heading="Wie kan het aanvragen?">Organisaties in Nederland.</lintje-expander>' +
        '<lintje-expander heading="Hoe lang duurt het?">Binnen acht weken.</lintje-expander>'
    })
    const link = shadow(accordion, '.lintje-accordion__bar')
    const bodies = [...accordion.children].map((row) =>
      shadow(row, '.lintje-disclosure__body-inner'),
    )
    const { screen, paper } = await onPaper(() => ({
      link: getComputedStyle(link).display,
      bodies: bodies.map((body) => getComputedStyle(body).visibility),
    }))
    expect(screen.link).not.toBe('none')
    expect(paper.link).toBe('none')
    expect(screen.bodies).toEqual(['hidden', 'hidden'])
    expect(paper.bodies).toEqual(['visible', 'visible'])
  })
})

describe('a map on paper', () => {
  it('shows in its narrower paper box the area it showed on screen', async () => {
    // The paper's box is narrower than the screen's, as a tile in a portrait sheet is.
    const style = document.createElement('style')
    style.textContent = '.frame { width: 600px; } @media print { .frame { width: 300px; } }'
    const holder = document.createElement('div')
    holder.className = 'frame'
    const map = document.createElement('lintje-map') as HTMLElement & { data: MapData }
    map.data = {
      variant: 'points',
      geo: 'world',
      unit: 'aantal',
      description: 'Drie punten van west naar oost.',
      values: [
        { id: 'west', label: 'West', value: 3, lon: -100, lat: 40 },
        { id: 'mid', label: 'Midden', value: 5, lon: 5, lat: 52 },
        { id: 'east', label: 'Oost', value: 4, lon: 120, lat: 30 },
      ],
    } as MapData
    holder.append(map)
    document.body.append(style, holder)
    const root = map.shadowRoot!
    await expect.poll(() => root.querySelectorAll('[data-mark-id]').length).toBe(3)
    await frame()
    const seen = () => {
      const box = root.querySelector('.leaflet-container')!.getBoundingClientRect()
      return [...root.querySelectorAll('[data-mark-id]')].every((mark) => {
        const { left, right } = mark.getBoundingClientRect()
        return left >= box.left && right <= box.right
      })
    }
    expect(seen(), 'on screen').toBe(true)
    await commands.emulatePrint(true)
    await expect.poll(() => root.querySelector('.leaflet-container')!.clientWidth).toBeLessThan(300)
    await expect.poll(seen, { message: 'on paper' }).toBe(true)
  })
})

describe('the filter column on paper', () => {
  const DATA: FilterColumnData = {
    filters: [
      {
        key: 'soort',
        label: 'Soort',
        kind: 'multiselect',
        value: ['data', 'ai'],
        default: [],
        options: [
          { value: 'data', label: 'Dataproducten', count: 5 },
          { value: 'ai', label: 'AI-diensten', count: 4 },
          { value: 'dash', label: 'Dashboards', count: 3 },
        ],
      },
    ],
    count: '9 van 12 producten',
  }
  const column = (): Promise<HTMLElement> =>
    mount<HTMLElement & { data: FilterColumnData }>('lintje-filter-column', (element) => {
      element.data = DATA
      element.innerHTML = '<div class="results">Resultaten</div>'
    })
  const displayed = (element: Element | null): boolean =>
    element !== null && element.getClientRects().length > 0

  it('prints the line of chips and the count over the full width, without the column', async () => {
    const element = await column()
    const part = (selector: string) => element.shadowRoot!.querySelector(selector)
    const read = () => ({
      column: displayed(part('.lintje-filter-column__filters')),
      chips: [
        ...element.shadowRoot!.querySelectorAll(
          '.lintje-filter-column__line > .lintje-filter-column__chip',
        ),
      ].filter(displayed).length,
      count: displayed(part('.lintje-filter-column__count')),
      results: element.querySelector('.results')!.getBoundingClientRect().width,
      width: element.getBoundingClientRect().width,
    })
    const { screen, paper } = await onPaper(read)
    expect(screen.column).toBe(true)
    expect(screen.results).toBeLessThan(screen.width)
    expect(paper.column).toBe(false)
    expect(paper.chips).toBe(2)
    expect(paper.count).toBe(true)
    expect(paper.results).toBeCloseTo(paper.width, 0)
  })

  it('prints no "Filters" button from a phone, but the chips and the count', async () => {
    await page.viewport(390, 844)
    await expect.poll(() => window.innerWidth).toBe(390)
    const element = await column()
    const part = (selector: string) => element.shadowRoot!.querySelector(selector)
    expect(displayed(part('.lintje-filter-column__open'))).toBe(true)
    await commands.emulatePrint(true)
    await expect
      .poll(() => displayed(part('.lintje-filter-column__open')), { message: 'the button' })
      .toBe(false)
    await expect
      .poll(
        () =>
          [...element.shadowRoot!.querySelectorAll('.lintje-filter-column__chip')].filter(displayed)
            .length,
        { message: 'the chips' },
      )
      .toBe(2)
    expect(displayed(part('.lintje-filter-column__count'))).toBe(true)
  })
})
