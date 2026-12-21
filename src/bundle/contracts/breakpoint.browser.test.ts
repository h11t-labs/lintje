/**
 * Rule 9: what switches view at 768 px, each element by a marker of either view; and WCAG 1.4.10:
 * at 320 px wide, and at 320 × 256, a page scrolls only up and down and loses nothing.
 */
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import '../index'
import { deepActiveElement, standsIn } from '../../core/focus'
import '../../components/frame/app-search/app-search'
import '../../components/content/attachment/attachment'
import '../../components/content/audio-player/audio-player'
import '../../components/frame/breadcrumbs/breadcrumbs'
import '../../components/tables/link-list/link-list'
import '../../components/tables/card-list/card-list'
import '../../components/tables/card/card'
import '../../components/charts/chart/chart'
import '../../components/chat/chat-answer/chat-answer'
import '../../components/chat/chat-composer/chat-composer'
import '../../components/chat/chat-message/chat-message'
import '../../components/chat/chat-questions/chat-questions'
import '../../components/chat/chat-steps/chat-steps'
import '../../components/chat/chat-strip/chat-strip'
import '../../components/chat/chat/chat'
import '../../components/overlays/dialog/dialog'
import '../../components/feedback/conflict-alert/conflict-alert'
import '../../components/tables/data-table/data-table'
import '../../components/tables/description-list/description-list'
import '../../components/tables/cells/cells'
import '../../components/content/document-viewer/document-viewer'
import '../../components/overlays/drawer/drawer'
import '../../components/feedback/empty-state/empty-state'
import '../../components/charts/explainer/explainer'
import '../../components/filters/filter-zone/filter-zone'
import '../../components/frame/footer/footer'
import '../../components/forms/form-actions/form-actions'
import '../../components/forms/form/form'
import '../../components/actions/date-stepper/date-stepper'
import '../../components/inputs/file-upload/file-upload'
import '../../components/inputs/find/find'
import '../../components/content/log-viewer/log-viewer'
import '../../components/content/photo-wall/photo-wall'
import '../../components/inputs/select/select'
import '../../components/inputs/slot-picker/slot-picker'
import '../../components/inputs/text-editor/text-editor'
import '../../components/inputs/text-input/text-input'
import '../../components/charts/kpi-row/kpi-row'
import '../../components/tables/list/list'
import '../../components/map/map/map'
import '../../components/graph/graph/graph'
import '../../components/overlays/modal/modal'
import '../../components/frame/notifications/notifications'
import '../../components/tables/pagination/pagination'
import '../../components/forms/repeater/repeater'
import '../../components/layout/split-pane/split-pane'
import '../../components/forms/stepper/stepper'
import '../../components/tables/timeline/timeline'
import '../../components/frame/sub-nav/sub-nav'
import '../../components/frame/user-menu/user-menu'
import '../../components/layout/tabs/tabs'
import '../../components/feedback/toast/toast'
import '../../components/content/translator/translator'
import '../../components/filters/filter-bar/filter-bar'
import '../../components/filters/filter-column/filter-column'
import '../../components/frame/page-header/page-header'
import '../../components/frame/shell/shell'
import '../../components/actions/button/button'
import '../../components/actions/menu-button/menu-button'
import '../../components/layout/grid/grid'
import '../../components/layout/grid-item/grid-item'
import '../../components/layout/tile/tile'
import type { LintjeFilterZone } from '../../components/filters/filter-zone/filter-zone'
import type { LintjeNotifications } from '../../components/frame/notifications/notifications'
import type { ListItem } from '../../components/tables/list/list'
import type { Step } from '../../components/forms/stepper/stepper'
import type { TabItem } from '../../components/layout/tabs/tabs'
import type {
  ChartData,
  ChatData,
  GraphData,
  DataTableData,
  FilterBarData,
  FilterColumnData,
  KpiRowData,
  MapData,
  ShellData,
} from '../../types'
import { frames } from '../../core/test-frames'

/** What the assistant asks: a second, optional question, so Vorige and Overslaan stand. */
const ASKED: ChatData['turns'][number]['answer'] = {
  state: 'needs-clarification',
  text: 'Dat kan ik op meer manieren tellen.',
  questions: {
    questions: [
      {
        id: 'periode',
        label: 'Periode',
        text: 'Welke periode bedoel je?',
        kind: 'one',
        options: [
          { value: '2025', label: 'Heel 2025' },
          { value: '12m', label: 'Afgelopen 12 maanden' },
        ],
      },
      {
        id: 'provincies',
        label: 'Provincies',
        text: 'Welke provincies tel ik mee?',
        kind: 'many',
        optional: true,
        options: [
          { value: 'ut', label: 'Utrecht' },
          { value: 'gld', label: 'Gelderland' },
        ],
      },
    ],
  },
}

interface Row {
  tag: string
  /** What the reader sees of the other view. */
  marker: string
  mount: () => Promise<HTMLElement>
  wide: (element: HTMLElement) => boolean
  phone: (element: HTMLElement) => boolean
}

/**
 * The rows that fail today, by `<tag> :: <marker>`; each has its GitHub issue above it. A
 * row that passes while it matches an entry fails, so the fix takes its entry out.
 */
const KNOWN: RegExp[] = []

/* Helpers ----------------------------------------------------------------- */

/** Half the ribbon's width, in px: the ribbon is in rem. */
function halfRibbon(element: HTMLElement): number {
  const ribbon = getComputedStyle(element).getPropertyValue('--w-ribbon')
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
  return (parseFloat(ribbon) * (ribbon.trim().endsWith('rem') ? rem : 1)) / 2
}

/** The band's one corner, top right; -1 without a band or with a corner elsewhere. */
function cornerOf(element: HTMLElement): number {
  const band = find(element, '.lintje-page-header--band')
  if (!band) return -1
  const style = getComputedStyle(band)
  if (parseFloat(style.borderTopLeftRadius) !== 0) return -1
  return parseFloat(style.borderTopRightRadius)
}

/** Every match under a root, through each open shadow root. */
function all(root: ParentNode, selector: string, found: Element[] = []): Element[] {
  for (const element of root.querySelectorAll('*')) {
    if (element.matches(selector)) found.push(element)
    if (element.shadowRoot) all(element.shadowRoot, selector, found)
  }
  return found
}

/** The first match in the element's shadow root, else among its children. */
const find = (root: Element, selector: string): HTMLElement | null =>
  (all(root.shadowRoot ?? root, selector)[0] as HTMLElement | undefined) ??
  (all(root, selector)[0] as HTMLElement | undefined) ??
  null

/** Drawn and larger than the 1 px of a visually hidden text. */
function seen(element: Element | null | undefined): element is HTMLElement {
  if (!element) return false
  const box = element.getBoundingClientRect()
  return box.width > 1 && box.height > 1 && getComputedStyle(element).visibility !== 'hidden'
}

const shown = (root: Element, selector: string): boolean => seen(find(root, selector))

const box = (element: Element | null): DOMRect =>
  element?.getBoundingClientRect() ?? new DOMRect(NaN, NaN, NaN, NaN)

/** Whether `lower` starts at or under the bottom of `upper` (1 px for rounding). */
const below = (upper: Element | null, lower: Element | null): boolean =>
  box(lower).top >= box(upper).bottom - 1

/** Whether `left` stands beside `right` on the same line, whatever their heights. */
const beside = (left: Element | null, right: Element | null): boolean =>
  box(left).right <= box(right).left + 1 &&
  box(left).top < box(right).bottom &&
  box(right).top < box(left).bottom

/** Whether both start on one line. */
const level = (a: Element | null, b: Element | null): boolean =>
  Math.abs(box(a).top - box(b).top) < 2

/** Puts the element on the page, drawn. */
async function append<T extends HTMLElement>(element: T): Promise<T> {
  document.body.append(element)
  await (element as T & { updateComplete?: Promise<unknown> }).updateComplete
  return element
}

function create<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> & Record<string, unknown> = {},
): HTMLElementTagNameMap[K] {
  return Object.assign(document.createElement(tag), props)
}

/** A screen's height of page, to scroll an element by. */
function spacer(): HTMLElement {
  const block = document.createElement('div')
  block.style.height = '100vh'
  return block
}

/** Scrolls the page until the element starts two thirds down the screen. */
function lowerThird(element: Element): void {
  window.scrollBy(0, box(element).top - (window.innerHeight * 2) / 3)
}

async function viewport(width: number, height: number): Promise<void> {
  // Firefox reports a media query's change against the last frame drawn: an element mounted and
  // resized within one frame hears nothing.
  await frames()
  await page.viewport(width, height)
  // WebKit resizes the frame after `viewport()` resolves.
  await expect.poll(() => window.innerWidth).toBe(width)
}

/* Sample data ------------------------------------------------------------- */

const NAVIGATION: ShellData['navigation'] = [
  { label: 'Overzicht', href: '#overzicht', active: true },
  { label: 'Aanvragen', href: '#aanvragen' },
  { label: 'Rapportages', href: '#rapportages' },
]

/** A photo that needs no request: the grid does not wait for it. */
const PHOTO =
  'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 3 2%22/%3E'

const OFFICES = ['Utrecht', 'Zwolle', 'Arnhem', 'Leeuwarden', 'Middelburg', 'Maastricht']

function tableRows(count: number): DataTableData['rows'] {
  return Array.from({ length: count }, (_, index) => ({
    name: `${OFFICES[index % OFFICES.length]} ${index + 1}`,
    region: index % 2 ? 'Noord' : 'Zuid',
    requests: 100 + index,
    handler: index % 3 ? (index % 2 ? 'ab' : 'jv') : null,
  }))
}

const TABLE: DataTableData = {
  caption: 'Loketten',
  rowKey: 'name',
  selectable: true,
  checkedIds: ['Utrecht 1'],
  bulkActions: [{ value: 'toewijzen', label: 'Toewijzen' }],
  pageSize: 20,
  columns: [
    { key: 'name', header: 'Loket' },
    { key: 'region', header: 'Regio' },
    { key: 'requests', header: 'Aanvragen' },
    {
      key: 'handler',
      header: 'Behandelaar',
      format: 'person',
      mobileMeasure: true,
      people: {
        jv: { name: 'J. de Vries', initials: 'JV' },
        ab: { name: 'A. Bakker', initials: 'AB' },
      },
    },
  ],
  rows: tableRows(20),
}

const HOURS = ['8:00', '9:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00']
const DAYS = ['ma', 'di', 'wo', 'do', 'vr']

const HEATMAP: ChartData = {
  title: 'Drukte aan het loket',
  description: 'Bezoekers per uur en per werkdag.',
  state: 'ready',
  chart: {
    kind: 'heatmap',
    columnLabels: HOURS,
    rowLabels: DAYS,
    values: DAYS.map((_, day) => HOURS.map((__, hour) => 10 + day * 3 + hour)),
    unit: 'bezoekers',
  },
}

const RADAR: ChartData = {
  title: 'Kwaliteit per aspect',
  description: 'Gemiddelde score per aspect, schaal 0 tot 10.',
  state: 'ready',
  chart: {
    kind: 'radar',
    axes: ['Bereikbaarheid', 'Tijdigheid', 'Duidelijkheid', 'Juistheid', 'Bejegening'],
    max: 10,
    threshold: 7,
    series: [{ label: 'Q3 2026', values: [7.8, 6.1, 7.4, 8.6, 8.9] }],
  },
}

const DUMBBELL: ChartData = {
  title: 'Tevredenheid per loket',
  description: 'Gemiddeld rapportcijfer per loket in 2024 en 2026.',
  state: 'ready',
  chart: {
    kind: 'dumbbell',
    fromLabel: '2024',
    toLabel: '2026',
    min: 5,
    max: 9,
    rows: [
      { label: 'Groningen', from: 6.8, to: 7.3 },
      { label: 'Zwolle', from: 7.2, to: 7.2 },
      { label: 'Utrecht', from: 7.6, to: 7.1 },
    ],
  },
}

const TREEMAP: ChartData = {
  title: 'Uitgaven per terrein',
  description: 'Uitgaven per terrein, totaal 100 mld euro.',
  state: 'ready',
  chart: {
    kind: 'treemap',
    unit: 'mld euro',
    parts: [
      {
        label: 'Zorg',
        parts: [
          { label: 'Ziekenhuizen', value: 30 },
          { label: 'Wijkzorg', value: 20 },
        ],
      },
      { label: 'Onderwijs', value: 30 },
      { label: 'Wonen', value: 20 },
    ],
  },
}

const SANKEY: ChartData = {
  title: 'Aanvragen van indiening tot uitkomst',
  description: 'Aanvragen per stap, van indiening tot uitkomst.',
  state: 'ready',
  chart: {
    kind: 'sankey',
    steps: [
      { label: 'Ingediend', nodes: [{ id: 'in', label: 'Aanvragen' }] },
      {
        label: 'Uitkomst',
        nodes: [
          { id: 'toegekend', label: 'Toegekend' },
          { id: 'afgewezen', label: 'Afgewezen' },
        ],
      },
    ],
    flows: [
      { from: 'in', to: 'toegekend', value: 740 },
      { from: 'in', to: 'afgewezen', value: 260 },
    ],
  },
}

const TABS: TabItem[] = [
  { value: 'overzicht', label: 'Overzicht' },
  { value: 'aanvragen', label: 'Aanvragen', count: 12 },
  { value: 'documenten', label: 'Documenten' },
  { value: 'berichten', label: 'Berichten' },
  { value: 'instellingen', label: 'Instellingen' },
  { value: 'geschiedenis', label: 'Geschiedenis' },
]

const PANEL_TABS: TabItem[] = [
  {
    value: 'gegevens',
    label: 'Gegevens',
    icon: 'op-kantoor-document-blanco',
    hint: 'Naam en adres',
  },
  { value: 'betaling', label: 'Betaling', icon: 'functioneel-mail', hint: 'Rekening en termijn' },
]

const STEPS: Step[] = [
  { label: 'Gegevens', state: 'done', href: '#gegevens' },
  { label: 'Adres', state: 'done', href: '#adres' },
  { label: 'Inkomen', state: 'current' },
  { label: 'Bijlagen', state: 'next' },
  { label: 'Versturen', state: 'next' },
]

const STEPS_WITH_CONTENT: Step[] = STEPS.map((step) => ({
  ...step,
  value: step.label.toLowerCase(),
}))

/** A stepper's slotted child for a step; unassigned, it has no box. */
const content = (stepper: HTMLElement, step: string): HTMLElement | null =>
  stepper.querySelector<HTMLElement>(`[data-step="${step}"]`)

/** Only the current step's content is drawn. */
const currentOnly = (stepper: HTMLElement): boolean =>
  STEPS_WITH_CONTENT.every(
    (step) => seen(content(stepper, step.value!)) === (step.state === 'current'),
  )

/** Every step's content is drawn, each under its own step's name. */
const everyStep = (stepper: HTMLElement): boolean =>
  all(stepper.shadowRoot!, '.lintje-stepper__name').every((name, index) => {
    const own = content(stepper, STEPS_WITH_CONTENT[index]!.value!)
    return seen(own) && below(name, own)
  })

const LONG_TITLE: ListItem = {
  id: 'l',
  title:
    'Uw aanvraag is ontvangen. Binnen acht weken krijgt u een besluit, en bij vragen kunt u ons op werkdagen bellen.',
  meta: '10:12',
}

/** A list's filters: one choice, so the phone's button carries its number. */
const COLUMN: FilterColumnData = {
  count: '3 van 12 producten',
  filters: [
    {
      key: 'soort',
      label: 'Soort',
      kind: 'multiselect',
      options: [
        { value: 'data', label: 'Dataproducten', count: 5 },
        { value: 'ai', label: 'AI-diensten', count: 4 },
      ],
      value: ['data'],
      default: [],
    },
  ],
}

const FILTERS: FilterBarData = {
  open: true,
  filters: [
    {
      key: 'periode',
      label: 'Periode',
      kind: 'select',
      options: [
        { value: 'Deze week', label: 'Deze week' },
        { value: 'Deze maand', label: 'Deze maand' },
      ],
      value: 'Deze week',
      default: 'Deze week',
    },
    {
      key: 'regio',
      label: 'Regio',
      kind: 'select',
      options: [
        { value: 'Alle regio’s', label: 'Alle regio’s' },
        { value: 'Noord', label: 'Noord' },
      ],
      value: 'Alle regio’s',
      default: 'Alle regio’s',
    },
  ],
}

const KPIS: KpiRowData = {
  columns: 4,
  kpis: [
    { label: 'Aanvragen', value: 1284 },
    { label: 'Afgehandeld', value: 1102 },
    { label: 'Openstaand', value: 182 },
    { label: 'Doorlooptijd', value: 12, suffix: 'dagen' },
  ],
}

/** A grey square, so the picture has a size without a request. */
const PICTURE =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="90"><rect width="160" height="90" fill="#ccc"/></svg>',
  )

const GRAPH: GraphData = {
  title: 'Samenwerking',
  description: 'Een ministerie met twee diensten en een gemeente.',
  types: [{ key: 'org', label: 'Organisatie', icon: 'gebouwen-basis-kantoorgebouw' }],
  nodes: [
    { id: 'min', label: 'Ministerie van Wonen', type: 'org' },
    { id: 'a', label: 'Dienst Subsidies', type: 'org' },
    { id: 'b', label: 'Rijksdienst Gegevens', type: 'org' },
    { id: 'c', label: 'Gemeente Deventer', type: 'org' },
  ],
  edges: [
    { from: 'min', to: 'a' },
    { from: 'min', to: 'b' },
    { from: 'b', to: 'c' },
  ],
}

const MAP: MapData = {
  title: 'Loketten',
  variant: 'points',
  geo: 'netherlands',
  unit: 'aanvragen',
  description: 'Loketten in Nederland; de grootte van de stip is het aantal aanvragen.',
  values: [
    { id: 'utrecht', label: 'Utrecht', value: 120, lon: 5.12, lat: 52.09 },
    { id: 'zwolle', label: 'Zwolle', value: 80, lon: 6.09, lat: 52.51 },
    { id: 'arnhem', label: 'Arnhem', value: 95, lon: 5.9, lat: 51.98 },
  ],
}

/** Two layers, so the legend has layer names. */
const STACKED_MAP: MapData = {
  ...MAP,
  variant: 'plots',
  values: [],
  plots: [
    { variant: 'points', label: 'Loketten', values: MAP.values },
    {
      variant: 'points',
      label: 'Servicepunten',
      values: [{ id: 'breda', label: 'Breda', value: 30, lon: 4.78, lat: 51.59 }],
    },
  ],
}

const ANSWER = Array.from(
  { length: 12 },
  () =>
    'In maart kwamen 1.284 aanvragen binnen, 8 procent meer dan in februari. De meeste kwamen uit de regio Noord; het aandeel van de regio Zuid bleef gelijk.',
).join(' ')

const CHAT: ChatData = {
  turns: [
    {
      id: '1',
      message: { text: 'Hoeveel aanvragen kwamen er in maart binnen?' },
      answer: { state: 'ready', text: ANSWER },
    },
  ],
}

/* The rows ---------------------------------------------------------------- */

/** The lines a text takes. */
const lines = (title: HTMLElement | null): number =>
  title
    ? Math.round(box(title).height / parseFloat(getComputedStyle(title).lineHeight))
    : Number.NaN

/** Whether the first and the last tab stand on one line. */
function oneLine(element: HTMLElement): boolean {
  const tabs = all(element.shadowRoot!, '.lintje-tabs__tab')
  return level(tabs[0]!, tabs.at(-1)!)
}

/** A "Filters" button in the header: the sentence under it opens the sheet instead. */
const filtersButton = (shell: HTMLElement): HTMLElement | undefined =>
  all(shell.shadowRoot!, '.lintje-mobile-header__button').find((button) =>
    button.textContent?.includes('Filters'),
  ) as HTMLElement | undefined

/** The question, with the page scrolled well into its answer. */
function scrolledPast(chat: HTMLElement): HTMLElement | null {
  window.scrollTo(0, 0)
  const question = find(chat, 'lintje-chat-message')
  window.scrollBy(0, box(question).bottom + 100)
  return question
}

const SUBTITLES = { subtitle: 'Per uur, per werkdag, dit kwartaal', mobileSubtitle: 'Dit kwartaal' }

/** A tile's row for the shorter subtitle its host gives for a phone. */
function subtitleRow(
  tag: 'lintje-chart' | 'lintje-map' | 'lintje-data-table',
  data: ChartData | MapData | DataTableData,
): Row {
  const subtitle = (element: HTMLElement): string | undefined =>
    find(element, '.lintje-tile__sub')?.textContent ?? undefined
  return {
    tag,
    marker: 'the shorter subtitle replaces the subtitle',
    mount: () =>
      append(Object.assign(document.createElement(tag), { data: { ...data, ...SUBTITLES } })),
    wide: (element) => subtitle(element) === SUBTITLES.subtitle,
    phone: (element) => subtitle(element) === SUBTITLES.mobileSubtitle,
  }
}

const ROWS: Row[] = [
  {
    tag: 'lintje-log-viewer',
    marker: 'the level is a select beside the search button, without the field',
    mount: () =>
      append(
        create('lintje-log-viewer', {
          data: {
            title: 'Importlog',
            entries: [{ id: 'a', time: '14:03:21.004', level: 'info', message: 'Start import' }],
          },
        }),
      ),
    wide: (element) =>
      shown(element, 'lintje-segmented') &&
      beside(find(element, 'lintje-segmented'), find(element, 'lintje-find')),
    phone: (element) =>
      shown(element, 'lintje-select') &&
      !shown(element, 'lintje-find') &&
      beside(find(element, 'lintje-select'), find(element, '.lintje-log-viewer__search')),
  },
  {
    tag: 'lintje-find',
    marker: 'the field fills the width',
    mount: () => append(create('lintje-find', { value: 'aanvraag', total: 7, current: 2 })),
    wide: (element) => box(element).width < document.body.clientWidth / 2,
    phone: (element) => Math.abs(box(element).width - document.body.clientWidth) < 2,
  },
  {
    tag: 'lintje-shell',
    marker: 'the top bar’s menu gives way to a header with a Menu button',
    mount: () =>
      append(create('lintje-shell', { data: { name: 'Vergunningen', navigation: NAVIGATION } })),
    wide: (element) => shown(element, '.lintje-shell__nav a[href="#aanvragen"]'),
    phone: (element) => shown(element, '.lintje-mobile-header__button--menu'),
  },
  {
    tag: 'lintje-shell',
    marker: 'the open search field of the name bar gives way to an icon',
    mount: () => {
      const shell = create('lintje-shell', {
        data: { name: 'Vergunningen', navigation: NAVIGATION, search: true },
      })
      shell.setAttribute('name-bar', '')
      return append(shell)
    },
    wide: (element) => shown(element, '.lintje-namebar lintje-text-input'),
    phone: (element) => shown(element, '.lintje-mobile-header [aria-label="Zoeken"]'),
  },
  {
    tag: 'lintje-shell',
    marker: 'the side menu gives way to a header with a Menu button',
    mount: () =>
      append(
        create('lintje-shell', {
          data: { name: 'Vergunningen', layout: 'side', navigation: NAVIGATION },
        }),
      ),
    wide: (element) => shown(element, '.lintje-nav a[href="#aanvragen"]'),
    phone: (element) => shown(element, '.lintje-mobile-header__button--menu'),
  },
  {
    tag: 'lintje-shell',
    marker: 'with mobile-tabs the pages stand as tabs at the bottom, Menu last',
    mount: () =>
      append(
        create('lintje-shell', {
          mobileTabs: true,
          data: { name: 'Vergunningen', layout: 'side', navigation: NAVIGATION },
        }),
      ),
    wide: (element) =>
      shown(element, '.lintje-nav a[href="#aanvragen"]') && !shown(element, '.lintje-tab-bar'),
    phone: (element) =>
      shown(element, '.lintje-tab-bar a[href="#aanvragen"]') &&
      shown(element, '.lintje-tab-bar__tab--menu') &&
      !shown(element, '.lintje-mobile-header__button--menu'),
  },
  {
    tag: 'lintje-shell',
    marker: 'the environment reads its first three letters',
    mount: () =>
      append(
        create('lintje-shell', {
          data: { name: 'Vergunningen', environment: 'Acceptatie', navigation: NAVIGATION },
        }),
      ),
    wide: (element) =>
      shown(element, '.lintje-logobar__environment-label') &&
      !shown(element, '.lintje-logobar__environment-short'),
    phone: (element) =>
      shown(element, '.lintje-logobar__environment-short') &&
      !shown(element, '.lintje-logobar__environment-label'),
  },
  {
    tag: 'lintje-filter-zone',
    marker: 'the sentence alone stands in place of the controls',
    mount: async () => {
      const element = create('lintje-filter-zone', {
        total: 1,
        open: true,
        sentence: [{ text: 'Je ziet: deze week', emphasis: false }],
      }) as LintjeFilterZone
      element.innerHTML = '<input aria-label="Periode" />'
      return append(element)
    },
    wide: (element) =>
      seen(element.querySelector('input')) && shown(element, '.lintje-filter-toggle'),
    phone: (element) =>
      shown(element, '.lintje-filter-bar__mobile-summary') && !seen(element.querySelector('input')),
  },
  {
    tag: 'lintje-filter-bar',
    marker: 'the sentence alone stands in place of the fields',
    mount: () => append(create('lintje-filter-bar', { data: FILTERS })),
    wide: (element) =>
      shown(element, 'lintje-field') && !shown(element, '.lintje-filter-bar__mobile-summary'),
    phone: (element) =>
      shown(element, '.lintje-filter-bar__mobile-summary') && !shown(element, 'lintje-field'),
  },
  {
    tag: 'lintje-filter-column',
    marker: 'one button "Filters" with the count stands in place of the column and the chips',
    mount: () => append(create('lintje-filter-column', { data: COLUMN })),
    wide: (element) =>
      shown(element, '.lintje-filter-column__filters') &&
      shown(element, '.lintje-filter-column__chip') &&
      !shown(element, '.lintje-filter-column__open'),
    phone: (element) =>
      shown(element, '.lintje-filter-column__open') &&
      shown(element, '.lintje-filter-column__count') &&
      !shown(element, '.lintje-filter-column__filters') &&
      !shown(element, '.lintje-filter-column__chip'),
  },
  {
    tag: 'lintje-kpi-row',
    marker: 'two KPIs side by side, the third under the first',
    mount: () => append(create('lintje-kpi-row', { data: KPIS })),
    wide: (element) => {
      const kpis = all(element.shadowRoot!, 'lintje-kpi')
      return kpis.every((kpi) => level(kpis[0]!, kpi))
    },
    phone: (element) => {
      const [first, second, third] = all(element.shadowRoot!, 'lintje-kpi')
      return level(first!, second!) && below(first!, third!)
    },
  },
  {
    tag: 'lintje-data-table',
    marker: 'the rows become a list of names with their measure, a person too',
    mount: () => append(create('lintje-data-table', { data: TABLE })),
    wide: (element) =>
      shown(element, '.lintje-data-table__full') && !shown(element, '.lintje-data-table__mobile'),
    phone: (element) =>
      shown(element, '.lintje-data-table__mobile .lintje-data-table__mobile-name') &&
      shown(element, '.lintje-data-table__mobile-measure lintje-person') &&
      !shown(element, '.lintje-data-table__full'),
  },
  {
    tag: 'lintje-data-table',
    marker: 'the selection bar sticks to the bottom of the screen',
    mount: async () => {
      document.body.append(spacer())
      const element = await append(create('lintje-data-table', { data: TABLE }))
      document.body.append(spacer())
      return element
    },
    wide: (element) => {
      lowerThird(element)
      const bar = find(element, '.lintje-data-table__selection')
      // At the head of the table, over its first row.
      return (
        seen(bar) && box(bar).top < box(find(element, '.lintje-data-table__full tbody tr')).bottom
      )
    },
    phone: (element) => {
      lowerThird(element)
      const bar = find(element, '.lintje-data-table__selection')
      // The rows run past the screen; the bar after them stands on its bottom edge.
      return (
        seen(bar) &&
        box(find(element, '.lintje-data-table__mobile')).bottom > window.innerHeight &&
        Math.abs(box(bar).bottom - window.innerHeight) < 1
      )
    },
  },
  {
    tag: 'lintje-chart',
    marker: 'the heatmap turns on its side: the days become columns',
    mount: () => append(create('lintje-chart', { data: HEATMAP })),
    wide: (element) => find(element, '.lintje-heatmap__column-label')?.textContent === HOURS[0],
    phone: (element) => find(element, '.lintje-heatmap__column-label')?.textContent === DAYS[0],
  },
  {
    tag: 'lintje-chart',
    marker: 'the radar becomes a row of bars per axis',
    mount: () => append(create('lintje-chart', { data: RADAR })),
    wide: (element) =>
      shown(element, '.lintje-radar__ring') && !find(element, '.lintje-radar__row'),
    phone: (element) =>
      shown(element, '.lintje-radar__row') && !find(element, '.lintje-radar__ring'),
  },
  {
    tag: 'lintje-chart',
    marker: 'the dumbbell drops its name column: each name stands above its row',
    mount: () => append(create('lintje-chart', { data: DUMBBELL })),
    wide: (element) =>
      shown(element, '.lintje-dumbbell__name') && !find(element, '.lintje-dumbbell__name--above'),
    phone: (element) => shown(element, '.lintje-dumbbell__name--above'),
  },
  {
    tag: 'lintje-chart',
    marker: 'the treemap becomes a strip of the whole over a row per part, opened on a tap',
    mount: () => append(create('lintje-chart', { data: TREEMAP })),
    wide: (element) =>
      shown(element, '.lintje-treemap__area') && !find(element, '.lintje-treemap__row'),
    phone: (element) =>
      shown(element, '.lintje-treemap__strip') &&
      shown(element, '.lintje-treemap__toggle[aria-expanded="false"]') &&
      !find(element, '.lintje-treemap__area'),
  },
  {
    tag: 'lintje-chart',
    marker: 'the sankey becomes a bar per source with a row per target',
    mount: () => append(create('lintje-chart', { data: SANKEY })),
    wide: (element) =>
      shown(element, '.lintje-sankey__band') && !find(element, '.lintje-sankey__bar'),
    phone: (element) =>
      shown(element, '.lintje-sankey__bar') && !find(element, '.lintje-sankey__band'),
  },
  {
    tag: 'lintje-tabs',
    marker: 'the tabs scroll instead of going into "Meer"',
    mount: async () => {
      const element = create('lintje-tabs', { tabs: TABS, label: 'Onderdelen' })
      element.style.width = '320px'
      return append(element)
    },
    wide: (element) => seen(find(element, '.lintje-tabs__more')),
    phone: (element) => {
      const row = find(element, '.lintje-tabs__list')!
      return (
        oneLine(element) &&
        row.scrollWidth > row.clientWidth &&
        !seen(find(element, '.lintje-tabs__more'))
      )
    },
  },
  {
    tag: 'lintje-tabs',
    marker: 'a panel tab stands its icon above the label, and keeps the hint under it',
    mount: () =>
      append(create('lintje-tabs', { tabs: PANEL_TABS, variant: 'panel', label: 'Onderdelen' })),
    wide: (element) =>
      shown(element, '.lintje-tabs__hint') &&
      level(find(element, '.lintje-tabs__icon'), find(element, '.lintje-tabs__label')),
    phone: (element) =>
      shown(element, '.lintje-tabs__hint') &&
      below(find(element, '.lintje-tabs__icon'), find(element, '.lintje-tabs__label')) &&
      below(find(element, '.lintje-tabs__label'), find(element, '.lintje-tabs__hint')),
  },
  {
    tag: 'lintje-timeline',
    marker: 'every moment on one side, the date above the title',
    mount: () =>
      append(
        create('lintje-timeline', {
          placement: 'alternate',
          moments: ['2019', '2021', '2023'].map((year) => ({
            when: year,
            title: `Fase ${year}`,
            text: 'Een zin over wat er in dat jaar gebeurde, lang genoeg voor een paar regels.',
          })),
        }),
      ),
    wide: (element) => {
      const [first, second] = all(element.shadowRoot!, '.lintje-timeline__row--moment')
      return beside(second ?? null, first ?? null)
    },
    phone: (element) => {
      const [first, second] = all(element.shadowRoot!, '.lintje-timeline__row--moment')
      return (
        below(first ?? null, second ?? null) &&
        below(find(element, '.lintje-timeline__date'), find(element, '.lintje-timeline__title'))
      )
    },
  },
  {
    tag: 'lintje-timeline',
    marker: 'a lying timeline stands, every moment on one side',
    mount: () =>
      append(
        create('lintje-timeline', {
          orientation: 'horizontal',
          placement: 'alternate',
          moments: ['2019', '2021', '2023'].map((year) => ({
            when: year,
            at: year,
            title: `Fase ${year}`,
          })),
        }),
      ),
    wide: (element) => {
      const [first, second] = all(element.shadowRoot!, '.lintje-timeline__row--moment')
      return (
        shown(element, '.lintje-timeline__axis') &&
        box(second ?? null).left > box(first ?? null).left + 1
      )
    },
    phone: (element) => {
      const [first, second] = all(element.shadowRoot!, '.lintje-timeline__row--moment')
      return !shown(element, '.lintje-timeline__axis') && below(first ?? null, second ?? null)
    },
  },
  {
    tag: 'lintje-stepper',
    marker: 'one line "Stap 3 van 5" with a bar',
    mount: () =>
      append(create('lintje-stepper', { steps: STEPS, label: 'Stappen van de aanvraag' })),
    wide: (element) => {
      const steps = all(element.shadowRoot!, '.lintje-stepper__step')
      return steps.length === STEPS.length && level(steps[0]!, steps.at(-1)!)
    },
    phone: (element) =>
      Boolean(find(element, '.lintje-stepper__summary')?.textContent?.includes('Stap 3 van 5')) &&
      shown(element, 'lintje-progress-bar') &&
      !shown(element, '.lintje-stepper__step'),
  },
  {
    tag: 'lintje-stepper',
    marker:
      "the current step's content stands under the bar; a vertical stepper keeps every step's",
    mount: async () => {
      const wrapper = document.createElement('div')
      for (const orientation of ['horizontal', 'vertical'] as const) {
        const stepper = create('lintje-stepper', { steps: STEPS_WITH_CONTENT, orientation })
        stepper.innerHTML = STEPS_WITH_CONTENT.map(
          (step) =>
            `<p slot="${step.value}" data-step="${step.value}">Inhoud van ${step.label}</p>`,
        ).join('')
        wrapper.append(stepper)
      }
      return append(wrapper)
    },
    wide: (wrapper) => {
      const [row, column] = wrapper.children as unknown as [HTMLElement, HTMLElement]
      return (
        currentOnly(row) &&
        below(find(row, '.lintje-stepper__list'), content(row, 'inkomen')) &&
        everyStep(column)
      )
    },
    phone: (wrapper) => {
      const [row, column] = wrapper.children as unknown as [HTMLElement, HTMLElement]
      return (
        currentOnly(row) &&
        below(find(row, 'lintje-progress-bar'), content(row, 'inkomen')) &&
        everyStep(column)
      )
    },
  },
  {
    tag: 'lintje-split-pane',
    marker: 'a switch shows one panel in place of the separator',
    mount: async () => {
      const element = create('lintje-split-pane', { startLabel: 'Lijst', endLabel: 'Details' })
      element.innerHTML = '<p slot="start">Aanvragen</p><p slot="end">Aanvraag 12</p>'
      return append(element)
    },
    wide: (element) =>
      shown(element, '[role="separator"]') &&
      shown(element, '.lintje-split-pane__pane--start') &&
      shown(element, '.lintje-split-pane__pane--end') &&
      !shown(element, 'lintje-segmented'),
    phone: (element) =>
      shown(element, 'lintje-segmented') &&
      shown(element, '.lintje-split-pane__pane--start') &&
      !shown(element, '.lintje-split-pane__pane--end') &&
      !shown(element, '[role="separator"]'),
  },
  {
    tag: 'lintje-list',
    marker: 'a long title wraps instead of being cut to one line',
    mount: async () => {
      const element = create('lintje-list', { items: [LONG_TITLE] })
      element.style.width = '320px'
      return append(element)
    },
    wide: (element) => lines(find(element, '.lintje-list__title')) === 1,
    phone: (element) => lines(find(element, '.lintje-list__title')) > 1,
  },
  {
    tag: 'lintje-sortable-list',
    marker: 'the status of a row that opens stands under its sub instead of beside its title',
    mount: () =>
      append(
        create('lintje-sortable-list', {
          items: [
            {
              id: 'brief',
              label: 'Brief',
              content: 'brief',
              sub: '2 pagina’s',
              status: { label: 'Concept', tone: 'warning' },
            },
          ],
        }),
      ),
    wide: (element) =>
      beside(
        find(element, '.lintje-sortable-list__title'),
        find(element, '.lintje-sortable-list__status'),
      ),
    phone: (element) =>
      below(
        find(element, '.lintje-sortable-list__sub'),
        find(element, '.lintje-sortable-list__status'),
      ),
  },
  {
    tag: 'lintje-page-header',
    marker: 'the dashboard’s name stands above the title, the description stays under it',
    mount: () =>
      append(
        create('lintje-page-header', {
          data: {
            kicker: 'Dienstverlening',
            title: 'Aanvragen',
            description:
              'Alle aanvragen van dit jaar, per regio en per loket, met de wachttijd en het aantal afwijzingen.',
          },
        }),
      ),
    wide: (element) =>
      shown(element, '.lintje-page-header__description') &&
      !shown(element, '.lintje-page-header__kicker'),
    phone: (element) => {
      const title = find(element, '.lintje-page-header__title')
      const description = find(element, '.lintje-page-header__description')
      return (
        below(find(element, '.lintje-page-header__kicker'), title) &&
        seen(description) &&
        below(title, description) &&
        box(description).right <= window.innerWidth + 1 &&
        element.scrollWidth <= element.clientWidth
      )
    },
  },
  {
    tag: 'lintje-page-header',
    marker: 'actions that do not fit on one line go into "Meer"; the last stays',
    mount: async () => {
      const header = create('lintje-page-header', {
        data: { title: 'Teamoverleg 2 oktober', description: '4:12 · 3 sprekers' },
      })
      for (const [label, variant] of [
        ['Exporteren', 'secondary'],
        ['Delen', 'secondary'],
        ['Verwijderen', 'danger'],
        ['Opslaan', 'primary'],
      ] as const) {
        const button = create('lintje-button', { variant, slot: 'actions' })
        button.textContent = label
        header.append(button)
      }
      return append(header)
    },
    wide: (element) =>
      [...element.querySelectorAll('lintje-button')].every(seen) &&
      !shown(element, '.lintje-page-header__overflow'),
    phone: (element) => {
      const buttons = [...element.querySelectorAll('lintje-button')]
      return (
        shown(element, '.lintje-page-header__overflow') &&
        !seen(buttons[0]) &&
        seen(buttons[buttons.length - 1])
      )
    },
  },
  ...(['content', 'header'] as const).map((slot): Row => ({
    tag: 'lintje-page-header',
    marker: `in the new style a narrow band${slot === 'header' ? ' in the shell’s header' : ''} keeps its one corner top right, half a ribbon at most`,
    mount: async () => {
      const page = document.createElement('div')
      page.dataset.styleVersion = 'new'
      const shell = create('lintje-shell', {
        data: { name: 'Vergunningen', navigation: NAVIGATION },
      })
      shell.setAttribute('nav-tone', 'light')
      const header = create('lintje-page-header', { data: { title: 'Aanvragen' } })
      if (slot === 'header') header.slot = 'header'
      header.setAttribute('narrow', '')
      shell.append(header)
      page.append(shell)
      await append(page)
      await shell.updateComplete
      await header.updateComplete
      return header
    },
    wide: (element) => cornerOf(element) > halfRibbon(element),
    phone: (element) => {
      const corner = cornerOf(element)
      return corner > 0 && corner <= halfRibbon(element)
    },
  })),
  {
    tag: 'lintje-hero',
    marker: 'the photo stands above the text’s block instead of behind it',
    mount: () => {
      const hero = create('lintje-hero', {
        heading: 'Wat wil je vertalen?',
        description: 'Typ of spreek een tekst in, of upload een document.',
      })
      hero.append(create('img', { slot: 'backdrop', alt: 'Het scherm Tekst vertalen' }))
      return append(hero)
    },
    wide: (element) => {
      const photo = box(find(element, '.lintje-hero__backdrop'))
      const block = box(find(element, '.lintje-hero__body'))
      return (
        photo.height > block.height &&
        block.top >= photo.top - 1 &&
        block.bottom <= photo.bottom + 1 &&
        block.left >= photo.left - 1 &&
        block.right <= photo.right + 1
      )
    },
    phone: (element) => {
      const photo = find(element, '.lintje-hero__backdrop')
      const block = find(element, '.lintje-hero__body')
      return seen(photo) && below(photo, block) && box(block).width >= box(photo).width - 1
    },
  },
  {
    tag: 'lintje-breadcrumbs',
    marker: 'one link back to the level above replaces the trail',
    mount: () =>
      append(
        create('lintje-breadcrumbs', {
          items: [
            { label: 'Home', href: '#home' },
            { label: 'Aanvragen', href: '#aanvragen' },
            { label: 'Aanvraag 12' },
          ],
        }),
      ),
    wide: (element) =>
      all(element.shadowRoot!, '.lintje-breadcrumbs__item').filter(seen).length === 3 &&
      !shown(element, '.lintje-breadcrumbs__back'),
    phone: (element) =>
      find(element, '.lintje-breadcrumbs__back')?.textContent?.trim() === 'Aanvragen' &&
      shown(element, '.lintje-breadcrumbs__back') &&
      !shown(element, '.lintje-breadcrumbs__item'),
  },
  {
    tag: 'lintje-menu-button',
    marker: 'an open submenu takes the menu\'s place, under "Terug"',
    mount: async () => {
      const element = await append(
        create('lintje-menu-button', {
          label: 'Acties',
          items: [
            {
              value: 'export',
              label: 'Exporteren',
              items: [{ value: 'csv', label: 'CSV' }],
            },
          ],
        }),
      )
      const menu = element as HTMLElement & { open: boolean; updateComplete: Promise<unknown> }
      menu.open = true
      await menu.updateComplete
      const row = '.lintje-menu__row[aria-haspopup="menu"]'
      await expect.poll(() => shown(element, row)).toBe(true)
      find(element, row)!.click()
      await menu.updateComplete
      return element
    },
    wide: (element) =>
      shown(element, '.lintje-menu--sub .lintje-menu__row') &&
      !shown(element, '.lintje-menu__back'),
    phone: (element) =>
      shown(element, '.lintje-menu__back') && !find(element, '.lintje-menu-button__sub'),
  },
  {
    tag: 'lintje-sub-nav',
    marker: 'a button with the current page folds the list away',
    mount: () =>
      append(
        create('lintje-sub-nav', {
          label: 'Onderdelen',
          groups: [
            {
              items: [
                { label: 'Gegevens', href: '#gegevens', active: true },
                { label: 'Documenten', href: '#documenten' },
              ],
            },
          ],
        }),
      ),
    wide: (element) =>
      shown(element, 'a[href="#documenten"]') && !shown(element, '.lintje-sub-nav__toggle'),
    phone: (element) =>
      find(element, '.lintje-sub-nav__toggle-current')?.textContent === 'Gegevens' &&
      shown(element, '.lintje-sub-nav__toggle') &&
      !shown(element, 'a[href="#documenten"]'),
  },
  {
    tag: 'lintje-notifications',
    marker: 'the open list is a sheet with its own close button',
    mount: () =>
      append(
        create('lintje-notifications', {
          open: true,
          items: [{ id: 'a', title: 'Export klaar', when: '2 minuten geleden', unread: true }],
        }),
      ),
    // Back at 1440 px the sheet has closed: the popover is there, its panel only while open.
    wide: (element) =>
      find(element, 'lintje-popover') !== null &&
      (!(element as LintjeNotifications).open || shown(element, '.lintje-notifications__panel')) &&
      !shown(element, '[aria-label="Meldingen sluiten"]'),
    phone: (element) =>
      shown(element, '[role="dialog"][aria-modal="true"] .lintje-notifications__panel') &&
      shown(element, '[aria-label="Meldingen sluiten"]'),
  },
  {
    tag: 'lintje-app-search',
    marker: 'a close button beside the title replaces the key hints',
    mount: () => append(create('lintje-app-search', { open: true })),
    wide: (element) =>
      shown(element, '.lintje-app-search__keys') &&
      !shown(element, '[aria-label="Zoeken sluiten"]'),
    phone: (element) =>
      shown(element, '[aria-label="Zoeken sluiten"]') &&
      !shown(element, '.lintje-app-search__keys'),
  },
  {
    tag: 'lintje-card',
    marker: 'a card across stands upright: the picture above the text',
    mount: () =>
      append(
        create('lintje-card', {
          layout: 'horizontal',
          data: {
            id: 'k',
            title: 'Vergunningen',
            description: 'Aanvragen en besluiten per maand.',
            media: { src: PICTURE, alt: '' },
          },
        }),
      ),
    wide: (element) => {
      const media = find(element, '.lintje-card__media')
      const main = find(element, '.lintje-card__main')
      return seen(media) && level(media, main) && box(media).right <= box(main).left + 1
    },
    phone: (element) =>
      below(find(element, '.lintje-card__media'), find(element, '.lintje-card__main')),
  },
  {
    tag: 'lintje-audio-player',
    marker: 'a mute button replaces the volume slider',
    mount: () => append(create('lintje-audio-player', { name: 'Teamoverleg' })),
    wide: (element) => shown(element, '[role="slider"][aria-label="Volume"]'),
    phone: (element) =>
      shown(element, '.lintje-audio-player__start [aria-pressed]') &&
      !shown(element, '[role="slider"][aria-label="Volume"]'),
  },
  {
    tag: 'lintje-dialog',
    marker: 'the buttons stand under each other, the answer on top',
    mount: async () => {
      const element = create('lintje-dialog', {
        open: true,
        alert: true,
        heading: 'Aanvraag verwijderen?',
      })
      element.innerHTML = `De aanvraag en haar bijlagen worden verwijderd.
        <lintje-button slot="actions" variant="secondary" autofocus>Annuleren</lintje-button>
        <lintje-button slot="actions" variant="danger">Verwijderen</lintje-button>`
      return append(element)
    },
    // Wide, the row stands at the right with the answer last; the new style turns it round.
    wide: (element) => {
      const answer = find(element, '[variant="danger"]')
      const cancel = find(element, '[variant="secondary"]')
      return seen(answer) && level(answer, cancel) && box(cancel).right <= box(answer).left
    },
    phone: (element) =>
      below(find(element, '[variant="danger"]'), find(element, '[variant="secondary"]')),
  },
  {
    tag: 'lintje-conflict-alert',
    marker: 'the three actions stand under each other',
    mount: () => append(create('lintje-conflict-alert', { who: 'Sanne', when: '10:42' })),
    wide: (element) => {
      const [first, second] = all(
        element.shadowRoot!,
        '.lintje-conflict-alert__actions lintje-button',
      )
      return seen(first) && level(first!, second!)
    },
    phone: (element) => {
      const [first, second, third] = all(
        element.shadowRoot!,
        '.lintje-conflict-alert__actions lintje-button',
      )
      return below(first!, second!) && below(second!, third!)
    },
  },
  {
    tag: 'lintje-form-actions',
    marker: 'the buttons stand under each other, the primary one on top',
    mount: async () => {
      const element = create('lintje-form-actions')
      element.innerHTML =
        '<lintje-button variant="secondary">Annuleren</lintje-button>' +
        '<lintje-button variant="primary">Opslaan</lintje-button>'
      return append(element)
    },
    wide: (element) => {
      const [cancel, save] = element.querySelectorAll('lintje-button')
      return seen(save) && level(cancel!, save!) && box(cancel!).right <= box(save!).left
    },
    phone: (element) => {
      const [cancel, save] = element.querySelectorAll('lintje-button')
      return below(save!, cancel!)
    },
  },
  {
    tag: 'lintje-attachment',
    marker: 'a refused file keeps its reason and its cross inside the chip at 320 px',
    mount: async () => {
      // At 390 px as wide as the question box leaves its files on a screen of 320 px.
      const room = document.createElement('div')
      room.style.width = 'clamp(262px, 100vw - 128px, 600px)'
      document.body.append(room)
      const element = create('lintje-attachment', {
        data: { id: 's', name: 'scan.heic', state: 'error', message: 'Dit bestandstype kan niet' },
        removable: true,
        refused: true,
      })
      room.append(element)
      await element.updateComplete
      return element
    },
    // Wide, the reason stands beside the name on the chip's one line.
    wide: (element) => {
      const name = find(element, '.lintje-attachment__name')
      const reason = find(element, '.lintje-attachment__detail')
      return seen(reason) && beside(name, reason) && level(name, reason)
    },
    phone: (element) => {
      const chip = find(element, '.lintje-attachment')!
      const reason = find(element, '.lintje-attachment__detail')
      const cross = find(element, '.lintje-attachment__remove')
      const inside = (part: Element | null, outer: Element | null): boolean =>
        box(part).left >= box(outer).left - 1 && box(part).right <= box(outer).right + 1
      return (
        seen(reason) &&
        inside(reason, chip) &&
        inside(cross, chip) &&
        inside(chip, element.parentElement) &&
        !level(find(element, '.lintje-attachment__name'), reason)
      )
    },
  },
  {
    tag: 'lintje-file-upload',
    marker: 'the button alone, without "of sleep ze hierheen"',
    mount: () => append(create('lintje-file-upload', { label: 'Bijlagen' })),
    wide: (element) =>
      shown(element, '.lintje-file-upload__button') && shown(element, '.lintje-file-upload__text'),
    phone: (element) =>
      shown(element, '.lintje-file-upload__button') && !shown(element, '.lintje-file-upload__text'),
  },
  {
    tag: 'lintje-form',
    marker: 'a field takes the form’s full width',
    mount: async () => {
      const element = create('lintje-form')
      element.innerHTML = '<lintje-select name="regio" label="Regio"></lintje-select>'
      element.querySelector('lintje-select')!.options = [
        { value: 'Noord', label: 'Noord' },
        { value: 'Zuid', label: 'Zuid' },
      ]
      return append(element)
    },
    wide: (element) => box(element.querySelector('lintje-select')).width < box(element).width / 2,
    phone: (element) =>
      Math.abs(box(element.querySelector('lintje-select')).width - box(element).width) < 1,
  },
  {
    tag: 'lintje-slot-picker',
    marker: 'one day at a time, chosen in a row of days',
    mount: () =>
      append(
        create('lintje-slot-picker', {
          label: 'Kies een tijd',
          days: [
            { date: '2026-10-12', slots: [{ value: 'ma-9', label: '09:00' }] },
            { date: '2026-10-13', slots: [{ value: 'di-9', label: '09:00' }] },
          ],
        }),
      ),
    wide: (element) => {
      const [monday, tuesday] = all(element.shadowRoot!, '.lintje-slot-picker__day')
      return (
        level(monday!, tuesday!) &&
        beside(monday!, tuesday!) &&
        !element.shadowRoot!.querySelector('lintje-segmented')
      )
    },
    phone: (element) =>
      all(element.shadowRoot!, '.lintje-slot-picker__day').length === 1 &&
      Boolean(element.shadowRoot!.querySelector('lintje-segmented')),
  },
  {
    tag: 'lintje-translator',
    marker: 'the translation stands under the source',
    mount: () => append(create('lintje-translator', { value: 'Goedemorgen' })),
    wide: (element) => {
      const [source, target] = all(element.shadowRoot!, '.lintje-translator__half')
      return level(source!, target!) && box(source!).right <= box(target!).left + 1
    },
    phone: (element) => {
      const [source, target] = all(element.shadowRoot!, '.lintje-translator__half')
      return below(source!, target!)
    },
  },
  {
    tag: 'lintje-chat-composer',
    marker: 'the send button is its icon alone in place of "Versturen" in words',
    mount: () => append(create('lintje-chat-composer', { text: 'Hoeveel aanvragen?' })),
    wide: (element) =>
      shown(element, '.lintje-chat-composer__send:not([icon-only])') &&
      !shown(element, '.lintje-chat-composer__send[icon-only]'),
    phone: (element) =>
      shown(element, '.lintje-chat-composer__send[icon-only]') &&
      !shown(element, '.lintje-chat-composer__send:not([icon-only])'),
  },
  {
    tag: 'lintje-chat-questions',
    marker: 'the buttons stand in a column, Volgende on top over the full width',
    mount: async () => {
      const element = await append(create('lintje-chat-questions', { data: ASKED!.questions }))
      element.step = 1
      await element.updateComplete
      return element
    },
    wide: (element) =>
      level(
        find(element, '.lintje-chat-questions__back'),
        find(element, '.lintje-chat-questions__next'),
      ) &&
      beside(
        find(element, '.lintje-chat-questions__back'),
        find(element, '.lintje-chat-questions__next'),
      ),
    phone: (element) =>
      below(
        find(element, '.lintje-chat-questions__next'),
        find(element, '.lintje-chat-questions__back'),
      ) &&
      below(
        find(element, '.lintje-chat-questions__next'),
        find(element, '.lintje-chat-questions__skip'),
      ) &&
      Math.abs(
        box(all(find(element, '.lintje-chat-questions__next')!.shadowRoot!, 'button')[0]!).width -
          box(find(element, '.lintje-chat-questions__actions')).width,
      ) < 20,
  },
  {
    tag: 'lintje-chat-questions',
    marker: 'the short form’s choices stand under each other',
    mount: () =>
      append(
        create('lintje-chat-questions', {
          data: { questions: [{ ...ASKED!.questions!.questions[0] }] },
        }),
      ),
    wide: (element) => {
      const [first, second] = all(element.shadowRoot!, '.lintje-chat-questions__chip')
      return beside(first!, second!)
    },
    phone: (element) => {
      const [first, second] = all(element.shadowRoot!, '.lintje-chat-questions__chip')
      return below(first!, second!)
    },
  },
  {
    tag: 'lintje-chat',
    marker: 'the question box folds to one line while the assistant asks',
    mount: () =>
      append(
        create('lintje-chat', {
          data: {
            turns: [
              { id: 't1', message: { text: 'Hoeveel aanvragen per provincie?' }, answer: ASKED },
            ],
          },
        }),
      ),
    wide: (element) =>
      shown(element, '.lintje-chat-composer__input') &&
      !shown(element, '.lintje-chat-composer__expand'),
    phone: (element) =>
      shown(element, '.lintje-chat-composer__expand') &&
      !shown(element, '.lintje-chat-composer__input'),
  },
  {
    tag: 'lintje-chat-steps',
    marker: 'the button takes the full width, and a long detail runs on instead of cutting',
    mount: () =>
      append(
        create('lintje-chat-steps', {
          open: true,
          items: [
            { label: 'Vraag gelezen' },
            {
              label: '3 bronnen doorzocht',
              detail:
                'Bezwaren, Besluiten, Termijnen, Klachten, Wachttijden en de behandeltermijnen per maand',
            },
          ],
        }),
      ),
    wide: (element) => {
      const text = all(element.shadowRoot!, '.lintje-chat-steps__text')[1] as HTMLElement
      return (
        box(find(element, '.lintje-chat-steps__toggle')).width < box(element).width / 2 &&
        getComputedStyle(text).whiteSpace === 'nowrap'
      )
    },
    phone: (element) => {
      const text = all(element.shadowRoot!, '.lintje-chat-steps__text')[1] as HTMLElement
      return (
        Math.abs(box(find(element, '.lintje-chat-steps__toggle')).width - box(element).width) < 2 &&
        getComputedStyle(text).whiteSpace !== 'nowrap' &&
        text.scrollWidth <= text.clientWidth
      )
    },
  },
  {
    tag: 'lintje-shell',
    marker: '"Delen" opens as a sheet along the bottom of the screen',
    mount: async () => {
      const element = await append(
        create('lintje-shell', {
          data: { name: 'Vergunningen', share: true, navigation: NAVIGATION },
        }),
      )
      find(element, '.lintje-share__button')!.click()
      return element
    },
    wide: (element) => {
      const popover = find(element, '.lintje-share__popover')
      return (
        seen(popover) &&
        below(find(element, '.lintje-share__button'), popover) &&
        box(popover).width < window.innerWidth / 2
      )
    },
    phone: (element) => {
      const sheet = box(find(element, '.lintje-share__popover'))
      return (
        Math.abs(sheet.bottom - window.innerHeight) < 1 &&
        sheet.left < 1 &&
        Math.abs(sheet.width - window.innerWidth) < 1
      )
    },
  },
  {
    tag: 'lintje-filter-bar',
    marker: 'in the shell the sentence, which opens the sheet, takes the fields’ place',
    mount: async () => {
      const element = create('lintje-shell', {
        data: { name: 'Vergunningen', navigation: NAVIGATION },
      })
      element.append(create('lintje-filter-bar', { data: FILTERS }))
      return append(element)
    },
    wide: (element) => shown(element, 'lintje-field') && !seen(filtersButton(element)),
    phone: (element) =>
      shown(element, 'button.lintje-filter-bar__mobile-summary') &&
      !seen(filtersButton(element)) &&
      !shown(element, 'lintje-field'),
  },
  {
    tag: 'lintje-grid',
    marker: 'the tiles stand under each other',
    mount: async () => {
      const element = create('lintje-grid')
      element.innerHTML = '<p span="6">Aanvragen</p><p span="6">Besluiten</p>'
      return append(element)
    },
    wide: (element) => level(element.children[0]!, element.children[1]!),
    phone: (element) => below(element.children[0]!, element.children[1]!),
  },
  {
    tag: 'lintje-grid',
    marker:
      'in the new style two items with span-mobile 2 share the row, a third stands under them',
    mount: async () => {
      // The style comes from the nearest ancestor, so the wrapper keeps it to this row.
      const page = document.createElement('div')
      page.dataset.styleVersion = 'new'
      const element = create('lintje-grid')
      element.innerHTML = `<lintje-grid-item span="4" span-mobile="2">Aanvragen</lintje-grid-item>
        <lintje-grid-item span="4" span-mobile="2">Besluiten</lintje-grid-item>
        <div span="4">Bezwaren</div>`
      page.append(element)
      await append(page)
      await Promise.all(
        [...element.children].map(
          (child) => (child as { updateComplete?: Promise<unknown> }).updateComplete,
        ),
      )
      return element
    },
    wide: (element) => {
      const [first, second, third] = [...element.children]
      return level(first!, second!) && level(second!, third!)
    },
    phone: (element) => {
      const [first, second, third] = [...element.children]
      return beside(first!, second!) && below(first!, third!)
    },
  },
  ...(['new', 'classic'] as const).map((style): Row => ({
    tag: 'lintje-grid',
    marker:
      style === 'new'
        ? 'in the new style an item without span takes the four columns, span-mobile 2 half'
        : 'in the earlier style every item takes the one column, span-mobile changes nothing',
    mount: async () => {
      const page = document.createElement('div')
      page.dataset.styleVersion = style
      const element = create('lintje-grid')
      element.innerHTML = `<lintje-tile heading="Aanvragen"></lintje-tile>
          <div>Besluiten</div>
          <lintje-grid-item>Bezwaren</lintje-grid-item>
          <lintje-grid-item span="4">Beroepen</lintje-grid-item>
          <div span="2" span-mobile="2">Klachten</div>
          <lintje-grid-item span-mobile="2">Meldingen</lintje-grid-item>`
      page.append(element)
      await append(page)
      await Promise.all(
        [...element.children].map(
          (child) => (child as { updateComplete?: Promise<unknown> }).updateComplete,
        ),
      )
      return element
    },
    wide: (element) => [...element.children].every((child) => level(element.children[0]!, child)),
    phone: (element) => {
      const items = [...element.children]
      const whole = (item: Element): boolean => Math.abs(box(item).width - box(element).width) < 2
      if (style === 'classic') return items.every(whole)
      const [first, second] = items.slice(-2)
      return items.slice(0, -2).every(whole) && beside(first!, second!)
    },
  })),
  {
    tag: 'lintje-grid',
    marker: 'a phone moves an item with order-mobile to the end and leaves out hide-mobile',
    mount: async () => {
      const element = create('lintje-grid')
      element.innerHTML = `<lintje-grid-item span="4" order-mobile="1">Kaart</lintje-grid-item>
        <lintje-grid-item span="4">Kerncijfers</lintje-grid-item>
        <lintje-grid-item span="4" hide-mobile>Toelichting</lintje-grid-item>
        <lintje-grid-item span="4" hide-desktop>Alleen op een telefoon</lintje-grid-item>`
      await append(element)
      await Promise.all(
        [...element.children].map(
          (child) => (child as { updateComplete?: Promise<unknown> }).updateComplete,
        ),
      )
      return element
    },
    wide: (element) => {
      const [map, figures, note, phoneOnly] = [...element.children]
      return level(map!, figures!) && seen(note) && !seen(phoneOnly)
    },
    phone: (element) => {
      const [map, figures, note, phoneOnly] = [...element.children]
      return below(figures!, map!) && !seen(note) && seen(phoneOnly)
    },
  },
  {
    tag: 'lintje-tile',
    marker: 'with collapsed-mobile a phone shows the head and a button, the content one tap away',
    mount: async () => {
      const element = create('lintje-tile', {
        heading: 'Aanvragen per regio',
        collapsedMobile: true,
      })
      element.innerHTML = '<p>De kaart met de aanvragen per regio.</p>'
      return append(element)
    },
    wide: (element) =>
      seen(element.querySelector('p')) && !shown(element, '.lintje-tile__fold-toggle'),
    phone: (element) => {
      const toggle = find(element, '.lintje-tile__fold-toggle')
      return (
        seen(toggle) &&
        toggle!.getAttribute('aria-expanded') === 'false' &&
        !seen(element.querySelector('p'))
      )
    },
  },
  {
    tag: 'lintje-tile',
    marker: 'the key figure stands above the content, not beside it',
    mount: async () => {
      const element = create('lintje-tile', { heading: 'Aanvragen' })
      element.innerHTML = '<p slot="aside">1.284</p><p>Per maand, dit jaar.</p>'
      return append(element)
    },
    wide: (element) => level(element.children[0]!, element.children[1]!),
    phone: (element) => below(element.children[0]!, element.children[1]!),
  },
  {
    tag: 'lintje-card-list',
    marker: 'the cards stand in one column',
    mount: () =>
      append(
        create('lintje-card-list', {
          label: 'Producten',
          items: ['Vergunningen', 'Subsidies', 'Toeslagen'].map((title) => ({ id: title, title })),
        }),
      ),
    wide: (element) => {
      const [first, second] = all(element.shadowRoot!, 'lintje-card')
      return seen(first) && level(first!, second!)
    },
    phone: (element) => {
      const [first, second] = all(element.shadowRoot!, 'lintje-card')
      return below(first!, second!)
    },
  },
  {
    tag: 'lintje-photo-wall',
    marker: 'the photos stand under each other',
    mount: () =>
      append(
        create('lintje-photo-wall', {
          items: ['Het loket', 'Het archief'].map((caption) => ({
            src: PHOTO,
            alt: caption,
            caption,
          })),
        }),
      ),
    wide: (element) => {
      const [first, second] = all(element.shadowRoot!, '.lintje-photo-wall__item')
      return seen(first) && beside(first!, second!)
    },
    phone: (element) => {
      const [first, second] = all(element.shadowRoot!, '.lintje-photo-wall__item')
      return below(first!, second!)
    },
  },
  {
    tag: 'lintje-link-list',
    marker: 'the links of a band stand under each other',
    mount: () =>
      append(
        create('lintje-link-list', {
          tone: 'primary',
          items: [
            { label: 'Nieuws', href: '#nieuws' },
            { label: 'Agenda', href: '#agenda' },
            { label: 'Contact', href: '#contact' },
          ],
        }),
      ),
    wide: (element) => {
      const [first, second, third] = all(element.shadowRoot!, '.lintje-link-list__link')
      return seen(first) && level(first!, second!) && level(second!, third!)
    },
    phone: (element) => {
      const [first, second] = all(element.shadowRoot!, '.lintje-link-list__link')
      return below(first!, second!)
    },
  },
  {
    tag: 'lintje-footer',
    marker: 'the link columns stand under each other',
    mount: () =>
      append(
        create('lintje-footer', {
          data: {
            columns: [
              { heading: 'Over ons', links: [{ label: 'Organisatie', href: '#organisatie' }] },
              { heading: 'Contact', links: [{ label: 'Bel ons', href: '#bellen' }] },
            ],
          },
        }),
      ),
    wide: (element) => {
      const [first, second] = all(element.shadowRoot!, '.lintje-footer__column')
      return seen(first) && level(first!, second!)
    },
    phone: (element) => {
      const [first, second] = all(element.shadowRoot!, '.lintje-footer__column')
      return below(first!, second!)
    },
  },
  {
    tag: 'lintje-description-list',
    marker: 'the label stands above its value',
    mount: () =>
      append(
        create('lintje-description-list', {
          items: [{ label: 'Aanvrager', value: 'J. de Vries' }],
        }),
      ),
    wide: (element) =>
      level(
        find(element, '.lintje-description-list__label'),
        find(element, '.lintje-description-list__value'),
      ),
    phone: (element) =>
      below(
        find(element, '.lintje-description-list__label'),
        find(element, '.lintje-description-list__value'),
      ),
  },
  {
    tag: 'lintje-cells',
    marker: 'the cells stand two by two',
    mount: () =>
      append(
        create('lintje-cells', {
          columns: 4,
          items: [
            { label: 'Looptijd', value: '12:04' },
            { label: 'Geluid', value: 'Goed' },
            { label: 'Verbinding', value: 'Zwak' },
            { label: 'Transcript', value: 'Loopt mee' },
          ],
        }),
      ),
    wide: (element) => {
      const cells = all(element.shadowRoot!, '.lintje-cells__cell')
      return level(cells[0]!, cells[3]!)
    },
    phone: (element) => {
      const cells = all(element.shadowRoot!, '.lintje-cells__cell')
      return level(cells[0]!, cells[1]!) && below(cells[0]!, cells[2]!)
    },
  },
  {
    tag: 'lintje-explainer',
    marker: 'the term stands above its description',
    mount: () =>
      append(
        create('lintje-explainer', {
          data: {
            title: 'Hoe deze cijfers worden berekend',
            items: [{ term: 'Doorlooptijd', description: 'Dagen van ontvangst tot besluit.' }],
          },
        }),
      ),
    wide: (element) =>
      level(
        find(element, '.lintje-explainer__term'),
        find(element, '.lintje-explainer__description'),
      ),
    phone: (element) =>
      below(
        find(element, '.lintje-explainer__term'),
        find(element, '.lintje-explainer__description'),
      ),
  },
  {
    tag: 'lintje-pagination',
    marker: '"Pagina 3 van 10" in place of the page numbers',
    mount: () => append(create('lintje-pagination', { page: 3, pageCount: 10 })),
    wide: (element) =>
      shown(element, '[aria-current="page"]') && !shown(element, '.lintje-pagination__where'),
    phone: (element) =>
      find(element, '.lintje-pagination__where')?.textContent === 'Pagina 3 van 10' &&
      shown(element, '.lintje-pagination__where') &&
      !shown(element, '[aria-current="page"]'),
  },
  {
    tag: 'lintje-date-stepper',
    marker: '"Do 3 dec" in place of the full date, which stays the button’s name',
    mount: () =>
      append(create('lintje-date-stepper', { value: '2026-12-03', today: '2026-12-07' })),
    wide: (element) =>
      find(element, '.lintje-date-stepper__text')?.textContent === 'Donderdag 3 december' &&
      !find(element, '.lintje-date-stepper__text')?.hasAttribute('aria-hidden') &&
      !find(element, '.lintje-date-stepper__date .visually-hidden'),
    phone: (element) =>
      find(element, '.lintje-date-stepper__text')?.textContent === 'Do 3 dec' &&
      find(element, '.lintje-date-stepper__text')?.getAttribute('aria-hidden') === 'true' &&
      find(element, '.lintje-date-stepper__date .visually-hidden')?.textContent ===
        'Donderdag 3 december',
  },
  {
    tag: 'lintje-drawer',
    marker: 'the panel covers the whole screen',
    mount: async () => {
      const element = create('lintje-drawer', { open: true, heading: 'Aanvraag' })
      element.innerHTML = '<p>Aanvraag 12, ontvangen op 3 maart.</p>'
      return append(element)
    },
    wide: (element) => {
      const panel = box(find(element, '.lintje-drawer'))
      return panel.width < window.innerWidth / 2 && Math.abs(panel.right - window.innerWidth) < 1
    },
    phone: (element) => {
      const panel = box(find(element, '.lintje-drawer'))
      return panel.left < 1 && Math.abs(panel.width - window.innerWidth) < 1
    },
  },
  {
    tag: 'lintje-drawer',
    marker: 'the buttons stand under each other, the answer on top',
    mount: async () => {
      const element = create('lintje-drawer', { open: true, heading: 'Aanvraag' })
      element.innerHTML = `<lintje-button slot="footer" variant="tertiary">Annuleren</lintje-button>
        <lintje-button slot="footer" variant="primary">Opslaan</lintje-button>`
      return append(element)
    },
    wide: (element) => {
      const save = find(element, '[variant="primary"]')
      const cancel = find(element, '[variant="tertiary"]')
      return seen(save) && level(save, cancel) && box(cancel).right <= box(save).left + 1
    },
    // As wide as the footer's content box, as in a dialog.
    phone: (element) => {
      const save = find(element, '[variant="primary"]')
      const cancel = find(element, '[variant="tertiary"]')
      const footer = find(element, '.lintje-drawer__footer')
      if (!footer || !below(save, cancel)) return false
      const style = getComputedStyle(footer)
      const room =
        box(footer).width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
      return [save, cancel].every((button) => Math.abs(box(button).width - room) < 1)
    },
  },
  {
    tag: 'lintje-modal',
    marker: 'the dialog fills the screen',
    mount: async () => {
      const element = create('lintje-modal', { open: true, heading: 'Aanvragen per maand' })
      element.innerHTML = '<p>De grafiek, vergroot.</p>'
      return append(element)
    },
    wide: (element) => box(find(element, '.lintje-modal')).height < window.innerHeight - 1,
    phone: (element) => {
      const dialog = box(find(element, '.lintje-modal'))
      return (
        Math.abs(dialog.height - window.innerHeight) < 1 &&
        Math.abs(dialog.width - window.innerWidth) < 1
      )
    },
  },
  {
    tag: 'lintje-modal',
    marker: 'the actions stand under each other, the answer on top and a download at the bottom',
    mount: async () => {
      const element = create('lintje-modal', { open: true, heading: 'Vergroot', csv: true })
      element.innerHTML = `<p>De grafiek, vergroot.</p>
        <lintje-button slot="actions" variant="secondary">Sluiten</lintje-button>
        <lintje-button slot="actions" variant="primary">Toevoegen</lintje-button>`
      return append(element)
    },
    wide: (element) => {
      const answer = find(element, '[variant="primary"]')
      const shut = find(element, '[variant="secondary"]')
      return seen(answer) && level(answer, shut) && box(shut).right <= box(answer).left + 1
    },
    // As wide as the footer's content box, as in a dialog.
    phone: (element) => {
      const answer = find(element, '[variant="primary"]')
      const shut = find(element, '[variant="secondary"]')
      const csv = find(element, '[variant="tertiary"]')
      const footer = find(element, '.lintje-modal__footer')
      if (!footer || !below(answer, shut) || !below(shut, csv)) return false
      const style = getComputedStyle(footer)
      const room =
        box(footer).width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
      return [answer, shut, csv].every((button) => Math.abs(box(button).width - room) < 1)
    },
  },
  {
    tag: 'lintje-toast',
    marker: 'the toast spans the screen’s width',
    mount: async () => {
      const element = create('lintje-toast', { kind: 'error' })
      element.textContent = 'Opslaan is mislukt.'
      return append(element)
    },
    wide: (element) => box(find(element, '.lintje-toast')).width < window.innerWidth / 2,
    phone: (element) => box(find(element, '.lintje-toast')).width > window.innerWidth * 0.9,
  },
  {
    tag: 'lintje-toast',
    marker: 'the action stands under the message, also without a heading',
    // The toast fills its content a frame after connecting: wide waits for the action.
    mount: async () => {
      const element = create('lintje-toast', { kind: 'error', action: 'Ongedaan maken' })
      element.textContent = 'Downloaden is niet gelukt.'
      return append(element)
    },
    wide: (element) =>
      Boolean(find(element, '.lintje-toast__action')) &&
      !find(element, '.lintje-toast__body .lintje-toast__action'),
    phone: (element) => Boolean(find(element, '.lintje-toast__body .lintje-toast__action')),
  },
  {
    tag: 'lintje-empty-state',
    marker: 'the action takes the full width',
    mount: async () => {
      const element = create('lintje-empty-state', {
        heading: 'Nog geen aanvragen',
        text: 'Een nieuwe aanvraag verschijnt hier.',
      })
      element.innerHTML = '<lintje-button variant="primary" block>Aanvraag starten</lintje-button>'
      return append(element)
    },
    // A `block` button is as wide as the action lets it be.
    wide: (element) => box(element.querySelector('lintje-button')).width < box(element).width / 2,
    phone: (element) =>
      box(element.querySelector('lintje-button')).width > box(element).width * 0.8,
  },
  {
    tag: 'lintje-document-viewer',
    marker: 'the name takes a line of its own above the controls',
    mount: () =>
      append(create('lintje-document-viewer', { name: 'Besluit.pdf', pages: [PICTURE, PICTURE] })),
    wide: (element) => {
      const name = find(element, '.lintje-document-viewer__name')
      return seen(name) && beside(name, name!.nextElementSibling)
    },
    phone: (element) => {
      const name = find(element, '.lintje-document-viewer__name')
      return below(name, name!.nextElementSibling)
    },
  },
  {
    tag: 'lintje-text-editor',
    marker: 'the toolbar keeps one line that scrolls instead of wrapping',
    mount: async () => {
      const element = create('lintje-text-editor', { label: 'Toelichting' })
      element.style.width = '200px'
      return append(element)
    },
    wide: (element) => {
      const tools = all(element.shadowRoot!, '.lintje-text-editor__tool')
      return !level(tools[0]!, tools.at(-1)!)
    },
    phone: (element) => {
      const tools = all(element.shadowRoot!, '.lintje-text-editor__tool')
      const bar = find(element, '.lintje-text-editor__toolbar')!
      return level(tools[0]!, tools.at(-1)!) && bar.scrollWidth > bar.clientWidth
    },
  },
  {
    tag: 'lintje-repeater',
    marker: 'the fields of a row stand under each other',
    mount: async () => {
      const element = create('lintje-repeater', { heading: 'Contactpersoon' })
      element.innerHTML =
        '<lintje-repeater-row><lintje-text-input name="naam" label="Naam"></lintje-text-input>' +
        '<lintje-text-input name="telefoon" label="Telefoon"></lintje-text-input></lintje-repeater-row>'
      return append(element)
    },
    wide: (element) => {
      const [name, phone] = element.querySelectorAll('lintje-text-input')
      return seen(name) && level(name!, phone!)
    },
    phone: (element) => {
      const [name, phone] = element.querySelectorAll('lintje-text-input')
      return below(name!, phone!)
    },
  },
  {
    tag: 'lintje-chat-message',
    marker: 'the time stands under the question',
    mount: () =>
      append(
        create('lintje-chat-message', { text: 'Hoeveel aanvragen kwamen binnen?', time: '08:20' }),
      ),
    // The time stands left of the bar: the order is reversed, so the question is read first.
    wide: (element) =>
      beside(
        find(element, '.lintje-chat-message__meta'),
        find(element, '.lintje-chat-message__text'),
      ),
    phone: (element) =>
      below(
        find(element, '.lintje-chat-message__text'),
        find(element, '.lintje-chat-message__meta'),
      ),
  },
  {
    tag: 'lintje-chat-strip',
    marker: 'the "Berekening" toggle takes a row of its own under the values',
    mount: () =>
      append(
        create('lintje-chat-strip', {
          items: [
            { key: 'periode', label: 'Periode', value: 'Deze maand' },
            { key: 'regio', label: 'Regio', value: 'Noord' },
          ],
          details: [{ term: 'Aanvragen', description: 'Ontvangen, niet ingetrokken.' }],
        }),
      ),
    wide: (element) =>
      beside(
        find(element, '.lintje-chat-strip__items'),
        find(element, '.lintje-chat-strip__toggle'),
      ),
    phone: (element) =>
      below(
        find(element, '.lintje-chat-strip__items'),
        find(element, '.lintje-chat-strip__toggle'),
      ),
  },
  {
    tag: 'lintje-chat-answer',
    marker: 'two half-width blocks stand under each other',
    mount: () =>
      append(
        create('lintje-chat-answer', {
          state: 'ready',
          blocks: [
            { kind: 'chart', data: { ...HEATMAP, span: 6 } },
            { kind: 'chart', data: { ...HEATMAP, title: 'Drukte vorige week', span: 6 } },
          ],
        }),
      ),
    wide: (element) => {
      const [first, second] = all(element.shadowRoot!, 'lintje-chart')
      return seen(first) && level(first!, second!)
    },
    phone: (element) => {
      const [first, second] = all(element.shadowRoot!, 'lintje-chart')
      return below(first!, second!)
    },
  },
  {
    tag: 'lintje-chat',
    marker: 'the question scrolls away with its answer instead of sticking',
    mount: async () => {
      const element = await append(create('lintje-chat', { data: CHAT }))
      document.body.append(spacer())
      return element
    },
    wide: (element) => {
      const question = scrolledPast(element)
      return box(question).top >= 0 && box(question).bottom > 0
    },
    phone: (element) => box(scrolledPast(element)).bottom <= 0,
  },
  subtitleRow('lintje-chart', HEATMAP),
  subtitleRow('lintje-map', MAP),
  {
    tag: 'lintje-map',
    marker: 'the legend goes to one column, a layer name over its key',
    mount: () => append(create('lintje-map', { data: STACKED_MAP })),
    wide: (element) =>
      find(element, '.lintje-map-legend')?.classList.contains('is-phone') === false,
    phone: (element) =>
      find(element, '.lintje-map-legend')?.classList.contains('is-phone') === true,
  },
  {
    tag: 'lintje-map',
    marker: 'the selection panel leaves the map and stands under it',
    mount: () => append(create('lintje-map', { data: { ...MAP, selectedId: 'utrecht' } })),
    wide: (element) =>
      find(element, '.lintje-map-chart__selection')?.parentElement?.classList.contains(
        'lintje-map-chart__area',
      ) === true,
    phone: (element) =>
      find(element, '.lintje-map-chart__selection')?.parentElement?.classList.contains(
        'lintje-map-chart',
      ) === true,
  },
  subtitleRow('lintje-data-table', TABLE),
  {
    tag: 'lintje-user-menu',
    marker: 'the open menu is a sheet from below, not a popover at the avatar',
    mount: () =>
      append(
        create('lintje-user-menu', {
          user: { name: 'J. de Vries', initials: 'JV' },
          items: [{ value: 'a', label: 'Weergave' }],
          open: true,
        }),
      ),
    wide: (element) =>
      find(element, 'lintje-popover') !== null &&
      find(element, '.lintje-user-menu__sheet') === null,
    phone: (element) =>
      seen(find(element, '.lintje-user-menu__sheet')) && find(element, 'lintje-popover') === null,
  },
  {
    tag: 'lintje-graph',
    marker: 'the zoom buttons take the touch size over a lower drawing',
    mount: () => append(create('lintje-graph', { data: GRAPH })),
    wide: (element) => find(element, '.lintje-graph')?.classList.contains('is-phone') === false,
    phone: (element) => find(element, '.lintje-graph')?.classList.contains('is-phone') === true,
  },
]

/* The contract ------------------------------------------------------------ */

const nameOf = (row: Row): string => `${row.tag} :: ${row.marker}`

beforeAll(() => {
  document.documentElement.lang = 'nl'
  document.body.style.margin = '0'
})

// WebKit keeps the media queries of a sheet that no connected element adopts as they were, so
// every resize happens with the element in place.
afterEach(async () => {
  await viewport(1440, 900)
  document.body.replaceChildren()
  document.body.removeAttribute('style')
  document.body.style.margin = '0'
  document.documentElement.removeAttribute('style')
  window.scrollTo(0, 0)
})

describe('the view below 768 px', () => {
  for (const row of ROWS) {
    const name = nameOf(row)
    it(name, async () => {
      const known = KNOWN.find((entry) => entry.test(name))
      try {
        const element = await row.mount()
        await expect
          .poll(() => row.wide(element), { message: 'the wide view at 1440 px' })
          .toBe(true)
        expect(row.phone(element), 'no phone view at 1440 px').toBe(false)

        await viewport(390, 844)
        await expect
          .poll(() => row.phone(element), { message: 'the phone view at 390 px' })
          .toBe(true)
        await expect
          .poll(() => row.wide(element), { message: 'no wide view at 390 px' })
          .toBe(false)

        await viewport(1440, 900)
        await expect
          .poll(() => row.wide(element), { message: 'the wide view again at 1440 px' })
          .toBe(true)
        await expect
          .poll(() => row.phone(element), { message: 'no phone view again at 1440 px' })
          .toBe(false)
      } catch (error) {
        if (known) return
        throw error
      }
      if (known) expect.fail(`passes: take ${known} out of KNOWN`)
    })
  }

  it('has no KNOWN entry that matches no row', () => {
    const names = ROWS.map(nameOf)
    const stale = KNOWN.filter((entry) => !names.some((name) => entry.test(name))).map(String)
    expect(stale, `matches no row, so take out of KNOWN:\n${stale.join('\n')}`).toHaveLength(0)
  })
})

describe('a phone’s sheet at 768 px', () => {
  const bell = (element: HTMLElement): HTMLElement => find(element, '.lintje-notifications__bell')!
  const notifications = (): Promise<LintjeNotifications> =>
    append(
      create('lintje-notifications', {
        items: [{ id: 'a', title: 'Export klaar', when: '2 minuten geleden', unread: true }],
      }),
    )

  it('closes when the viewport widens, with the focus on the bell', async () => {
    await viewport(390, 844)
    const element = await notifications()
    bell(element).focus()
    bell(element).click()
    await expect.poll(() => shown(element, '.lintje-notifications__close')).toBe(true)
    await viewport(1024, 768)
    await expect.poll(() => element.open).toBe(false)
    await expect.poll(() => shown(element, '.lintje-notifications__panel')).toBe(false)
    expect(deepActiveElement()).toBe(bell(element))
  })

  it('closes the user menu’s sheet when the viewport widens, with the focus on the avatar', async () => {
    await viewport(390, 844)
    const element = await append(
      create('lintje-user-menu', {
        user: { name: 'J. de Vries', initials: 'JV' },
        items: [{ value: 'a', label: 'Weergave' }],
      }),
    )
    const trigger = find(element, '.lintje-user-menu__trigger')!
    trigger.click()
    await expect.poll(() => element.open).toBe(true)
    await viewport(1024, 768)
    await expect.poll(() => element.open).toBe(false)
    expect(deepActiveElement()).toBe(trigger)
  })

  it('keeps the user menu of the side menu a popover at 390 px', async () => {
    await viewport(390, 844)
    const element = await append(
      create('lintje-user-menu', {
        variant: 'side',
        user: { name: 'J. de Vries', initials: 'JV' },
        items: [{ value: 'a', label: 'Weergave' }],
        open: true,
      }),
    )
    await expect.poll(() => find(element, 'lintje-popover') !== null).toBe(true)
    expect(find(element, '.lintje-user-menu__sheet')).toBeNull()
  })

  it('asks to close the search sheet when the viewport widens', async () => {
    await viewport(390, 844)
    const element = await append(create('lintje-app-search', { open: true }))
    const reasons: string[] = []
    element.addEventListener('lintje-close', (event) => {
      reasons.push((event as CustomEvent).detail.reason)
      element.open = false
    })
    await expect.poll(() => find(element, '.lintje-app-search__input') !== null).toBe(true)
    await viewport(1024, 768)
    await expect.poll(() => reasons).toEqual(['viewport'])
    expect(element.open).toBe(false)
  })

  it('stays open as a sheet when the viewport narrows', async () => {
    await viewport(1024, 768)
    const element = await notifications()
    bell(element).click()
    await expect.poll(() => shown(element, '.lintje-notifications__panel')).toBe(true)
    await viewport(390, 844)
    await expect
      .poll(() => shown(element, '[role="dialog"] .lintje-notifications__panel'))
      .toBe(true)
    expect(element.open).toBe(true)
  })
})

/**
 * A control the narrow view takes away: the focus lands on a control that is seen, in the element,
 * also in a shell that redraws at the same breakpoint.
 */
describe('the focus across 768 px', () => {
  const landed = (element: HTMLElement): boolean => {
    const active = deepActiveElement()
    return active !== null && active !== document.body && seen(active) && standsIn(active, element)
  }

  const CASES = [
    {
      name: 'lintje-data-table :: a row’s detail button',
      make: () =>
        create('lintje-data-table', {
          data: { ...TABLE, detailFields: [{ key: 'region', label: 'Regio' }] },
        }),
      // A row below the first: the focus keeps its row, not the table's first stop.
      control: (element: HTMLElement) =>
        (all(element.shadowRoot ?? element, '.lintje-data-table__detail-toggle')[2] ??
          null) as HTMLElement | null,
      twin: true,
    },
    {
      name: 'lintje-split-pane :: the separator',
      make: () => {
        const element = create('lintje-split-pane', { startLabel: 'Lijst', endLabel: 'Details' })
        element.innerHTML = '<p slot="start">Aanvragen</p><p slot="end">Aanvraag 12</p>'
        return element
      },
      control: (element: HTMLElement) => find(element, '[role="separator"]'),
    },
    {
      name: 'lintje-filter-bar :: "Filters"',
      make: () => create('lintje-filter-bar', { data: FILTERS }),
      control: (element: HTMLElement) =>
        find(find(element, 'lintje-filter-zone')!, '.lintje-filter-toggle'),
    },
  ]

  describe.each([
    { where: 'alone', shell: false },
    { where: 'in a shell', shell: true },
  ])('$where', ({ shell }) => {
    it.each(CASES)('$name, and back', async ({ make, control, twin }) => {
      await viewport(1280, 900)
      const element: HTMLElement = make()
      if (shell) {
        const frame = create('lintje-shell', {
          data: { name: 'Vergunningen', navigation: NAVIGATION },
        })
        frame.append(element)
        await append(frame)
      } else await append(element)
      await expect.poll(() => seen(control(element))).toBe(true)
      control(element)!.focus()
      expect(deepActiveElement()).toBe(control(element))
      const name = control(element)!.getAttribute('aria-label')
      for (const width of [600, 1280]) {
        await viewport(width, 900)
        await expect
          .poll(() => landed(element), { message: `the focus on a seen control at ${width} px` })
          .toBe(true)
        // Held, not a frame's worth: the browser's own fix-up of a hidden focus comes later.
        await frames(2)
        expect(landed(element), `the focus on ${deepActiveElement()?.outerHTML}`).toBe(true)
        if (twin) expect(deepActiveElement()?.getAttribute('aria-label')).toBe(name)
      }
    })
  })
})

/* Reflow at 320 px (WCAG 1.4.10) ------------------------------------------ */

interface Specimen {
  label?: string
  html?: string
  setup?: (stage: HTMLElement) => void
}

interface GuideElement {
  tag?: string
  specimens: Specimen[]
  groups?: { items: { specimens: Specimen[] }[] }
}

/** 400 % zoom on 1280 × 1024, and a phone held sideways. */
const NARROW = [
  { name: '320 × 640', width: 320, height: 640 },
  { name: '320 × 256', width: 320, height: 256 },
]

/** The elements that lost something or widened the page at 320 px, by their style guide's specimens. */
const REFLOWING = [
  'lintje-attachment',
  'lintje-breadcrumbs',
  'lintje-chart',
  'lintje-chat-questions',
  'lintje-data-table',
  'lintje-dialog',
  'lintje-document-viewer',
  'lintje-filter-bar',
  'lintje-find',
  'lintje-hero',
  'lintje-modal',
  'lintje-page-header',
  'lintje-pagination',
  'lintje-photo-wall',
  'lintje-prose',
  'lintje-segmented',
  'lintje-shell',
  'lintje-tabs',
]

const guides = import.meta.glob<{ default: { elements: GuideElement[] } }>(
  '../../../examples/styleguide/specimens/*.js',
)
const GUIDE = (await Promise.all(Object.values(guides).map((load) => load())))
  .flatMap((module) => module.default.elements)
  .filter((item) => item.tag && REFLOWING.includes(item.tag))

type Updating = Element & { updateComplete?: Promise<unknown> }

/** Every element drawn, a few frames on: what an element starts lands a frame later. */
async function settled(): Promise<void> {
  for (let round = 0; round < 4; round++) {
    await Promise.all(
      all(document.body, '*').map((element) => (element as Updating).updateComplete),
    )
    await frames()
  }
}

/** An element's specimens, each in a stage of its own, as the style guide builds them. */
function drawSpecimens(item: GuideElement): void {
  const host = document.createElement('main')
  const specimens = [
    ...(item.groups?.items.flatMap((group) => group.specimens) ?? []),
    ...item.specimens,
  ]
  for (const specimen of specimens) {
    // A specimen's `log()` writes under the stage, in the figure around it.
    const figure = document.createElement('figure')
    figure.className = 'guide__specimen'
    // A phone's page keeps 16 px on either side: a tile of 288 px at 320.
    figure.style.margin = '0'
    figure.style.padding = '0 16px'
    figure.dataset.label = specimen.label ?? ''
    const stage = document.createElement('div')
    stage.className = 'guide__stage'
    stage.innerHTML = specimen.html ?? ''
    figure.append(stage)
    host.append(figure)
    specimen.setup?.(stage)
  }
  document.body.append(host)
}

/** The specimens with a part past the screen's right edge (inside a scroller too), by that part. */
const pastTheEdge = (): string[] =>
  [...document.querySelectorAll<HTMLElement>('figure')].flatMap((figure) => {
    const part = all(figure, '*').find((element) => box(element).right > window.innerWidth + 1)
    return part
      ? [`${figure.dataset.label} :: ${part.localName}.${part.getAttribute('class')}`]
      : []
  })

describe('the page at 320 px', () => {
  it('has every element of the table in the style guide', () => {
    const found = GUIDE.map((item) => item.tag)
    expect(REFLOWING.filter((tag) => !found.includes(tag))).toEqual([])
  })

  describe.each(NARROW)('at $name', ({ width, height }) => {
    it.each(GUIDE.map((item) => [item.tag!, item] as const))(
      'is no wider than the screen with %s',
      async (_, item) => {
        drawSpecimens(item)
        await settled()
        // WebKit keeps a sheet's media queries as they were while no connected element adopts it.
        await viewport(width, height)
        await settled()
        expect(
          document.documentElement.scrollWidth,
          `wider than the screen; past its edge: ${pastTheEdge().join(', ')}`,
        ).toBeLessThanOrEqual(window.innerWidth)
      },
    )
  })
})

/** Whether the element stands wholly on the screen. */
const onScreen = (element: Element | null): boolean =>
  box(element).top >= -1 &&
  box(element).bottom <= window.innerHeight + 1 &&
  box(element).left >= -1 &&
  box(element).right <= window.innerWidth + 1

describe('little height: 320 × 256', () => {
  it('scrolls a dialog, so its text stands and every button can be reached and pressed', async () => {
    const dialog = create('lintje-dialog', { heading: 'Wijzigingen niet opgeslagen' })
    dialog.innerHTML = `${'Je verlaat dit formulier zonder op te slaan. '.repeat(6)}
      Wil je het concept bewaren?
      <lintje-button slot="actions" variant="tertiary">Weggooien</lintje-button>
      <lintje-button slot="actions" variant="secondary">Hier blijven</lintje-button>
      <lintje-button slot="actions" variant="primary">Concept opslaan</lintje-button>`
    dialog.open = true
    await append(dialog)
    await viewport(320, 256)
    await settled()
    expect(box(find(dialog, '.lintje-dialog__body')).height).toBeGreaterThan(40)
    const pressed: string[] = []
    for (const button of dialog.querySelectorAll('lintje-button')) {
      button.addEventListener('click', () => pressed.push(button.textContent!.trim()))
      button.scrollIntoView({ block: 'nearest' })
      await expect.poll(() => onScreen(button), { message: button.textContent! }).toBe(true)
      await userEvent.click(button)
    }
    expect(pressed).toEqual(['Weggooien', 'Hier blijven', 'Concept opslaan'])
  })

  it('lets the questions and the question box of a chat scroll with the conversation', async () => {
    const chat = await append(
      create('lintje-chat', {
        data: { turns: [{ id: 't1', message: { text: 'Hoeveel aanvragen?' }, answer: ASKED }] },
      }),
    )
    const footer = (): HTMLElement => find(chat, '.lintje-chat__footer')!
    await expect.poll(() => getComputedStyle(footer()).position).toBe('sticky')
    await viewport(320, 256)
    await expect.poll(() => getComputedStyle(footer()).position).not.toBe('sticky')
    // Nothing sticks at the bottom, so nothing is kept free there.
    await expect
      .poll(() => parseFloat(document.documentElement.style.scrollPaddingBottom) || 0)
      .toBe(0)
    // The answer that asks stands above the questions, on the screen at the top of the page.
    window.scrollTo(0, 0)
    const answer = find(chat, 'lintje-chat-answer')
    expect(box(answer).top).toBeLessThan(window.innerHeight)
    expect(box(answer).bottom).toBeLessThanOrEqual(box(footer()).top + 1)
  })

  it('ends the open phone menu of the top layout at the bottom of the screen', async () => {
    const shell = await append(
      create('lintje-shell', {
        data: {
          name: 'Vergunningen',
          navigation: [...OFFICES, ...OFFICES].map((label, index) => ({
            label,
            href: `#loket-${index}`,
          })),
          user: { name: 'J. de Vries', initials: 'JV' },
        },
      }),
    )
    await viewport(320, 256)
    const menuButton = (): HTMLElement | null => find(shell, '.lintje-mobile-header__button--menu')
    await expect.poll(() => seen(menuButton())).toBe(true)
    window.scrollTo(0, 0)
    menuButton()!.click()
    const menu = (): HTMLElement | null => find(shell, '.lintje-mobile-menu')
    await expect.poll(() => seen(menu())).toBe(true)
    await settled()
    expect(Math.abs(box(menu()).bottom - window.innerHeight)).toBeLessThan(2)
    // What lies under the screen's edge is reached by scrolling the menu.
    const items = all(menu()!, 'a, button')
    const last = items.at(-1)!
    last.scrollIntoView({ block: 'nearest' })
    await expect.poll(() => onScreen(last)).toBe(true)
  })
})

describe('the narrow screen', () => {
  // A table cell never shrinks below its content's min-content width: a field's `<input>` must
  // not bring its own default width into it.
  it.each([
    'lintje-combobox',
    'lintje-date-input',
    'lintje-number-input',
    'lintje-tag-input',
    'lintje-text-input',
    'lintje-textarea',
  ] as const)('keeps %s inside a table cell of 150 px', async (tag) => {
    await viewport(320, 640)
    const table = document.createElement('table')
    Object.assign(table.style, { width: '150px', tableLayout: 'auto', borderSpacing: '0' })
    const cell = table.insertRow().insertCell()
    cell.style.padding = '0'
    cell.append(create(tag, { label: 'Aantal' }))
    await append(table)
    await settled()
    expect(box(table).width).toBeLessThanOrEqual(150)
  })

  it('gives a field in the phone table’s measure a line of its own, inside its tile at 320 × 256', async () => {
    await viewport(320, 256)
    const tile = document.createElement('div')
    tile.style.padding = '0 16px'
    const table = create('lintje-data-table', {
      data: {
        title: 'Bestelling',
        caption: 'Bestelling',
        rowKey: 'id',
        columns: [
          { key: 'name', header: 'Artikel' },
          { key: 'count', header: 'Aantal', slot: true },
        ],
        rows: [
          { id: 'pennen', name: 'Pennen', count: 12 },
          { id: 'nietjes', name: 'Nietjes', count: 2 },
        ],
      } satisfies DataTableData,
    })
    const field = create('lintje-number-input', {
      label: 'Aantal pennen',
      hideLabel: true,
      value: 12,
    })
    field.slot = 'count-pennen'
    table.append(field)
    tile.append(table)
    await append(tile)
    await settled()
    const scroller = find(table, '.lintje-data-table__scroller')!
    expect(scroller.scrollWidth).toBeLessThanOrEqual(scroller.clientWidth)
    expect(below(find(table, '.lintje-data-table__mobile-name'), field)).toBe(true)
    // The value keeps its room: more than the field's padding.
    expect(box(find(field, '.lintje-number-input__control')).width).toBeGreaterThan(64)
  })

  it('opens the own sheet of a standalone filter bar from its sentence on a phone', async () => {
    const bar = await append(
      create('lintje-filter-bar', { data: { ...FILTERS, standalone: true } }),
    )
    await viewport(390, 844)
    // Outside the shell there is no header: the sentence is the way to the sheet (#303).
    const button = (): HTMLElement | null => find(bar, 'button.lintje-filter-bar__mobile-summary')
    await expect.poll(() => seen(button())).toBe(true)
    expect(button()!.textContent).toContain('Je ziet')
    expect(button()!.getAttribute('aria-haspopup')).toBe('dialog')
    // By the keyboard: Safari gives a clicked button no focus to come back to.
    button()!.focus()
    await userEvent.keyboard('{Enter}')
    const sheet = find(bar, 'lintje-filter-sheet')!
    await expect.poll(() => seen(find(sheet, '.lintje-filter-sheet'))).toBe(true)
    // The same controls as in the zone, in the sheet.
    expect(sheet.querySelectorAll('lintje-field')).toHaveLength(FILTERS.filters.length)
    expect(seen(sheet.querySelector('lintje-field'))).toBe(true)
    const apply = all(sheet.shadowRoot!, 'lintje-button').find((control) =>
      control.textContent?.includes('Toepassen'),
    ) as HTMLElement
    await userEvent.click(apply)
    await expect.poll(() => seen(find(sheet, '.lintje-filter-sheet'))).toBe(false)
    await expect.poll(() => deepActiveElement()).toBe(button())
  })

  it('stands a segmented control as a column when its row does not fit a flex row of 288 px', async () => {
    await viewport(390, 844)
    const row = document.createElement('div')
    Object.assign(row.style, { display: 'flex', width: '288px' })
    const control = create('lintje-segmented', {
      label: 'Soort loket',
      value: 'alle',
      options: [
        { value: 'alle', label: 'Alle loketten' },
        { value: 'balie', label: 'Balie' },
        { value: 'service', label: 'Servicepunt' },
        { value: 'mobiel', label: 'Mobiel loket' },
      ],
    })
    row.append(control)
    await append(row)
    await expect
      .poll(() => find(control, '.lintje-segmented')?.classList.contains('is-column'))
      .toBe(true)
    expect(box(control).width).toBeLessThanOrEqual(288)
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth)
  })

  it('gives the term of a find a line of its own at 320 px, its count and buttons under it', async () => {
    // On a page with the phone's 16 px at either side.
    const sheet = document.createElement('div')
    sheet.style.paddingInline = '16px'
    const element = create('lintje-find', { value: 'aanvraag', total: 1248, current: 128 })
    sheet.append(element)
    await append(sheet)
    await viewport(320, 640)
    const control = (): HTMLElement | null => find(element, '.lintje-find__control')
    await expect.poll(() => box(control()).width).toBeGreaterThan(200)
    expect(below(control(), find(element, '.lintje-find__count'))).toBe(true)
    expect(below(control(), find(element, '.lintje-find__button--clear'))).toBe(true)
    expect(box(find(element, '.lintje-find')).right).toBeLessThanOrEqual(window.innerWidth)
  })

  it('wraps the reason of a refused attachment inside its chip at 320 px', async () => {
    const room = document.createElement('div')
    // What a refused chip leaves in the question box of a chat at 320 px, give or take a font.
    room.style.width = '160px'
    const chip = create('lintje-attachment', {
      removable: true,
      refused: true,
      data: {
        id: 't',
        name: 'scan.heic',
        size: 1_800_000,
        state: 'error',
        message: 'Dit bestandstype kan niet',
      },
    })
    room.append(chip)
    await append(room)
    await viewport(320, 640)
    await settled()
    const frame = box(find(chip, '.lintje-attachment'))
    const reason = box(find(chip, '.lintje-attachment__detail'))
    const cross = box(find(chip, '.lintje-attachment__remove'))
    expect(frame.right).toBeLessThanOrEqual(box(room).right + 1)
    expect(reason.right, 'the reason, before the cross').toBeLessThanOrEqual(cross.left + 1)
    expect(cross.right, 'the cross').toBeLessThanOrEqual(frame.right + 1)
  })

  it.each([
    [832, undefined, 5],
    [831, undefined, 3],
    [624, undefined, 3],
    [623, undefined, 2],
    [623, 1, 1],
  ])('a KPI row %i px wide with columns %s holds %i, on a wide page', async (width, columns, n) => {
    await viewport(1440, 900)
    const room = document.createElement('div')
    room.style.width = `${width}px`
    const kpis = Array.from({ length: 6 }, (_, i) => ({
      label: `Kerncijfer ${i + 1}`,
      value: '12',
    }))
    const row = create('lintje-kpi-row', { data: { kpis, columns } })
    room.append(row)
    await append(room)
    await settled()
    const all = [...row.shadowRoot!.querySelectorAll('lintje-kpi')]
    const beside = all.filter((kpi) => level(all[0]!, kpi))
    expect(beside).toHaveLength(n)
  })
})
