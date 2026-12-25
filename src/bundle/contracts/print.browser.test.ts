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
import '../../components/layout/tabs/tabs'
import type { LintjeTabs } from '../../components/layout/tabs/tabs'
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
import '../../components/filters/filter-zone/filter-zone'
import '../../components/graph/graph/graph'
import '../../components/feedback/announcement/announcement'
import '../../components/inputs/text-editor/text-editor'
import '../../components/tables/sortable-list/sortable-list'
import '../../components/tables/tree-view/tree-view'
import '../../components/content/audio-player/audio-player'
import '../../components/content/video-player/video-player'
import '../../components/content/document-viewer/document-viewer'
import '../../components/inputs/number-input/number-input'
import '../../components/inputs/text-input/text-input'
import '../../components/inputs/date-input/date-input'
import '../../components/inputs/time-input/time-input'
import '../../components/inputs/date-range/date-range'
import '../../components/inputs/find/find'
import '../../components/inputs/tag-input/tag-input'
import '../../components/content/attachment/attachment'
import '../../components/tables/link-list/link-list'
import '../../components/actions/date-stepper/date-stepper'
import '../../components/inputs/multiselect/multiselect'
import type { TreeNode } from '../../components/tables/tree-view/tree-view'
import type {
  DataTableData,
  ExplainerData,
  FilterColumnData,
  MapData,
  ShellData,
} from '../../types'
import { frames } from '../../core/test-frames'

declare module 'vitest/browser' {
  interface BrowserCommands {
    emulatePrint: (on: boolean) => Promise<void>
  }
}

async function mount<T extends HTMLElement>(tag: string, setup?: (element: T) => void): Promise<T> {
  const element = document.createElement(tag) as T
  setup?.(element)
  document.body.append(element)
  await (element as unknown as { updateComplete: Promise<unknown> }).updateComplete
  await frames()
  return element
}

/** An emulated switch reports the print query's `change` a frame or more after the media flips. */
async function emulatePrint(on: boolean): Promise<void> {
  const query = matchMedia('print')
  const changed = new Promise<void>((resolve) =>
    query.addEventListener('change', () => resolve(), { once: true }),
  )
  await commands.emulatePrint(on)
  await changed
  await frames()
}

async function onPaper<R>(read: () => R): Promise<{ screen: R; paper: R }> {
  const screen = read()
  await emulatePrint(true)
  const paper = read()
  await emulatePrint(false)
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

/** Drawn and not hidden: what a reader would see on the sheet. */
const drawn = (element: Element): boolean =>
  element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden'

const PAGE =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="90"><rect width="160" height="90" fill="#ccc"/></svg>',
  )

/** An element's own controls, drawn by hand: they go, and what they belong to stays. */
const HAND_BUILT: {
  tag: string
  setup: (element: HTMLElement) => void
  gone: string[]
  stays: string[]
}[] = [
  {
    tag: 'lintje-announcement',
    setup: (element) =>
      Object.assign(element, { data: { text: 'Vanavond onderhoud.', dismissible: true } }),
    gone: ['.lintje-announcement__close'],
    stays: ['.lintje-announcement'],
  },
  {
    tag: 'lintje-text-editor',
    setup: (element) => Object.assign(element, { label: 'Toelichting', value: 'Een regel.' }),
    gone: ['.lintje-text-editor__toolbar'],
    stays: ['.lintje-text-editor__surface'],
  },
  {
    tag: 'lintje-sortable-list',
    setup: (element) =>
      Object.assign(element, {
        items: [
          { id: 'a', label: 'Eerste' },
          { id: 'b', label: 'Tweede' },
        ],
      }),
    gone: ['.lintje-sortable-list__grip'],
    stays: [],
  },
  {
    tag: 'lintje-audio-player',
    setup: (element) => Object.assign(element, { name: 'Hoorzitting' }),
    gone: ['.lintje-player__play', '.lintje-player__icon-button', '.lintje-audio-player__level'],
    stays: ['.lintje-player__bar', '.lintje-player__time'],
  },
  {
    tag: 'lintje-video-player',
    setup: (element) => Object.assign(element, { name: 'Uitleg' }),
    gone: ['.lintje-video-player__buttons'],
    stays: ['.lintje-player__bar', '.lintje-player__time'],
  },
  {
    tag: 'lintje-document-viewer',
    setup: (element) => Object.assign(element, { name: 'Besluit.pdf', pages: [PAGE, PAGE] }),
    gone: ['.lintje-document-viewer__button', '.lintje-document-viewer__zoom'],
    stays: [
      '.lintje-document-viewer__name',
      '.lintje-document-viewer__figure:not(.lintje-document-viewer__zoom)',
    ],
  },
  {
    tag: 'lintje-number-input',
    setup: (element) => Object.assign(element, { label: 'Aantal', value: 3 }),
    gone: ['.lintje-number-input__step'],
    stays: ['.lintje-number-input__control'],
  },
  {
    tag: 'lintje-text-input',
    setup: (element) =>
      Object.assign(element, {
        label: 'Naam',
        value: 'A. Jansen',
        clearable: true,
        modified: true,
        resetLabel: 'Leegmaken',
      }),
    gone: ['.lintje-text-input__clear', '.lintje-field__reset'],
    stays: ['.lintje-text-input__control'],
  },
  {
    tag: 'lintje-date-input',
    setup: (element) => Object.assign(element, { label: 'Datum', value: '2026-10-07', open: true }),
    gone: ['.lintje-field__toggle', '.lintje-month-head__nav'],
    stays: ['.lintje-date-input__control', '.lintje-month-head__label'],
  },
  {
    tag: 'lintje-time-input',
    setup: (element) => Object.assign(element, { label: 'Tijd', value: '09:30' }),
    gone: ['.lintje-field__toggle'],
    stays: ['.lintje-time-input__control'],
  },
  {
    tag: 'lintje-date-range',
    setup: (element) =>
      Object.assign(element, {
        label: 'Periode',
        value: { from: '2026-10-01', to: '2026-10-07' },
        open: true,
      }),
    gone: [
      '.lintje-date-range__icon',
      '.lintje-month-head__nav',
      '.lintje-date-range__preset',
      '.lintje-date-range__presets',
    ],
    stays: ['.lintje-date-range__field', '.lintje-month-head__label'],
  },
  {
    tag: 'lintje-date-stepper',
    setup: (element) =>
      Object.assign(element, { value: '2026-12-03', today: '2026-12-07', open: true }),
    gone: ['.lintje-date-stepper__step', '.lintje-month-head__nav', '.lintje-date-stepper__foot'],
    stays: ['.lintje-date-stepper__date', '.lintje-month-head__label'],
  },
  {
    tag: 'lintje-multiselect',
    setup: (element) =>
      Object.assign(element, {
        label: 'Bronnen',
        options: [{ value: 'a', label: 'Archief' }],
        value: ['a'],
      }),
    gone: ['.lintje-multiselect__chip-remove'],
    stays: ['.lintje-multiselect__chip-label'],
  },
  {
    tag: 'lintje-find',
    setup: (element) => Object.assign(element, { label: 'Zoeken in de pagina', value: 'aanvraag' }),
    gone: ['.lintje-find__button'],
    stays: ['.lintje-find__control'],
  },
  {
    tag: 'lintje-tag-input',
    setup: (element) => Object.assign(element, { label: 'Labels', value: ['spoed'] }),
    gone: ['.lintje-chip__clear'],
    stays: ['.lintje-tag-input__chip'],
  },
  {
    tag: 'lintje-attachment',
    setup: (element) =>
      Object.assign(element, {
        removable: true,
        data: { id: 'a', name: 'verklaring.pdf', size: 1000, state: 'done' },
      }),
    gone: ['.lintje-attachment__action'],
    stays: ['.lintje-attachment__main'],
  },
]

describe('hand-built controls leave the paper', () => {
  for (const { tag, setup, gone, stays } of HAND_BUILT) {
    it(`${tag} prints without its own controls`, async () => {
      const element = await mount(tag, setup)
      const parts = (selectors: string[]): Element[] =>
        selectors.flatMap((selector) => [...element.shadowRoot!.querySelectorAll(selector)])
      for (const selector of gone)
        expect(parts([selector]).length, `${selector} is there`).toBeGreaterThan(0)
      const read = () => ({ gone: parts(gone).map(drawn), stays: parts(stays).map(drawn) })
      const { screen, paper } = await onPaper(read)
      expect(screen.gone.every(Boolean), 'the controls on screen').toBe(true)
      expect(paper.gone.some(Boolean), 'a control on paper').toBe(false)
      expect(paper.stays.every(Boolean), 'what they belong to, on paper').toBe(true)
    })
  }
})

describe('the filter zone on paper', () => {
  it('prints the sentence of a closed bar, without its counter, reset and toggle', async () => {
    const zone = await mount<HTMLElement & { open: boolean }>('lintje-filter-zone', (element) => {
      Object.assign(element, {
        total: 3,
        modified: 1,
        open: false,
        sentence: [
          { text: 'Je ziet ', emphasis: false },
          { text: 'Utrecht', emphasis: true },
        ],
      })
    })
    const part = (selector: string): Element | null => zone.shadowRoot!.querySelector(selector)
    const read = () => ({
      counter: drawn(part('.lintje-summary-bar__counter')!),
      reset: drawn(part('.lintje-summary-bar__reset')!),
      toggle: drawn(part('.lintje-filter-toggle')!),
      sentence: drawn(part('.lintje-summary-bar__sentence')!),
    })
    const { screen, paper } = await onPaper(read)
    expect(screen).toEqual({ counter: true, reset: true, toggle: true, sentence: true })
    expect(paper).toEqual({ counter: false, reset: false, toggle: false, sentence: true })
  })
})

/** What stays on one sheet where it fits, and what breaks between its rows. */
const BREAKS: { tag: string; value: string; setup?: (element: HTMLElement) => void }[] = [
  { tag: 'lintje-tile', value: 'avoid' },
  { tag: 'lintje-chart', value: 'avoid' },
  { tag: 'lintje-map', value: 'avoid' },
  { tag: 'lintje-graph', value: 'avoid' },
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

  it('leaves its name bar out too', async () => {
    const shell = await mount<HTMLElement & { data: ShellData }>('lintje-shell', (element) => {
      element.setAttribute('name-bar', '')
      element.data = { ...data, search: true }
    })
    const bar = shadow(shell, '.lintje-namebar')
    const { screen, paper } = await onPaper(() => getComputedStyle(bar).display)
    expect(screen).toBe('flex')
    expect(paper).toBe('none')
  })
})

describe('references on paper', () => {
  it.each([undefined, 'primary'])('prints a link list with its heading (tone %s)', async (tone) => {
    const list = await mount('lintje-link-list', (element) =>
      Object.assign(element, {
        heading: 'Zie ook',
        tone,
        items: [{ label: 'Subsidie aanvragen', href: '#subsidie' }],
      }),
    )
    const read = () => {
      const block = getComputedStyle(shadow(list, '.lintje-link-list'))
      return {
        shown: ['.lintje-link-list__heading', '.lintje-link-list__label'].every((part) =>
          shadow(list, part).checkVisibility({ visibilityProperty: true }),
        ),
        ink: getComputedStyle(shadow(list, '.lintje-link-list__link')).color,
        fill: block.backgroundColor,
        fillPrints: block.getPropertyValue('print-color-adjust'),
      }
    }
    const { screen, paper } = await onPaper(read)
    expect(paper.shown).toBe(true)
    // The band prints its fill, so its light words stay readable.
    if (tone) expect(paper).toEqual({ ...screen, fillPrints: 'exact' })
  })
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

describe('what folds shut is printed open: a tree and a grouped table', () => {
  it('prints a closed branch open without its arrow, and leaves a branch to fetch shut', async () => {
    const nodes: TreeNode[] = [
      {
        id: 'rijk',
        label: 'Rijksoverheid',
        children: [{ id: 'bzk', label: 'Binnenlandse Zaken' }],
      },
      { id: 'gem', label: 'Gemeenten', count: 342 },
    ]
    const tree = await mount<HTMLElement & { nodes: TreeNode[]; expanded: string[] }>(
      'lintje-tree-view',
      (element) => Object.assign(element, { label: 'Organisaties', nodes, expanded: [] }),
    )
    const toggles: unknown[] = []
    tree.addEventListener('lintje-node-toggle', (event) => toggles.push(event))
    const root = tree.shadowRoot!
    const read = () => ({
      child: root.querySelector('[data-id="bzk"]') !== null,
      fetched: root.querySelector('[data-id="gem"]')?.getAttribute('aria-expanded'),
      arrow: drawn(root.querySelector('[data-id="rijk"] .lintje-tree__arrow--toggle')!),
    })
    const { screen, paper } = await onPaper(read)
    expect(screen).toEqual({ child: false, fetched: 'false', arrow: true })
    expect(paper).toEqual({ child: true, fetched: 'false', arrow: false })
    expect(read().child, 'back on screen').toBe(false)
    expect(tree.expanded).toEqual([])
    expect(toggles).toHaveLength(0)
  })

  it('prints every group of a grouped table open, without the chevron', async () => {
    const table = await mount<HTMLElement & { data: DataTableData }>(
      'lintje-data-table',
      (element) =>
        (element.data = {
          caption: 'Aanvragen per afdeling',
          rowKey: 'id',
          groupBy: 'unit',
          columns: [
            { key: 'id', header: 'Aanvraag' },
            { key: 'unit', header: 'Afdeling' },
          ],
          rows: [
            { id: '1041', unit: 'Inkoop' },
            { id: '1042', unit: 'Inkoop' },
            { id: '2051', unit: 'Verkoop' },
          ],
        }),
    )
    const root = table.shadowRoot!
    const toggle = root.querySelector<HTMLElement>(
      '.lintje-data-table__full .lintje-data-table__group-toggle',
    )!
    toggle.click()
    await (table as unknown as { updateComplete: Promise<unknown> }).updateComplete
    const read = () => ({
      rows: root.querySelectorAll('.lintje-data-table__full .lintje-data-table__row').length,
      chevron: drawn(toggle.querySelector('.lintje-icon')!),
    })
    const { screen, paper } = await onPaper(read)
    expect(screen).toEqual({ rows: 1, chevron: true })
    expect(paper).toEqual({ rows: 3, chevron: false })
    expect(read().rows, 'back on screen').toBe(1)
  })
})

describe('tabs on paper', () => {
  it('prints the tabs in "Meer" in the row, which wraps, without the menu', async () => {
    const labels = ['Overzicht', 'Aanvragen', 'Documenten', 'Berichten', 'Geschiedenis']
    const tabs = await mount<LintjeTabs>('lintje-tabs', (element) => {
      element.tabs = labels.map((label) => ({ value: label.toLowerCase(), label }))
      element.style.width = '360px'
    })
    const { screen, paper } = await onPaper(() => ({
      tabs: [...tabs.shadowRoot!.querySelectorAll('.lintje-tabs__tab')].filter(
        (tab) => getComputedStyle(tab).visibility === 'visible',
      ).length,
      menu: shadow(tabs, '.lintje-tabs__more').getClientRects().length,
    }))
    expect(screen.tabs).toBeLessThan(labels.length)
    expect(screen.menu).toBe(1)
    expect(paper).toEqual({ tabs: labels.length, menu: 0 })
  })

  it('prints the word of every tab that shows only its icon, and no name above the content', async () => {
    const labels = ['Overzicht', 'Aanvragen', 'Documenten', 'Berichten', 'Geschiedenis']
    const tabs = await mount<LintjeTabs>('lintje-tabs', (element) => {
      element.tabs = labels.map((label) => ({
        value: label.toLowerCase(),
        label,
        icon: 'functioneel-vinkje',
      }))
      element.value = 'geschiedenis'
      element.style.width = '320px'
    })
    const { screen, paper } = await onPaper(() => ({
      words: [...tabs.shadowRoot!.querySelectorAll('.lintje-tabs__label')].filter(
        (label) => label.getBoundingClientRect().width > 1,
      ).length,
      names: [...tabs.shadowRoot!.querySelectorAll('.lintje-tabs__name')].filter(
        (name) => name.getClientRects().length > 0,
      ).length,
    }))
    expect(screen.words).toBeLessThan(labels.length)
    expect(screen.names).toBe(1)
    expect(paper).toEqual({ words: labels.length, names: 0 })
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
    await frames()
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
