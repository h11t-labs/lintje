/** Focus handoff: when the control with the focus goes, the focus lands on a stated neighbour, never on `body`. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { page, server, userEvent } from 'vitest/browser'
import '../../components/feedback/announcement/announcement'
import '../../components/content/audio-player/audio-player'
import '../../components/charts/chart/chart'
import '../../components/chat/chat/chat'
import '../../components/chat/chat-answer/chat-answer'
import '../../components/chat/chat-composer/chat-composer'
import '../../components/chat/chat-message/chat-message'
import '../../components/chat/chat-questions/chat-questions'
import '../../components/content/attachment/attachment'
import '../../components/feedback/conflict-alert/conflict-alert'
import '../../components/tables/data-table/data-table'
import '../../components/filters/filter-column/filter-column'
import '../../components/filters/filter-zone/filter-zone'
import '../../components/forms/form/form'
import '../../components/inputs/checkbox-group/checkbox-group'
import '../../components/inputs/date-input/date-input'
import '../../components/actions/date-stepper/date-stepper'
import '../../components/actions/icon-button/icon-button'
import '../../components/actions/copy-button/copy-button'
import '../../components/inputs/radio-group/radio-group'
import '../../components/inputs/time-input/time-input'
import '../../components/inputs/date-range/date-range'
import '../../components/inputs/file-upload/file-upload'
import '../../components/inputs/segmented/segmented'
import '../../components/inputs/select/select'
import '../../components/inputs/tag-input/tag-input'
import '../../components/inputs/text-input/text-input'
import '../../components/inputs/toggle/toggle'
import '../../components/feedback/job-list/job-list'
import '../../components/tables/list/list'
import '../../components/map/map/map'
import '../../components/graph/graph/graph'
import '../../components/frame/notifications/notifications'
import '../../components/tables/pagination/pagination'
import '../../components/forms/repeater/repeater'
import '../../components/tables/sortable-list/sortable-list'
import '../../components/tables/timeline/timeline'
import '../../components/feedback/streaming-text/streaming-text'
import '../../components/frame/sub-nav/sub-nav'
import '../../components/feedback/toast/toast'
import '../../components/content/transcript/transcript'
import '../../components/content/translator/translator'
import '../../components/content/video-player/video-player'
import '../../components/frame/shell/shell'
import '../../components/content/attachment/attachment'
import '../../components/content/log-viewer/log-viewer'
import '../../components/filters/filter-bar/filter-bar'
import '../../components/forms/error-summary/error-summary'
import '../../components/forms/form-actions/form-actions'
import '../../components/frame/page-header/page-header'
import '../../components/inputs/number-input/number-input'
import '../../components/inputs/text-editor/text-editor'
import '../../components/overlays/dialog/dialog'
import '../../components/tables/person-group/person-group'
import '../../components/actions/menu-button/menu-button'
import '../../components/inputs/multiselect/multiselect'
import '../../components/tables/tree-view/tree-view'
import '../../components/layout/tabs/tabs'
import type { LintjeTabs, TabItem } from '../../components/layout/tabs/tabs'
import { holdsFocus, standsIn, tabbables } from '../../core/focus'
import { setFrameState } from '../../core/frame-state'
import { SHIFT_TAB, TAB } from '../../core/test-keys'
import type { UploadFile } from '../../components/shared/files'
import type { LintjeList, ListItem } from '../../components/tables/list/list'
import type { LintjePagination } from '../../components/tables/pagination/pagination'
import type {
  LintjeTranscript,
  TranscriptSegment,
} from '../../components/content/transcript/transcript'
import type { DataTableData, FilterColumnData, FilterDefinition, GraphData } from '../../types'
import { frames } from '../../core/test-frames'

const PARTS: TabItem[] = [
  'Overzicht',
  'Aanvragen',
  'Documenten',
  'Berichten',
  'Instellingen',
  'Geschiedenis',
].map((label) => ({ value: label.toLowerCase(), label }))

/** One element's case: it builds, puts the focus on a control and makes it go; then says where the focus belongs. */
interface Row {
  name: string
  run: () => Promise<() => Element | null>
}

/**
 * Rows that fail today: each entry has its GitHub issue above it and matches a row's name.
 * An entry whose row passes fails the last test, so the fix takes its entry out.
 */
const KNOWN: RegExp[] = []
const seen = new Set<RegExp>()
let ran = 0

type Updating = HTMLElement & { updateComplete: Promise<unknown> }

/** The focused element through every shadow root; an SVG mark counts too. */
function active(): Element | null {
  let element = document.activeElement
  while (element?.shadowRoot?.activeElement) element = element.shadowRoot.activeElement
  return element
}

function label(element: Element | null): string {
  if (!element) return 'nothing'
  const text = element.textContent?.trim().slice(0, 30)
  return `<${element.localName}${element.className ? ` class="${element.className}"` : ''}>${text ? ` "${text}"` : ''}`
}

async function mount<T extends HTMLElement>(tag: string, props: object = {}): Promise<T> {
  const element = Object.assign(document.createElement(tag), props) as unknown as T
  document.body.append(element)
  await (element as unknown as Updating).updateComplete
  return element
}

/** Into a shadow root, step by step: `inside(host, 'lintje-button', 'button')`. */
function inside(root: Element | null | undefined, ...selectors: string[]): HTMLElement | null {
  let at: Element | null | undefined = root
  for (const selector of selectors) at = (at?.shadowRoot ?? at)?.querySelector(selector)
  return (at as HTMLElement | null) ?? null
}

/** The `<button>` a `lintje-button` or `lintje-icon-button` draws. */
const button = (host: Element | null | undefined): HTMLElement | null =>
  host?.shadowRoot?.querySelector<HTMLElement>('button, a') ?? null

/** Waits until a control is on the screen: a slotted one is drawn a frame after its slot. */
async function drawn(control: () => Element | null): Promise<void> {
  await expect.poll(() => (control()?.getClientRects().length ?? 0) > 0).toBe(true)
}

async function phone(): Promise<void> {
  await page.viewport(390, 844)
  // WebKit resizes the frame after `viewport()` resolves; a media query's `change` comes a frame later.
  await expect.poll(() => window.innerWidth).toBe(390)
  await frames(2)
}

/* --- lintje-filter-column -------------------------------------------------- */

/** Mounted as a host has it: each change answered with the next `data`. */
async function filterColumn(values: Record<string, string[]>): Promise<HTMLElement> {
  const filter = (key: string, name: string, options: string[]): FilterDefinition => ({
    key,
    label: name,
    kind: 'multiselect',
    options: options.map((option) => ({ value: option, label: option, count: 2 })),
    value: values[key] ?? [],
    default: [],
  })
  const offices = Array.from({ length: 7 }, (_, index) => `Loket ${index + 1} in de regio`)
  const column = await mount<HTMLElement & { data: FilterColumnData }>('lintje-filter-column', {
    data: {
      count: '4 van 12 aanvragen',
      filters: [
        filter('soort', 'Soort', ['Aanvraag', 'Melding']),
        filter('loket', 'Loket', offices),
      ],
    },
  })
  column.addEventListener('lintje-values-change', (event) => {
    const next = (event as CustomEvent<Record<string, string[]>>).detail
    column.data = {
      ...column.data,
      filters: column.data.filters.map((item) => ({ ...item, value: next[item.key] })),
    }
  })
  return column
}

const columnCrosses = (column: Element, where: 'line' | 'list'): HTMLElement[] => [
  ...column.shadowRoot!.querySelectorAll<HTMLElement>(
    where === 'line'
      ? '.lintje-filter-column__line > .lintje-filter-column__chip:not(.is-overflow) .lintje-filter-column__chip-clear'
      : '.lintje-filter-column__more-list .lintje-filter-column__chip-clear',
  ),
]

const FILTER_COLUMN_ROWS: Row[] = [
  {
    name: 'lintje-filter-column :: a chip’s cross hands its focus to the chip that takes its place',
    run: async () => {
      const column = await filterColumn({ soort: ['Aanvraag', 'Melding'] })
      const [first] = columnCrosses(column, 'line')
      first!.focus()
      first!.click()
      return () => columnCrosses(column, 'line')[0] ?? null
    },
  },
  {
    name: 'lintje-filter-column :: the last chip’s cross hands its focus to its filter in the column',
    run: async () => {
      const column = await filterColumn({ soort: ['Melding'] })
      const [cross] = columnCrosses(column, 'line')
      cross!.focus()
      cross!.click()
      return () =>
        inside(
          column,
          '.lintje-filter-column__group[data-key="soort"] lintje-checkbox-group',
          'lintje-checkbox',
          'input',
        )
    },
  },
  {
    name: 'lintje-filter-column :: "Nog n tonen" hands its focus to the first row that came',
    run: async () => {
      const column = await filterColumn({})
      const { filters } = (column as HTMLElement & { data: FilterColumnData }).data
      const options = Array.from({ length: 9 }, (_, index) => ({
        value: `l${index}`,
        label: `Loket ${index + 1}`,
      }))
      ;(column as HTMLElement & { data: FilterColumnData }).data = {
        filters: [{ ...filters[1]!, options }],
      }
      const more = (): HTMLElement | null =>
        column
          .shadowRoot!.querySelector('lintje-checkbox-group')
          ?.shadowRoot!.querySelector<HTMLElement>('.lintje-checkbox-group__more') ?? null
      await drawn(more)
      more()!.focus()
      more()!.click()
      return () =>
        inside(column, 'lintje-checkbox-group', 'lintje-checkbox:nth-of-type(6)', 'input')
    },
  },
  {
    name: 'lintje-checkbox-group :: a row unchecked past the first ones hands its focus to the button',
    run: async () => {
      const group = document.createElement('lintje-checkbox-group')
      Object.assign(group, {
        label: 'Loket',
        maxItems: 3,
        options: Array.from({ length: 9 }, (_, index) => ({
          value: `l${index}`,
          label: `Loket ${index + 1}`,
        })),
        value: ['l6'],
      })
      document.body.append(group)
      const row = (): HTMLElement | null =>
        group.shadowRoot?.querySelector<HTMLElement>('[data-value="l6"]') ?? null
      await drawn(row)
      row()!.focus()
      row()!.shadowRoot!.querySelector('input')!.click()
      return () => inside(group, '.lintje-checkbox-group__more')
    },
  },
  {
    name: 'lintje-filter-column :: "Filters wissen" hands its focus to the first filter',
    run: async () => {
      const column = await filterColumn({ soort: ['Aanvraag', 'Melding'] })
      const clear = button(column.shadowRoot!.querySelector('.lintje-filter-column__clear'))!
      clear.focus()
      clear.click()
      return () =>
        inside(
          column,
          '.lintje-filter-column__group[data-key="soort"] lintje-checkbox-group',
          'lintje-checkbox',
          'input',
        )
    },
  },
  {
    name: 'lintje-filter-column :: a cross in the "+n" list hands its focus to the next one there',
    run: async () => {
      const column = await filterColumn({
        loket: Array.from({ length: 7 }, (_, index) => `Loket ${index + 1} in de regio`),
      })
      column.style.width = '900px'
      const more = (): HTMLElement | null =>
        column.shadowRoot!.querySelector('.lintje-filter-column__more:not(.is-spare)')
      await drawn(more)
      more()!.focus()
      more()!.click()
      await expect.poll(() => columnCrosses(column, 'list').length).toBeGreaterThan(2)
      const [first] = columnCrosses(column, 'list')
      first!.focus()
      first!.click()
      return () => columnCrosses(column, 'list')[0] ?? null
    },
  },
  {
    name: 'lintje-filter-column :: the sheet, applied at 390 px, hands its focus back to "Filters"',
    run: async () => {
      await phone()
      const column = await filterColumn({ soort: ['Aanvraag'] })
      const open = (): HTMLElement | null =>
        button(column.shadowRoot!.querySelector('.lintje-filter-column__open'))
      await drawn(open)
      open()!.focus()
      open()!.click()
      const sheet = column.shadowRoot!.querySelector('lintje-filter-sheet')!
      const apply = (): HTMLElement | null =>
        button(sheet.shadowRoot?.querySelectorAll('.lintje-filter-sheet__action')[1] ?? null)
      await drawn(apply)
      apply()!.click()
      return open
    },
  },
]

/* --- lintje-list ----------------------------------------------------------- */

const LIST: ListItem[] = [
  { id: 'a', title: 'Eerste', actions: [{ value: 'weg', label: 'Verwijderen' }] },
  { id: 'b', title: 'Tweede', actions: [{ value: 'weg', label: 'Verwijderen' }] },
  { id: 'c', title: 'Derde', actions: [{ value: 'weg', label: 'Verwijderen' }] },
]

const listRows = (list: LintjeList): HTMLElement[] => [
  ...list.shadowRoot!.querySelectorAll<HTMLElement>('.lintje-list__row'),
]
const listTitle = (list: LintjeList, index: number): HTMLElement | null =>
  listRows(list)[index]?.querySelector('.lintje-list__title') ?? null
const listMenu = (list: LintjeList, index: number): HTMLElement | null =>
  inside(listRows(list)[index], 'lintje-menu-button', 'button')

async function listWith(items: ListItem[]): Promise<LintjeList> {
  const list = await mount<LintjeList>('lintje-list', { items })
  // A row's menu button draws its own root an update later.
  await expect
    .poll(() => listMenu(list, 0) ?? button(listRows(list)[0]?.querySelector('lintje-button')))
    .toBeTruthy()
  return list
}

const RENAME = { save: 'Opslaan' }
const renameField = (list: LintjeList): HTMLElement | null =>
  inside(list, '.lintje-list__rename lintje-text-input', 'input')

/** The second row renamed in place: its field takes the focus. */
async function renamingList(): Promise<LintjeList> {
  const list = await mount<LintjeList>('lintje-list', {
    items: LIST.map((item) => (item.id === 'b' ? { ...item, rename: RENAME } : item)),
  })
  await expect.poll(() => renameField(list) !== null && active() === renameField(list)).toBe(true)
  return list
}

const LIST_ROWS: Row[] = [
  {
    name: 'lintje-list :: a removed row hands its focus to the next row’s title',
    run: async () => {
      const list = await listWith(LIST)
      listMenu(list, 1)!.focus()
      list.items = LIST.filter((item) => item.id !== 'b')
      return () => listTitle(list, 1)
    },
  },
  {
    name: 'lintje-list :: the last row removed hands its focus to the row before',
    run: async () => {
      const list = await listWith(LIST)
      listMenu(list, 2)!.focus()
      list.items = LIST.slice(0, 2)
      return () => listTitle(list, 1)
    },
  },
  {
    name: 'lintje-list :: the only row removed hands its focus to the empty state',
    run: async () => {
      const list = await listWith(LIST.slice(0, 1))
      listMenu(list, 0)!.focus()
      list.items = []
      return () => list.shadowRoot!.querySelector('lintje-empty-state')
    },
  },
  {
    name: 'lintje-list :: an action replaced by a menu hands its focus to the menu',
    run: async () => {
      const list = await listWith([
        {
          id: 'w',
          title: 'Rapport.docx',
          clickable: false,
          action: { label: 'Annuleren', value: 'annuleren' },
        },
      ])
      button(listRows(list)[0]!.querySelector('lintje-button'))!.focus()
      list.items = [
        { id: 'w', title: 'Rapport.docx', actions: [{ value: 'weg', label: 'Verwijderen' }] },
      ]
      return () => listMenu(list, 0)
    },
  },
  {
    name: 'lintje-list :: a control that stays keeps its focus when another row goes',
    run: async () => {
      const list = await listWith(LIST)
      const kept = listMenu(list, 0)!
      kept.focus()
      list.items = LIST.filter((item) => item.id !== 'c')
      await list.updateComplete
      return () => kept
    },
  },
  {
    name: 'lintje-list :: a rename cancelled with Escape hands its focus to the row’s title',
    run: async () => {
      const list = await renamingList()
      list.addEventListener('lintje-row-rename-cancel', () => (list.items = LIST))
      await userEvent.keyboard('{Escape}')
      return () => listTitle(list, 1)
    },
  },
  {
    name: 'lintje-list :: a rename saved under a new id hands its focus to the row in the same place',
    run: async () => {
      const list = await renamingList()
      list.addEventListener('lintje-row-rename', (event) => {
        const { value } = (event as CustomEvent<{ value: string }>).detail
        list.items = LIST.map((item) =>
          item.id === 'b' ? { ...item, id: 'b2', title: value } : item,
        )
      })
      await userEvent.keyboard('Tweede versie{Enter}')
      await expect.poll(() => listTitle(list, 1)?.textContent?.trim()).toBe('Tweede versie')
      return () => listTitle(list, 1)
    },
  },
  {
    name: 'lintje-list :: a rename that goes on, with an error, keeps the focus in its field',
    run: async () => {
      const list = await renamingList()
      list.items = LIST.map((item) =>
        item.id === 'b' ? { ...item, rename: { ...RENAME, error: 'Geef een naam.' } } : item,
      )
      await expect
        .poll(() => inside(list, '.lintje-list__rename lintje-text-input')?.getAttribute('error'))
        .toBe('Geef een naam.')
      return () => renameField(list)
    },
  },
]

/* --- lintje-data-table ----------------------------------------------------- */

type TableElement = HTMLElement & { data: DataTableData; updateComplete: Promise<unknown> }

const tablePart = (table: Element, selector: string): HTMLElement | null =>
  table.shadowRoot!.querySelector<HTMLElement>(selector)

const FILTERED: DataTableData = {
  caption: 'Loketten',
  rowKey: 'name',
  columns: [
    { key: 'name', header: 'Loket', filter: { kind: 'text' } },
    { key: 'region', header: 'Regio', filter: { kind: 'text' } },
    { key: 'requests', header: 'Aanvragen' },
  ],
  rows: [{ name: 'Utrecht', region: 'Midden', requests: 12 }],
  filters: { name: 'Utr' },
}

const SELECTED: DataTableData = {
  caption: 'Loketten',
  rowKey: 'name',
  selectable: true,
  checkedIds: ['Utrecht'],
  bulkActions: [{ value: 'toewijzen', label: 'Toewijzen' }],
  columns: [
    { key: 'name', header: 'Loket' },
    { key: 'requests', header: 'Aanvragen' },
  ],
  rows: [{ name: 'Utrecht', requests: 12 }],
}

/** A selection and a row menu the host answers. */
const ANSWERED: DataTableData = {
  ...SELECTED,
  rowActions: [{ value: 'weg', label: 'Verwijderen' }],
  rows: [
    { name: 'Utrecht', requests: 12 },
    { name: 'Zwolle', requests: 4 },
  ],
}

/** The first of the matching controls that is on the screen: the table draws its wide and its phone layout. */
const visible = (table: Element, selector: string): HTMLElement | null =>
  [...table.shadowRoot!.querySelectorAll<HTMLElement>(selector)].find(
    (candidate) => candidate.getClientRects().length > 0,
  ) ?? null

const DATA_TABLE_ROWS: Row[] = [
  {
    name: 'lintje-data-table :: the last chip’s cross hands its focus to its column’s funnel',
    run: async () => {
      const table = await mount<TableElement>('lintje-data-table', { data: FILTERED })
      const cross = tablePart(table, '.lintje-data-table__chip-clear')!
      cross.focus()
      cross.click()
      return () => tablePart(table, '.lintje-data-table__funnel[data-column="name"]')
    },
  },
  {
    name: 'lintje-data-table :: a chip’s cross hands its focus to the next chip',
    run: async () => {
      const table = await mount<TableElement>('lintje-data-table', {
        data: { ...FILTERED, filters: { name: 'Utr', region: 'Mid' } },
      })
      const cross = tablePart(table, '.lintje-data-table__chip-clear')!
      cross.focus()
      cross.click()
      return () => tablePart(table, '.lintje-data-table__chip-clear')
    },
  },
  {
    name: 'lintje-data-table :: "Selectie opheffen" hands its focus to "Alles selecteren"',
    run: async () => {
      const table = await mount<TableElement>('lintje-data-table', { data: SELECTED })
      const clear = tablePart(table, '.lintje-data-table__selection-clear') as Updating
      await clear.updateComplete
      button(clear)!.focus()
      button(clear)!.click()
      return () => tablePart(table, '.lintje-data-table__full thead .lintje-choice__input')
    },
  },
  {
    name: 'lintje-data-table :: the last chip’s cross at 390 px hands its focus to "Filters"',
    run: async () => {
      const table = await mount<TableElement>('lintje-data-table', { data: FILTERED })
      await phone()
      await drawn(() => visible(table, '.lintje-data-table__chip-clear'))
      const cross = visible(table, '.lintje-data-table__chip-clear')!
      cross.focus()
      await userEvent.keyboard('{Enter}')
      return () => button(visible(table, '.lintje-data-table__sheet-button'))
    },
  },
  {
    name: 'lintje-data-table :: "Selectie opheffen" at 390 px hands its focus to "Alles selecteren"',
    run: async () => {
      const table = await mount<TableElement>('lintje-data-table', { data: SELECTED })
      await phone()
      const clear = (): HTMLElement | null =>
        button(visible(table, '.lintje-data-table__selection-clear'))
      await drawn(clear)
      clear()!.focus()
      await userEvent.keyboard('{Enter}')
      return () => tablePart(table, '.lintje-data-table__mobile thead .lintje-choice__input')
    },
  },
  {
    name: 'lintje-data-table :: a bulk action, gone when the host clears the selection, hands its focus to "Alles selecteren"',
    run: async () => {
      const table = await mount<TableElement>('lintje-data-table', { data: ANSWERED })
      table.addEventListener('lintje-bulk-action', () => {
        table.data = { ...table.data, checkedIds: [] }
      })
      const action = tablePart(table, '.lintje-data-table__selection lintje-button') as Updating
      await action.updateComplete
      button(action)!.focus()
      await userEvent.keyboard('{Enter}')
      return () => tablePart(table, '.lintje-data-table__full thead .lintje-choice__input')
    },
  },
  {
    name: 'lintje-data-table :: the menu of a removed last row hands its focus to the same menu in the row before',
    run: async () => {
      const table = await mount<TableElement>('lintje-data-table', { data: ANSWERED })
      table.addEventListener('lintje-row-action', (event) => {
        const { id } = (event as CustomEvent<{ id: string }>).detail
        table.data = { ...table.data, rows: table.data.rows.filter((row) => row.name !== id) }
      })
      const menus = (): Element[] => [
        ...table.shadowRoot!.querySelectorAll('.lintje-data-table__full tbody lintje-menu-button'),
      ]
      const last = menus()[1] as Updating
      await last.updateComplete
      inside(last, '.lintje-menu-button__trigger')!.focus()
      // The menu's choice, as the menu sends it once it has closed.
      last.dispatchEvent(
        new CustomEvent('lintje-action', { detail: { value: 'weg' }, bubbles: true }),
      )
      await expect.poll(() => menus().length).toBe(1)
      return () => inside(menus()[0], '.lintje-menu-button__trigger')
    },
  },
]

/* --- lintje-pagination ----------------------------------------------------- */

const step = (pagination: LintjePagination, which: 'previous' | 'next'): HTMLElement =>
  pagination.shadowRoot!.querySelector<HTMLElement>(`[data-step="${which}"]`)!

/** Below 768 px the numbers are hidden: a step that turns disabled has no current page to fall back to. */
async function paginationOnPhone(at: number): Promise<LintjePagination> {
  const pagination = await mount<LintjePagination>('lintje-pagination', { page: at, pageCount: 20 })
  await phone()
  return pagination
}

const PAGINATION_ROWS: Row[] = [
  {
    name: 'lintje-pagination :: Volgende, disabled on the last page at 390 px, hands its focus to Vorige',
    run: async () => {
      const pagination = await paginationOnPhone(19)
      step(pagination, 'next').focus()
      await userEvent.keyboard('{Enter}')
      await expect.poll(() => pagination.page).toBe(20)
      return () => step(pagination, 'previous')
    },
  },
  {
    name: 'lintje-pagination :: Vorige, disabled on the first page at 390 px, hands its focus to Volgende',
    run: async () => {
      const pagination = await paginationOnPhone(2)
      step(pagination, 'previous').focus()
      await userEvent.keyboard('{Enter}')
      await expect.poll(() => pagination.page).toBe(1)
      return () => step(pagination, 'next')
    },
  },
  {
    name: 'lintje-pagination :: a step that can still be used keeps its focus at 390 px',
    run: async () => {
      const pagination = await paginationOnPhone(5)
      step(pagination, 'next').focus()
      await userEvent.keyboard('{Enter}')
      await expect.poll(() => pagination.page).toBe(6)
      await pagination.updateComplete
      return () => step(pagination, 'next')
    },
  },
]

/* --- lintje-file-upload ---------------------------------------------------- */

const FILES: UploadFile[] = [
  { id: 'f1', name: 'verslag.pdf', size: 120_000, state: 'done' },
  { id: 'f2', name: 'bijlage.pdf', size: 80_000, state: 'done' },
]

/** A host as a page has it: a removed file leaves its `files`. */
async function uploadWith(files: UploadFile[]): Promise<HTMLElement & { files: UploadFile[] }> {
  const upload = await mount<HTMLElement & { files: UploadFile[] }>('lintje-file-upload', {
    label: 'Bijlagen',
    files,
  })
  upload.addEventListener('lintje-file-remove', (event) => {
    const { id } = (event as CustomEvent<{ id: string }>).detail
    upload.files = upload.files.filter((file) => file.id !== id)
  })
  return upload
}

/** The cross a chip draws, inside its own root. */
const chipCross = (root: ParentNode, index: number): HTMLElement | null =>
  inside(root.querySelectorAll('lintje-attachment')[index], '.lintje-attachment__remove')

const fileRemove = (upload: Element, index: number): HTMLElement | null =>
  chipCross(upload.shadowRoot!, index)

const FILE_UPLOAD_ROWS: Row[] = [
  {
    name: 'lintje-file-upload :: a chip’s cross hands its focus to the next file’s',
    run: async () => {
      const upload = await uploadWith(FILES)
      await expect.poll(() => fileRemove(upload, 0)).toBeTruthy()
      fileRemove(upload, 0)!.focus()
      await userEvent.keyboard('{Enter}')
      return () => fileRemove(upload, 0)
    },
  },
  {
    name: 'lintje-file-upload :: the only chip’s cross hands its focus to "Bestanden kiezen"',
    run: async () => {
      const upload = await uploadWith(FILES.slice(0, 1))
      await expect.poll(() => fileRemove(upload, 0)).toBeTruthy()
      fileRemove(upload, 0)!.focus()
      await userEvent.keyboard('{Enter}')
      return () => button(upload.shadowRoot!.querySelector('.lintje-file-upload__button'))
    },
  },
  {
    name: 'lintje-file-upload :: "Bestanden kiezen" keeps its focus through a drag over the page',
    run: async () => {
      const upload = await uploadWith([])
      const chooser = (): HTMLElement | null =>
        upload.shadowRoot!.querySelector<HTMLElement>('.lintje-file-upload__button')
      await expect.poll(() => button(chooser())).toBeTruthy()
      button(chooser())!.focus()
      const data = new DataTransfer()
      data.items.add(new File(['inhoud'], 'verslag.pdf', { type: 'application/pdf' }))
      const drag = async (type: string): Promise<void> => {
        document.body.dispatchEvent(
          new DragEvent(type, {
            dataTransfer: data,
            bubbles: true,
            composed: true,
            cancelable: true,
          }),
        )
        await (upload as unknown as Updating).updateComplete
      }
      await drag('dragenter')
      expect(chooser()!.classList.contains('visually-hidden')).toBe(true)
      expect(active()).toBe(button(chooser()))
      await drag('drop')
      expect(chooser()!.classList.contains('visually-hidden')).toBe(false)
      expect(chooser()!.getBoundingClientRect().width).toBeGreaterThan(1)
      return () => button(chooser())
    },
  },
]

/* --- lintje-chat-composer: its attachments ------------------------------- */

const ATTACHED: UploadFile[] = [
  { id: 'a1', name: 'beleidsregel-2026.pdf', size: 120_000, state: 'done' },
  { id: 'a2', name: 'aanvragen-q3.xlsx', size: 48_000, state: 'done' },
]

/** A host as a page has it: it keeps the files, drops a removed one and retries a failed one. */
async function composerWith(files: UploadFile[]): Promise<HTMLElement & { files: UploadFile[] }> {
  const box = await mount<HTMLElement & { files: UploadFile[] }>('lintje-chat-composer', { files })
  box.addEventListener('lintje-file-remove', (event) => {
    const { id } = (event as CustomEvent<{ id: string }>).detail
    box.files = box.files.filter((file) => file.id !== id)
  })
  box.addEventListener('lintje-file-retry', (event) => {
    const { id } = (event as CustomEvent<{ id: string }>).detail
    box.files = box.files.map((file) =>
      file.id === id ? { ...file, state: 'busy', progress: 0, message: undefined } : file,
    )
  })
  return box
}

const composerCross = (box: Element, index: number): HTMLElement | null =>
  chipCross(box.shadowRoot!, index)

const ATTACHMENT_ROWS: Row[] = [
  {
    name: 'lintje-attachment :: "Opnieuw" in a chip without a cross hands its focus to the chip',
    run: async () => {
      const failed: UploadFile = {
        id: 'f',
        name: 'verklaring.pdf',
        state: 'error',
        message: 'Uploaden mislukt',
        retry: true,
      }
      // In a message or an answer: the host tries again, and the file is busy.
      const chip = await mount<HTMLElement & { data: UploadFile }>('lintje-attachment', {
        data: failed,
      })
      chip.addEventListener('lintje-file-retry', () => {
        chip.data = { ...failed, state: 'busy', progress: 0 }
      })
      const retry = (): HTMLElement | null => inside(chip, '.lintje-attachment__retry')
      await expect.poll(retry).toBeTruthy()
      retry()!.focus()
      await userEvent.keyboard('{Enter}')
      await expect.poll(retry).toBeNull()
      return () => inside(chip, '.lintje-attachment__main')
    },
  },
]

const COMPOSER_ROWS: Row[] = [
  {
    name: 'lintje-chat-composer :: a chip’s cross hands its focus to the next chip’s',
    run: async () => {
      const box = await composerWith(ATTACHED)
      await expect.poll(() => composerCross(box, 0)).toBeTruthy()
      composerCross(box, 0)!.focus()
      await userEvent.keyboard('{Enter}')
      return () => composerCross(box, 0)
    },
  },
  {
    name: 'lintje-chat-composer :: the last chip’s cross hands its focus to the paperclip',
    run: async () => {
      const box = await composerWith(ATTACHED.slice(0, 1))
      await expect.poll(() => composerCross(box, 0)).toBeTruthy()
      composerCross(box, 0)!.focus()
      await userEvent.keyboard('{Enter}')
      return () => button(box.shadowRoot!.querySelector('.lintje-chat-composer__attach'))
    },
  },
  {
    name: 'lintje-chat-composer :: "Opnieuw" hands its focus to the cross of the same chip',
    run: async () => {
      const box = await composerWith([
        ATTACHED[0],
        {
          id: 'f',
          name: 'verklaring.pdf',
          state: 'error',
          message: 'Uploaden mislukt',
          retry: true,
        },
      ])
      const retry = (): HTMLElement | null =>
        inside(
          box.shadowRoot!.querySelectorAll('lintje-attachment')[1],
          '.lintje-attachment__retry',
        )
      await expect.poll(retry).toBeTruthy()
      retry()!.focus()
      await userEvent.keyboard('{Enter}')
      return () => composerCross(box, 1)
    },
  },
]

/* --- lintje-transcript ----------------------------------------------------- */

const SEGMENTS: TranscriptSegment[] = [
  { id: 's1', start: 702, speaker: 'Spreker 1', text: 'Dan de planning voor volgende week.' },
  { id: 's2', start: 724, speaker: 'Spreker 2', text: 'Is dat afgestemd met het team?' },
  { id: 's3', start: 739, speaker: 'Spreker 1', text: 'Nog niet. Ik stuur vandaag een bericht.' },
]

/** A host as a page has it: it holds `editingId` and the text, and answers every request. */
async function transcript(): Promise<LintjeTranscript> {
  const element = await mount<LintjeTranscript>('lintje-transcript', { segments: SEGMENTS })
  element.addEventListener('lintje-segment-edit', (event) => {
    element.editingId = (event as CustomEvent<{ id: string }>).detail.id
  })
  element.addEventListener('lintje-segment-cancel', () => {
    element.editingId = null
  })
  element.addEventListener('lintje-segment-save', (event) => {
    const { id, text } = (event as CustomEvent<{ id: string; text: string }>).detail
    element.segments = element.segments.map((item) => (item.id === id ? { ...item, text } : item))
    element.editingId = null
  })
  return element
}

const segment = (element: LintjeTranscript, id: string): HTMLElement =>
  element.shadowRoot!.querySelector<HTMLElement>(`.lintje-transcript__segment[data-id="${id}"]`)!
const pencil = (element: LintjeTranscript, id: string): HTMLElement | null =>
  button(segment(element, id).querySelector('.lintje-transcript__edit'))
const segmentField = (element: LintjeTranscript, id: string): HTMLElement | null =>
  inside(segment(element, id).querySelector('lintje-textarea'), 'textarea')
const segmentText = (element: LintjeTranscript, id: string): HTMLElement =>
  segment(element, id).querySelector<HTMLElement>('.lintje-transcript__text')!

const speakerButton = (element: LintjeTranscript, id: string): HTMLElement | null =>
  inside(segment(element, id).querySelector('lintje-menu-button'), '.lintje-menu-button__trigger')

/**
 * Grouped, with a host that answers a speaker change: s2 is given the speaker of s1 from its own
 * menu, by the keyboard.
 */
async function speakerOfTheOneBefore(layout: 'rows' | 'chat'): Promise<LintjeTranscript> {
  const element = await mount<LintjeTranscript>('lintje-transcript', {
    segments: SEGMENTS,
    layout,
    grouped: true,
  })
  element.addEventListener('lintje-segment-speaker', (event) => {
    const { id, speaker } = (event as CustomEvent<{ id: string; speaker: string }>).detail
    element.segments = element.segments.map((item) =>
      item.id === id ? { ...item, speaker } : item,
    )
  })
  speakerButton(element, 's2')!.focus()
  await userEvent.keyboard('{ArrowDown}')
  await expect.poll(() => active()?.textContent?.trim()).toBe('Spreker 1')
  await userEvent.keyboard('{Enter}')
  await expect.poll(() => element.segments[1]!.speaker).toBe('Spreker 1')
  return element
}

/** From the pencil, by the keyboard: the way a reader without a pointer starts an edit. */
async function editFromPencil(element: LintjeTranscript, id: string): Promise<void> {
  pencil(element, id)!.focus()
  await userEvent.keyboard('{Enter}')
  await expect.poll(active).toBe(segmentField(element, id))
}

/** A save from the field, which the host holds busy: the field is disabled until it answers. */
async function savingFromField(): Promise<LintjeTranscript> {
  const element = await mount<LintjeTranscript>('lintje-transcript', {
    segments: SEGMENTS,
    editingId: 's2',
  })
  element.addEventListener('lintje-segment-save', (event) => {
    element.busyId = (event as CustomEvent<{ id: string }>).detail.id
  })
  await expect.poll(() => segmentField(element, 's2')).toBeTruthy()
  segmentField(element, 's2')!.focus()
  await userEvent.keyboard('{Control>}{Enter}{/Control}')
  await expect.poll(() => element.busyId).toBe('s2')
  return element
}

const TRANSCRIPT_ROWS: Row[] = [
  {
    name: 'lintje-transcript :: grouped as a chat, a speaker button whose name goes hands its focus to the name of its turn',
    run: async () => {
      const element = await speakerOfTheOneBefore('chat')
      return () => speakerButton(element, 's1')
    },
  },
  {
    name: 'lintje-transcript :: grouped as rows, a speaker button that joins the turn before keeps its focus',
    run: async () => {
      const element = await speakerOfTheOneBefore('rows')
      return () => speakerButton(element, 's2')
    },
  },
  {
    name: 'lintje-transcript :: the pencil hands its focus to the fragment’s field',
    run: async () => {
      const element = await transcript()
      pencil(element, 's2')!.focus()
      await userEvent.keyboard('{Enter}')
      return () => segmentField(element, 's2')
    },
  },
  {
    name: 'lintje-transcript :: a double click on the text puts the focus in the fragment’s field',
    run: async () => {
      const element = await transcript()
      await userEvent.dblClick(segmentText(element, 's3'))
      return () => segmentField(element, 's3')
    },
  },
  {
    name: 'lintje-transcript :: the field, closed with Escape, hands its focus to the pencil',
    run: async () => {
      const element = await transcript()
      await editFromPencil(element, 's2')
      await userEvent.keyboard('{Escape}')
      return () => pencil(element, 's2')
    },
  },
  {
    name: 'lintje-transcript :: the field, saved with Ctrl+Enter, hands its focus to the pencil',
    run: async () => {
      const element = await transcript()
      await editFromPencil(element, 's1')
      await userEvent.keyboard(' Graag.{Control>}{Enter}{/Control}')
      await expect
        .poll(() => element.segments[0]!.text)
        .toBe('Dan de planning voor volgende week. Graag.')
      return () => pencil(element, 's1')
    },
  },
  {
    name: 'lintje-transcript :: a save that is done leaves the focus in the field the reader went on to',
    run: async () => {
      const element = await savingFromField()
      const field = document.createElement('input')
      document.body.append(field)
      await userEvent.click(field)
      Object.assign(element, { busyId: null, editingId: null })
      await expect.poll(() => segmentField(element, 's2')).toBeNull()
      await frames(2)
      return () => field
    },
  },
  {
    name: 'lintje-transcript :: the field keeps its focus when the fragment above it leaves',
    run: async () => {
      const element = await transcript()
      await editFromPencil(element, 's2')
      const field = segmentField(element, 's2')
      await userEvent.keyboard(' GETYPT')
      element.segments = SEGMENTS.slice(1)
      await element.updateComplete
      await expect
        .poll(() => (segmentField(element, 's2') as HTMLTextAreaElement).value)
        .toContain('GETYPT')
      return () => field
    },
  },
  {
    name: 'lintje-transcript :: "Annuleren" hands its focus to the pencil',
    run: async () => {
      const element = await transcript()
      await editFromPencil(element, 's3')
      await userEvent.click(segment(element, 's3').querySelectorAll('lintje-button')[1]!)
      return () => pencil(element, 's3')
    },
  },
  {
    name: 'lintje-transcript :: an edit a double click started hands its focus to the pencil on Escape',
    run: async () => {
      const element = await transcript()
      await userEvent.dblClick(segmentText(element, 's1'))
      await expect.poll(active).toBe(segmentField(element, 's1'))
      await userEvent.keyboard('{Escape}')
      return () => pencil(element, 's1')
    },
  },
  {
    name: 'lintje-transcript :: the field, disabled while its save runs, hands its focus to "Opslaan"',
    run: async () => {
      const element = await savingFromField()
      return () => button(segment(element, 's2').querySelector('lintje-button'))
    },
  },
  {
    name: 'lintje-transcript :: "Opslaan", when the save fails, hands its focus back to the field',
    run: async () => {
      const element = await savingFromField()
      const save = (): HTMLElement | null =>
        button(segment(element, 's2').querySelector('lintje-button'))
      await expect.poll(active).toBe(save())
      Object.assign(element, {
        busyId: null,
        errors: { s2: 'Opslaan is niet gelukt. Probeer het opnieuw.' },
      })
      return () => segmentField(element, 's2')
    },
  },
]

/* --- Inputs ---------------------------------------------------------------- */

const tagRemove = (tags: Element, index: number): HTMLElement | null =>
  tags.shadowRoot!.querySelector<HTMLElement>(`.lintje-tag-input__remove[data-index="${index}"]`)
const tagField = (tags: Element): HTMLElement | null =>
  tags.shadowRoot!.querySelector<HTMLElement>('.lintje-tag-input__input')

async function tagInput(): Promise<HTMLElement> {
  return mount('lintje-tag-input', {
    label: 'Trefwoorden',
    value: ['subsidie', 'vergunning', 'melding'],
  })
}

const SOURCES = [
  { value: 'gemeente', label: 'Via de gemeente' },
  { value: 'website', label: 'Op de website' },
]

/** A group with "Anders" chosen and the focus in its field. */
async function otherOpen<T extends HTMLElement>(tag: string, props: object): Promise<T> {
  const group = await mount<T>(tag, {
    name: 'bron',
    label: 'Hoe hoorde u van de regeling?',
    options: SOURCES,
    other: true,
    ...props,
  })
  const field = (): HTMLElement | null => inside(group, '[data-other]', 'input')
  await expect.poll(field).toBeTruthy()
  field()!.focus()
  await expect.poll(() => active() === field()).toBe(true)
  return group
}

const INPUT_ROWS: Row[] = [
  {
    name: 'lintje-radio-group :: the host sets a value without "Anders": the focus goes to the option',
    run: async () => {
      const group = await otherOpen<HTMLElement & { value: string }>('lintje-radio-group', {
        value: 'other',
      })
      group.value = 'website'
      return () => inside(group, 'input[value="other"]')
    },
  },
  {
    name: 'lintje-checkbox-group :: a form reset takes "Anders" away: the focus goes to the option',
    run: async () => {
      const form = document.createElement('form')
      document.body.append(form)
      const group = document.createElement('lintje-checkbox-group')
      form.append(group)
      Object.assign(group, {
        name: 'bron',
        label: 'Hoe hoorde u van de regeling?',
        options: SOURCES,
        other: true,
      })
      await (group as unknown as Updating).updateComplete
      inside(group, '.lintje-checkbox-group__other', 'input')!.click()
      const field = (): HTMLElement | null => inside(group, '[data-other]', 'input')
      await expect.poll(field).toBeTruthy()
      field()!.focus()
      await expect.poll(() => active() === field()).toBe(true)
      form.reset()
      return () => inside(group, '.lintje-checkbox-group__other', 'input')
    },
  },
  {
    name: 'lintje-tag-input :: a chip’s cross, clicked, hands its focus to the field',
    run: async () => {
      const tags = await tagInput()
      tagRemove(tags, 0)!.focus()
      tagRemove(tags, 0)!.click()
      return () => tagField(tags)
    },
  },
  {
    name: 'lintje-tag-input :: a chip removed with Delete hands its focus to the next chip',
    run: async () => {
      const tags = await tagInput()
      tagRemove(tags, 1)!.focus()
      await userEvent.keyboard('{Delete}')
      await expect
        .poll(() => tags.shadowRoot!.querySelectorAll('.lintje-tag-input__remove').length)
        .toBe(2)
      return () => tagRemove(tags, 1)
    },
  },
  {
    name: 'lintje-tag-input :: the last chip removed with Delete hands its focus to the field',
    run: async () => {
      const tags = await tagInput()
      tagRemove(tags, 2)!.focus()
      await userEvent.keyboard('{Delete}')
      return () => tagField(tags)
    },
  },
  {
    name: 'lintje-tag-input :: a chip removed with Backspace hands its focus to the field',
    run: async () => {
      const tags = await tagInput()
      tagRemove(tags, 0)!.focus()
      await userEvent.keyboard('{Backspace}')
      return () => tagField(tags)
    },
  },
  {
    name: 'lintje-date-input :: a day picked closes the calendar and hands its focus to the field',
    run: async () => {
      const date = await mount<HTMLElement & { value: string | null }>('lintje-date-input', {
        label: 'Datum',
        value: '2026-03-12',
      })
      date.shadowRoot!.querySelector<HTMLElement>('.lintje-date-input__toggle')!.focus()
      await userEvent.keyboard('{Enter}')
      await expect.poll(() => active()?.classList.contains('lintje-month-grid__day')).toBe(true)
      await userEvent.keyboard('{Enter}')
      return () => date.shadowRoot!.querySelector('.lintje-date-input__control')
    },
  },
  {
    name: 'lintje-date-stepper :: a day picked closes the calendar and hands its focus to the date',
    run: async () => {
      const stepper = await mount<HTMLElement>('lintje-date-stepper', { value: '2026-03-12' })
      stepper.shadowRoot!.querySelector<HTMLElement>('.lintje-date-stepper__date')!.focus()
      await userEvent.keyboard('{Enter}')
      await expect.poll(() => active()?.classList.contains('lintje-month-grid__day')).toBe(true)
      await userEvent.keyboard('{ArrowLeft}{Enter}')
      return () => stepper.shadowRoot!.querySelector('.lintje-date-stepper__date')
    },
  },
  {
    // The key comes up on the date button, which must not take it as a press.
    name: 'lintje-date-stepper :: a day picked with Space leaves the calendar closed',
    run: async () => {
      const stepper = await mount<HTMLElement & { open: boolean }>('lintje-date-stepper', {
        value: '2026-03-12',
      })
      stepper.shadowRoot!.querySelector<HTMLElement>('.lintje-date-stepper__date')!.focus()
      await userEvent.keyboard('{Enter}')
      await expect.poll(() => active()?.classList.contains('lintje-month-grid__day')).toBe(true)
      await userEvent.keyboard('{ArrowLeft}{ }')
      await expect.poll(() => stepper.open).toBe(false)
      return () => stepper.shadowRoot!.querySelector('.lintje-date-stepper__date')
    },
  },
  {
    name: 'lintje-time-input :: a time picked closes the list and hands its focus to the field',
    run: async () => {
      const time = await mount<HTMLElement & { value: string | null }>('lintje-time-input', {
        label: 'Aanvang',
        value: '09:00',
      })
      time.shadowRoot!.querySelector<HTMLElement>('.lintje-time-input__toggle')!.focus()
      await userEvent.keyboard('{Enter}')
      await expect.poll(() => active()?.classList.contains('lintje-time-input__option')).toBe(true)
      await userEvent.keyboard('{Enter}')
      return () => time.shadowRoot!.querySelector('.lintje-time-input__control')
    },
  },
  {
    name: 'lintje-date-range :: "Toepassen" closes the calendar and hands its focus to the field',
    run: async () => {
      const range = await mount<HTMLElement>('lintje-date-range', {
        label: 'Periode',
        range: { from: '02-03-2026', to: '13-03-2026' },
      })
      const field = range.shadowRoot!.querySelector<HTMLElement>('.lintje-date-range__field')!
      field.focus()
      await userEvent.keyboard('{Enter}')
      const apply = (): HTMLElement | null =>
        button(range.shadowRoot!.querySelectorAll('.lintje-date-range__actions lintje-button')[1])
      await expect.poll(apply).toBeTruthy()
      apply()!.focus()
      await userEvent.keyboard('{Enter}')
      return () => field
    },
  },
  {
    name: 'lintje-translator :: "Tekst wissen" goes with the text and hands its focus to the field',
    run: async () => {
      const translator = await mount<HTMLElement & { value: string }>('lintje-translator', {
        value: 'Goedemorgen',
      })
      const clear = (): HTMLElement | null =>
        button(translator.shadowRoot!.querySelector('.lintje-translator__clear'))
      await expect.poll(clear).toBeTruthy()
      clear()!.focus()
      await userEvent.keyboard('{Enter}')
      return () => inside(translator.shadowRoot!.querySelector('lintje-textarea'), 'textarea')
    },
  },
  ...(
    [
      ['lintje-select', 'select'],
      ['lintje-segmented', '.lintje-segmented__option'],
      ['lintje-toggle', '.lintje-choice__input'],
      ['lintje-text-input', 'input'],
      ['lintje-textarea', 'textarea'],
    ] as const
  ).map(([tag, control]): Row => ({
    name: `${tag} :: the reset link, gone when the host resets, hands its focus to the control`,
    run: async () => {
      const field = await mount<HTMLElement & { modified: boolean }>(tag, {
        label: 'Periode',
        options: [
          { value: 'dag', label: 'Dag' },
          { value: 'week', label: 'Week' },
        ],
        value: 'week',
        resetLabel: 'Terugzetten naar Dag',
        modified: true,
      })
      field.addEventListener('lintje-reset', () => (field.modified = false))
      const reset = (): HTMLElement | null => inside(field, '.lintje-field__reset')
      await drawn(reset)
      reset()!.focus()
      await userEvent.keyboard('{Enter}')
      await expect.poll(reset).toBeNull()
      return () => inside(field, control)
    },
  })),
]

/* --- Rows that go: repeater, activity log, job list, notifications -------- */

/** A host as a page has it: it removes the row the repeater asks for. */
async function repeater(count: number): Promise<HTMLElement> {
  const element = document.createElement('lintje-repeater')
  Object.assign(element, { legend: 'Betrokkenen', itemLabel: 'Betrokkene' })
  for (let index = 0; index < count; index++) {
    const row = document.createElement('lintje-repeater-row')
    row.innerHTML = `<input aria-label="Naam ${index + 1}" />`
    element.append(row)
  }
  element.addEventListener('lintje-row-remove', (event) => {
    element.children[(event as CustomEvent<{ index: number }>).detail.index]?.remove()
  })
  document.body.append(element)
  await (element as Updating).updateComplete
  return element
}

const repeaterRemove = (row: Element | null | undefined): HTMLElement | null =>
  inside(row, 'lintje-icon-button', 'button')

/** A history, the newest first: what the activity log was. */
const HISTORY = Array.from({ length: 14 }, (_, index) => ({
  who: index % 2 ? 'A. de Vries' : 'M. Jansen',
  title: `rondde stap ${14 - index} af`,
  when: `${28 - index} maart`,
  at: `2026-03-${String(28 - index).padStart(2, '0')}`,
}))

/** A job list with one failed job, the focus on its "Opnieuw". */
async function lastJobFocused(): Promise<HTMLElement & { jobs: unknown[] }> {
  const jobs = await mount<HTMLElement & { jobs: unknown[] }>('lintje-job-list', {
    jobs: [
      { id: 'j1', name: 'Rapport.docx', state: 'error', detail: 'Het bestand is beschadigd.' },
    ],
  })
  const action = (): HTMLElement | null =>
    button(inside(jobs.shadowRoot!.querySelector('lintje-list'), '.lintje-list__row lintje-button'))
  await expect.poll(action).toBeTruthy()
  action()!.focus()
  return jobs
}

const NOTIFICATIONS = [
  { id: 'n1', title: 'Nieuwe aanvraag', when: '10:12', unread: true },
  { id: 'n2', title: 'Besluit verstuurd', when: '09:40', unread: true },
]

const COLLECTION_ROWS: Row[] = [
  {
    name: 'lintje-repeater :: a removed row hands its focus to the remove button of the row above',
    run: async () => {
      const element = await repeater(3)
      await expect.poll(() => repeaterRemove(element.children[2])).toBeTruthy()
      repeaterRemove(element.children[2])!.focus()
      await userEvent.keyboard('{Enter}')
      return () => repeaterRemove(element.children[1])
    },
  },
  {
    name: 'lintje-repeater :: the only row removed hands its focus to the add button',
    run: async () => {
      const element = await repeater(1)
      await expect.poll(() => repeaterRemove(element.children[0])).toBeTruthy()
      repeaterRemove(element.children[0])!.focus()
      await userEvent.keyboard('{Enter}')
      return () => button(element.shadowRoot!.querySelector('.lintje-repeater__foot lintje-button'))
    },
  },
  {
    name: 'lintje-timeline :: a history\'s "Toon eerdere", gone with the last moments, hands its focus to the first new moment',
    run: async () => {
      const timeline = await mount<HTMLElement>('lintje-timeline', {
        moments: HISTORY,
        limit: 10,
        step: 10,
      })
      const more = (): HTMLElement | null =>
        button(timeline.shadowRoot!.querySelector('.lintje-timeline__more'))
      await expect.poll(more).toBeTruthy()
      more()!.focus()
      await userEvent.keyboard('{Enter}')
      return () => timeline.shadowRoot!.querySelector('[data-index="10"]')
    },
  },
  {
    name: 'lintje-timeline :: a history\'s "Toon eerdere" that stays keeps its focus',
    run: async () => {
      const timeline = await mount<HTMLElement>('lintje-timeline', {
        moments: [
          ...HISTORY,
          ...HISTORY.map((moment) => ({ ...moment, at: moment.at.replace('03', '02') })),
        ],
        limit: 10,
        step: 10,
      })
      const more = (): HTMLElement | null =>
        button(timeline.shadowRoot!.querySelector('.lintje-timeline__more'))
      await expect.poll(more).toBeTruthy()
      const kept = more()!
      kept.focus()
      await userEvent.keyboard('{Enter}')
      await expect
        .poll(() => timeline.shadowRoot!.querySelectorAll('.lintje-timeline__row--moment').length)
        .toBe(20)
      return () => kept
    },
  },
  {
    name: 'lintje-timeline :: "Toon eerdere", gone with the earlier moments, hands its focus to the first moment',
    run: async () => {
      const timeline = await mount<HTMLElement>('lintje-timeline', {
        limit: 2,
        moments: ['2019', '2021', '2023', '2025'].map((year) => ({
          when: year,
          title: `In ${year}`,
        })),
      })
      const more = (): HTMLElement | null =>
        button(timeline.shadowRoot!.querySelector('.lintje-timeline__more'))
      await expect.poll(more).toBeTruthy()
      more()!.focus()
      await userEvent.keyboard('{Enter}')
      return () => timeline.shadowRoot!.querySelector('.lintje-timeline__row--moment')
    },
  },
  {
    name: 'lintje-job-list :: the last job gone hands its focus to the status region',
    run: async () => {
      const jobs = await lastJobFocused()
      jobs.jobs = []
      return () => jobs.shadowRoot!.querySelector('[role="status"]')
    },
  },
  {
    name: 'lintje-job-list :: the last job gone, "lintje-jobs-empty" cancelled, hands its focus to the host\'s target',
    run: async () => {
      const jobs = await lastJobFocused()
      const start = document.createElement('button')
      start.textContent = 'Nieuwe export'
      document.body.append(start)
      jobs.addEventListener('lintje-jobs-empty', (event) => {
        event.preventDefault()
        start.focus()
      })
      jobs.jobs = []
      return () => start
    },
  },
  {
    name: 'lintje-notifications :: "Alles gelezen", gone at nought unread, hands its focus to the first item',
    run: async () => {
      const bell = await mount<HTMLElement & { items: typeof NOTIFICATIONS }>(
        'lintje-notifications',
        {
          items: NOTIFICATIONS,
          open: true,
        },
      )
      bell.addEventListener('lintje-notifications-read', () => {
        bell.items = bell.items.map((item) => ({ ...item, unread: false }))
      })
      const read = (): HTMLElement | null => inside(bell, '.lintje-notifications__read')
      await expect.poll(read).toBeTruthy()
      read()!.focus()
      await userEvent.keyboard('{Enter}')
      return () => inside(bell, '.lintje-notifications__title')
    },
  },
]

/* --- Messages: toast, announcement, conflict alert ------------------------- */

const MESSAGE_ROWS: Row[] = [
  {
    name: 'lintje-toast :: closed with the focus inside, it hands the focus back to where it was',
    run: async () => {
      const before = Object.assign(document.createElement('button'), { textContent: 'Opslaan' })
      document.body.append(before)
      before.focus()
      const toast = await mount<HTMLElement>('lintje-toast', {
        kind: 'error',
        textContent: 'Opslaan is mislukt.',
      })
      const close = (): HTMLElement | null => inside(toast, '.lintje-toast__close')
      await expect.poll(close).toBeTruthy()
      close()!.focus()
      await userEvent.keyboard('{Enter}')
      return () => before
    },
  },
  {
    name: 'lintje-toast :: closed with Escape from inside, it hands the focus back to where it was',
    run: async () => {
      const before = Object.assign(document.createElement('button'), { textContent: 'Opslaan' })
      document.body.append(before)
      before.focus()
      const toast = await mount<HTMLElement>('lintje-toast', {
        kind: 'error',
        textContent: 'Opslaan is mislukt.',
      })
      const close = (): HTMLElement | null => inside(toast, '.lintje-toast__close')
      await expect.poll(close).toBeTruthy()
      close()!.focus()
      await userEvent.keyboard('{Escape}')
      return () => before
    },
  },
  {
    name: 'lintje-toast :: closed with the focus inside and nowhere to go back to, it hands the focus to <main>',
    run: async () => {
      const main = Object.assign(document.createElement('main'), { tabIndex: -1 })
      document.body.append(main)
      const toast = document.createElement('lintje-toast')
      Object.assign(toast, { kind: 'error', textContent: 'Opslaan is mislukt.' })
      main.append(toast)
      await (toast as Updating).updateComplete
      const close = (): HTMLElement | null => inside(toast, '.lintje-toast__close')
      await expect.poll(close).toBeTruthy()
      close()!.focus()
      await userEvent.keyboard('{Enter}')
      return () => main
    },
  },
  {
    name: 'lintje-announcement :: closed, it hands its focus to the next stop on the page',
    run: async () => {
      const announcement = await mount<HTMLElement>('lintje-announcement', {
        data: { kind: 'info', title: 'Onderhoud vanavond', dismissible: true },
      })
      const after = Object.assign(document.createElement('button'), { textContent: 'Verder' })
      document.body.append(after)
      const close = (): HTMLElement | null => inside(announcement, '.lintje-announcement__close')
      await expect.poll(close).toBeTruthy()
      close()!.focus()
      await userEvent.keyboard('{Enter}')
      await expect.poll(close).toBeNull()
      return () => after
    },
  },
  {
    name: 'lintje-announcement :: closed with nothing after it, it hands its focus to the stop before',
    run: async () => {
      const before = Object.assign(document.createElement('button'), { textContent: 'Terug' })
      document.body.append(before)
      const announcement = await mount<HTMLElement>('lintje-announcement', {
        data: { kind: 'info', title: 'Onderhoud vanavond', dismissible: true },
      })
      const close = (): HTMLElement | null => inside(announcement, '.lintje-announcement__close')
      await expect.poll(close).toBeTruthy()
      close()!.focus()
      await userEvent.keyboard('{Enter}')
      await expect.poll(close).toBeNull()
      return () => before
    },
  },
  {
    name: 'lintje-conflict-alert :: the chosen version, busy, keeps its focus',
    run: async () => {
      const alert = await mount<HTMLElement & { busy: string }>('lintje-conflict-alert', {
        who: 'M. Jansen',
        when: '10:40',
      })
      alert.addEventListener('lintje-conflict-keep-mine', () => (alert.busy = 'mine'))
      const mine = (): HTMLElement | null =>
        button(alert.shadowRoot!.querySelectorAll('lintje-button')[1])
      await drawn(mine)
      const kept = mine()!
      kept.focus()
      await userEvent.keyboard('{Enter}')
      await expect.poll(() => kept.getAttribute('aria-busy')).toBe('true')
      return () => kept
    },
  },
  {
    name: 'lintje-conflict-alert :: "Verschillen bekijken", disabled while a version saves, keeps its focus',
    run: async () => {
      const alert = await mount<HTMLElement & { busy: string }>('lintje-conflict-alert', {
        who: 'M. Jansen',
      })
      const compare = (): HTMLElement | null =>
        button(alert.shadowRoot!.querySelector('lintje-button'))
      await drawn(compare)
      const kept = compare()!
      kept.focus()
      alert.busy = 'theirs'
      await expect.poll(() => kept.getAttribute('aria-disabled')).toBe('true')
      return () => kept
    },
  },
]

/* --- Streams and conversation ---------------------------------------------- */

type Stream = HTMLElement & { state: string; text: string }

/** "Stoppen" with the focus, while the text streams in. */
async function streaming(): Promise<Stream> {
  const stream = await mount<Stream>('lintje-streaming-text', {
    text: 'De aanvraag is',
    state: 'streaming',
  })
  const stop = (): HTMLElement | null =>
    button(stream.shadowRoot!.querySelector('.lintje-streaming-text__stop'))
  await expect.poll(stop).toBeTruthy()
  stop()!.focus()
  return stream
}

const streamRetry = (stream: Stream): HTMLElement | null =>
  button(stream.shadowRoot!.querySelector('.lintje-streaming-text__retry'))

type Composer = HTMLElement & { busy: boolean; text: string }
const composerField = (composer: Element | null): HTMLElement | null =>
  inside(composer, '.lintje-chat-composer__input')

async function chatComposer(): Promise<Composer> {
  // The first `busy` the composer gets is its start, not a change.
  return mount<Composer>('lintje-chat-composer', { busy: false, text: 'Hoeveel aanvragen?' })
}

/* --- lintje-chat-questions ------------------------------------------------ */

const ASKED = {
  questions: [
    {
      id: 'periode',
      label: 'Periode',
      text: 'Welke periode bedoel je?',
      kind: 'one' as const,
      options: [
        { value: '2025', label: 'Heel 2025', description: '1 januari tot en met 31 december 2025' },
        { value: '12m', label: 'Afgelopen 12 maanden' },
      ],
    },
    {
      id: 'provincies',
      label: 'Provincies',
      text: 'Welke provincies tel ik mee?',
      kind: 'many' as const,
      options: [
        { value: 'ut', label: 'Utrecht' },
        { value: 'gld', label: 'Gelderland' },
      ],
    },
  ],
}

type Questions = HTMLElement & { updateComplete: Promise<unknown> }

/** The first choice of the question on screen: a radio or a row's box. */
const firstChoice = (box: Element | null): HTMLElement | null =>
  inside(box, 'lintje-radio-group', 'input') ??
  inside(box, 'lintje-checkbox-group', 'lintje-checkbox', 'input')

const nextButton = (box: Element | null): HTMLElement | null =>
  button(inside(box, '.lintje-chat-questions__next'))

/** One `one` question without descriptions: the short form, whose tap sends. */
const ASKED_SHORT = {
  questions: [
    {
      id: 'periode',
      label: 'Periode',
      text: 'Welke periode bedoel je?',
      kind: 'one' as const,
      options: [
        { value: '12m', label: 'Afgelopen 12 maanden' },
        { value: '2025', label: 'Heel 2025' },
      ],
    },
  ],
}

/**
 * A conversation whose last answer asks, with the focus in its question box; the reader typed
 * `draft` there while the answer came.
 */
async function askingChat(
  questions: object = ASKED,
  draft = '',
): Promise<HTMLElement & { data: unknown }> {
  const chat = await mount<HTMLElement & { data: unknown }>('lintje-chat', {
    data: {
      turns: [
        { id: 't1', message: { text: 'Hoeveel aanvragen?' }, answer: { state: 'streaming' } },
      ],
    },
  })
  const composer = inside(chat, 'lintje-chat-composer')
  await expect.poll(() => composerField(composer)).toBeTruthy()
  composerField(composer)!.focus()
  if (draft) await userEvent.keyboard(draft)
  chat.data = {
    turns: [
      {
        id: 't1',
        message: { text: 'Hoeveel aanvragen?' },
        answer: { state: 'needs-clarification', text: 'Welke periode?', questions },
      },
    ],
  }
  return chat
}

/** A host as a page has it: the reader's answer is a new turn, which ends the questions. */
function answers(chat: HTMLElement & { data: unknown }): void {
  chat.addEventListener('lintje-questions-answer', (event) => {
    chat.data = {
      turns: [
        ...((chat.data as { turns: unknown[] }).turns ?? []),
        { id: 't2', message: { text: (event as CustomEvent<{ text: string }>).detail.text } },
      ],
    }
  })
}

const chip = (box: Element | null, index = 0): HTMLElement | null =>
  (box?.shadowRoot?.querySelectorAll<HTMLElement>('.lintje-chat-questions__chip') ?? [])[index] ??
  null

const QUESTIONS_ROWS: Row[] = [
  {
    name: 'lintje-chat :: the questions, when they open, take the focus on their first choice',
    run: async () => {
      const chat = await askingChat()
      return () => firstChoice(inside(chat, 'lintje-chat-questions'))
    },
  },
  {
    name: 'lintje-chat :: the questions, arriving while the question box holds a draft, leave the focus there',
    run: async () => {
      const chat = await askingChat(ASKED, 'En per regio')
      const box = (): Element | null => inside(chat, 'lintje-chat-questions')
      await expect.poll(() => firstChoice(box())).toBeTruthy()
      // The status region says it instead: the words come a frame after the box.
      await expect
        .poll(() => box()?.shadowRoot?.querySelector('[role="status"]')?.textContent)
        .toBe('Assistent vraagt, vraag 1 van 2')
      await frames()
      return () => composerField(inside(chat, 'lintje-chat-composer'))
    },
  },
  {
    name: 'lintje-chat :: on a phone, the questions arriving while the question box holds a draft leave it open, with the focus',
    run: async () => {
      await phone()
      const chat = await askingChat(ASKED, 'En per regio')
      const box = (): Element | null => inside(chat, 'lintje-chat-questions')
      await expect.poll(() => firstChoice(box())).toBeTruthy()
      await frames(2)
      expect(inside(chat, '.lintje-chat-composer__expand')).toBeNull()
      return () => composerField(inside(chat, 'lintje-chat-composer'))
    },
  },
  {
    name: 'lintje-chat :: a choice in the short form hands the focus to the question box',
    run: async () => {
      const chat = await askingChat(ASKED_SHORT)
      const box = (): Element | null => inside(chat, 'lintje-chat-questions')
      await expect.poll(() => active() === chip(box())).toBe(true)
      answers(chat)
      await userEvent.keyboard('{Enter}')
      await expect.poll(box).toBeNull()
      return () => composerField(inside(chat, 'lintje-chat-composer'))
    },
  },
  {
    name: 'lintje-chat :: Versturen beside the short form’s own field hands the focus to the question box',
    run: async () => {
      const chat = await askingChat(ASKED_SHORT)
      const box = (): Element | null => inside(chat, 'lintje-chat-questions')
      await expect.poll(() => active() === chip(box())).toBe(true)
      answers(chat)
      chip(box(), 2)!.focus()
      await userEvent.keyboard('{Enter}')
      const field = (): HTMLElement | null =>
        inside(box(), '.lintje-chat-questions__own-field', 'input')
      await expect.poll(() => active() === field()).toBe(true)
      await userEvent.keyboard('Het eerste halfjaar')
      button(inside(box(), '.lintje-chat-questions__own-send'))!.focus()
      await userEvent.keyboard('{Enter}')
      await expect.poll(box).toBeNull()
      return () => composerField(inside(chat, 'lintje-chat-composer'))
    },
  },
  {
    name: 'lintje-chat-questions :: Volgende hands the focus to the next question’s first choice',
    run: async () => {
      const box = await mount<Questions>('lintje-chat-questions', { data: ASKED })
      await expect.poll(() => firstChoice(box)).toBeTruthy()
      firstChoice(box)!.click()
      await expect.poll(() => nextButton(box)).toBeTruthy()
      nextButton(box)!.focus()
      await userEvent.keyboard('{Enter}')
      await expect.poll(() => inside(box, 'lintje-checkbox-group')).toBeTruthy()
      return () => firstChoice(box)
    },
  },
  {
    name: 'lintje-chat-questions :: Vorige, gone on the first question, hands its focus to its choice',
    run: async () => {
      const box = await mount<Questions & { step: number }>('lintje-chat-questions', {
        data: ASKED,
      })
      await box.updateComplete
      box.step = 1
      const back = (): HTMLElement | null => button(inside(box, '.lintje-chat-questions__back'))
      await expect.poll(back).toBeTruthy()
      back()!.focus()
      await userEvent.keyboard('{Enter}')
      return () => firstChoice(box)
    },
  },
  {
    name: 'lintje-chat :: the questions, answered, hand the focus to the question box',
    run: async () => {
      const chat = await askingChat()
      const box = (): Element | null => inside(chat, 'lintje-chat-questions')
      await expect.poll(() => active() === firstChoice(box())).toBe(true)
      answers(chat)
      firstChoice(box())!.click()
      nextButton(box())!.click()
      await expect.poll(() => inside(box(), 'lintje-checkbox-group')).toBeTruthy()
      await expect.poll(() => firstChoice(box())).toBeTruthy()
      firstChoice(box())!.click()
      nextButton(box())!.focus()
      await userEvent.keyboard('{Enter}')
      return () => composerField(inside(chat, 'lintje-chat-composer'))
    },
  },
]

const CONVERSATION_ROWS: Row[] = [
  {
    name: 'lintje-streaming-text :: "Stoppen", gone when the stream ends, hands its focus to the text',
    run: async () => {
      const stream = await streaming()
      Object.assign(stream, { text: 'De aanvraag is goedgekeurd.', state: 'done' })
      return () => stream.shadowRoot!.querySelector('.lintje-streaming-text__box')
    },
  },
  ...(['waiting', 'streaming'] as const).map((state): Row => ({
    name: `lintje-streaming-text :: "Opnieuw proberen", gone while the text is ${state}, hands its focus to ${state === 'waiting' ? 'the box' : '"Stoppen"'}`,
    run: async () => {
      const stream = await streaming()
      stream.state = 'stopped'
      await expect
        .poll(() => streamRetry(stream) !== null && active() === streamRetry(stream))
        .toBe(true)
      // Every retry waits first; the box that waits has the focus until "Stoppen" stands there.
      stream.addEventListener('lintje-retry', () => (stream.state = 'waiting'))
      await userEvent.keyboard('{Enter}')
      const box = (): HTMLElement | null => inside(stream, '.lintje-streaming-text__box--waiting')
      if (state === 'waiting') return box
      await expect.poll(active).toBe(box())
      stream.state = 'streaming'
      return () => button(stream.shadowRoot!.querySelector('.lintje-streaming-text__stop'))
    },
  })),
  {
    name: 'lintje-streaming-text :: "Stoppen", pressed, leaves the focus in the field the reader went on to',
    run: async () => {
      const stream = await streaming()
      const field = document.createElement('input')
      document.body.append(field)
      await userEvent.keyboard('{Enter}')
      await userEvent.click(field)
      stream.state = 'stopped'
      await drawn(() => streamRetry(stream))
      await frames(2)
      return () => field
    },
  },
  {
    name: 'lintje-streaming-text :: "Stoppen", pressed, hands its focus to "Opnieuw"',
    run: async () => {
      const stream = await streaming()
      stream.addEventListener('lintje-stop', () => (stream.state = 'stopped'))
      await userEvent.keyboard('{Enter}')
      return () => streamRetry(stream)
    },
  },
  {
    name: 'lintje-streaming-text :: "Stoppen", gone when the stream breaks, hands its focus to "Opnieuw"',
    run: async () => {
      const stream = await streaming()
      stream.state = 'error'
      return () => streamRetry(stream)
    },
  },
  {
    name: 'lintje-chat-composer :: "Versturen", gone while the answer comes, hands its focus to the field',
    run: async () => {
      const element = await chatComposer()
      const send = (): HTMLElement | null =>
        inside(element, '.lintje-chat-composer__send', '.lintje-menu-button__main')
      await expect.poll(send).toBeTruthy()
      send()!.focus()
      element.busy = true
      return () => composerField(element)
    },
  },
  {
    name: 'lintje-chat-composer :: "Stoppen", gone when the answer is in, hands its focus to the field',
    run: async () => {
      const element = await chatComposer()
      element.busy = true
      const stop = (): HTMLElement | null => button(inside(element, '.lintje-chat-composer__stop'))
      await expect.poll(stop).toBeTruthy()
      stop()!.focus()
      element.busy = false
      return () => composerField(element)
    },
  },
  {
    name: 'lintje-chat-message :: "Vraag bewerken" hands its focus to the question’s field',
    run: async () => {
      const message = await mount<HTMLElement>('lintje-chat-message', {
        text: 'Hoeveel aanvragen kwamen er in maart binnen?',
        editable: true,
      })
      const edit = (): HTMLElement | null => button(inside(message, '.lintje-chat-message__edit'))
      await expect.poll(edit).toBeTruthy()
      edit()!.focus()
      await userEvent.keyboard('{Enter}')
      return () => composerField(inside(message, 'lintje-chat-composer'))
    },
  },
  {
    name: 'lintje-chat-message :: the edit, cancelled with Escape, hands its focus to "Vraag bewerken"',
    run: async () => {
      const message = await mount<HTMLElement>('lintje-chat-message', {
        text: 'Hoeveel aanvragen kwamen er in maart binnen?',
        editable: true,
      })
      const edit = (): HTMLElement | null => button(inside(message, '.lintje-chat-message__edit'))
      await expect.poll(edit).toBeTruthy()
      edit()!.focus()
      await userEvent.keyboard('{Enter}')
      await expect.poll(active).toBe(composerField(inside(message, 'lintje-chat-composer')))
      await userEvent.keyboard('{Escape}')
      return edit
    },
  },
  {
    name: 'lintje-chat-composer :: the send options, closed with Escape, hand their focus to their arrow',
    run: async () => {
      const element = await chatComposer()
      const toggle = (): HTMLElement | null =>
        inside(element, '.lintje-chat-composer__send', '.lintje-menu-button__trigger')
      await drawn(toggle)
      toggle()!.focus()
      await userEvent.keyboard('{Enter}')
      const options = (): HTMLElement | null => inside(element, '.lintje-chat-composer__options')
      await expect.poll(() => options() !== null && holdsFocus(options()!)).toBe(true)
      await userEvent.keyboard('{Escape}')
      return toggle
    },
  },
  {
    name: 'lintje-chat-answer :: a reason chosen, gone with the reasons, hands its focus to "Slecht antwoord"',
    run: async () => {
      const answer = await mount<HTMLElement>('lintje-chat-answer', {
        lead: 'Het zijn er 148.230.',
        text: 'Dat is meer dan vorige week.',
      })
      const down = (): HTMLElement | null => button(inside(answer, '[label="Slecht antwoord"]'))
      await drawn(down)
      down()!.focus()
      await userEvent.keyboard('{Enter}')
      const reason = (): HTMLElement | null =>
        button(inside(answer, '.lintje-chat-answer__reasons lintje-button'))
      await drawn(reason)
      reason()!.focus()
      await userEvent.keyboard('{Enter}')
      await expect.poll(() => inside(answer, '.lintje-chat-answer__reasons')).toBeNull()
      return down
    },
  },
]

/* --- Media ----------------------------------------------------------------- */

/** A silent 8-bit mono WAV: real media that loads without the network. */
function silence(seconds = 10): string {
  const rate = 8000
  const samples = rate * seconds
  const view = new DataView(new ArrayBuffer(44 + samples))
  const text = (at: number, value: string): void =>
    [...value].forEach((char, index) => view.setUint8(at + index, char.charCodeAt(0)))
  text(0, 'RIFF')
  view.setUint32(4, 36 + samples, true)
  text(8, 'WAVEfmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, rate, true)
  view.setUint32(28, rate, true)
  view.setUint16(32, 1, true)
  view.setUint16(34, 8, true)
  text(36, 'data')
  view.setUint32(40, samples, true)
  new Uint8Array(view.buffer, 44).fill(128)
  return URL.createObjectURL(new Blob([view.buffer], { type: 'audio/wav' }))
}

type Player = HTMLElement & { src: string }

async function player(tag: string): Promise<Player> {
  const element = await mount<Player>(tag, { name: 'Hoorzitting', src: silence() })
  element.style.width = '640px'
  const play = (): HTMLElement | null => inside(element, '.lintje-player__play')
  await expect.poll(() => play()?.getAttribute('aria-disabled'), { timeout: 5000 }).toBe(null)
  return element
}

/** A load that breaks, as the `<video>` or `<audio>` reports it. */
async function breakLoad(element: Player): Promise<HTMLElement> {
  element.shadowRoot!.querySelector('video, audio')!.dispatchEvent(new Event('error'))
  const retry = (): HTMLElement | null =>
    inside(element, '.lintje-video-player__retry') ??
    button(inside(element, '.lintje-audio-player__alert lintje-button'))
  await expect.poll(retry).toBeTruthy()
  // The audio player's button sits in the slot of an announcement, drawn a frame after it.
  await drawn(retry)
  return retry()!
}

const MEDIA_ROWS: Row[] = [
  {
    name: 'lintje-video-player :: the big play button, gone once it plays, hands its focus to the play button',
    run: async () => {
      const video = await player('lintje-video-player')
      inside(video, '.lintje-video-player__big-play')!.focus()
      await userEvent.keyboard('{Enter}')
      return () => inside(video, '.lintje-player__play')
    },
  },
  {
    name: 'lintje-video-player :: "Opnieuw proberen", gone with the failure, hands its focus to the play button',
    run: async () => {
      const video = await player('lintje-video-player')
      ;(await breakLoad(video)).focus()
      await userEvent.keyboard('{Enter}')
      return () => inside(video, '.lintje-video-player__big-play')
    },
  },
  {
    name: 'lintje-audio-player :: "Opnieuw proberen", gone with the failure, hands its focus to the play button',
    run: async () => {
      const audio = await player('lintje-audio-player')
      ;(await breakLoad(audio)).focus()
      await userEvent.keyboard('{Enter}')
      return () => inside(audio, '.lintje-player__play')
    },
  },
]

/* --- Redrawn in place: sortable list, table cells and panels, charts ------- */

const grip = (sortable: Element, id: string): HTMLElement | null =>
  sortable.shadowRoot!.querySelector<HTMLElement>(`.lintje-sortable-list__grip[data-id="${id}"]`)

/** A lifted row, by the keyboard; `opens` gives every row content, the first one open. */
async function lifted(opens = false): Promise<HTMLElement> {
  const items = [
    { id: 'a', label: 'Aanvragen' },
    { id: 'b', label: 'Besluiten' },
    { id: 'c', label: 'Bezwaren' },
  ]
  const sortable = await mount<HTMLElement>('lintje-sortable-list', {
    label: 'Volgorde',
    items: opens
      ? items.map((item, index) => ({ ...item, content: item.id, open: index === 0 }))
      : items,
  })
  grip(sortable, 'a')!.focus()
  await userEvent.keyboard(' ')
  return sortable
}

const EDITABLE: DataTableData = {
  caption: 'Loketten',
  rowKey: 'name',
  columns: [
    { key: 'name', header: 'Loket' },
    { key: 'requests', header: 'Aanvragen', editor: { kind: 'number' } },
  ],
  rows: [
    { name: 'Utrecht', requests: 12 },
    { name: 'Zwolle', requests: 8 },
  ],
}

/** The "Aanvragen" cell of a row; a cell's key is its row and column, apart by U+001F. */
const cell = (table: Element, id: string): HTMLElement | null =>
  [...table.shadowRoot!.querySelectorAll<HTMLElement>('.lintje-data-table__full [data-cell]')].find(
    (candidate) => candidate.dataset.cell === `${id}\u001frequests`,
  ) ?? null

/** The cell's field, opened from the keyboard. */
async function editing(id: string): Promise<TableElement> {
  const table = await mount<TableElement>('lintje-data-table', { data: EDITABLE })
  cell(table, id)!.focus()
  await userEvent.keyboard('{Enter}')
  await expect.poll(() => active()?.classList.contains('lintje-data-table__editor')).toBe(true)
  return table
}

/** The funnel's panel, opened from the keyboard, with the focus on one of its two buttons. */
async function filterPanel(which: 0 | 1): Promise<TableElement> {
  const table = await mount<TableElement>('lintje-data-table', {
    data: { ...FILTERED, filters: {} },
  })
  tablePart(table, '.lintje-data-table__funnel[data-column="name"]')!.focus()
  await userEvent.keyboard('{Enter}')
  const control = (): HTMLElement | null =>
    button(
      table.shadowRoot!.querySelectorAll('.lintje-data-table__filter-actions lintje-button')[which],
    )
  await drawn(control)
  control()!.focus()
  return table
}

type ChartElement = HTMLElement & { data: Record<string, unknown> }

const SLICES = [
  { label: 'Noord', value: 12, id: 'noord', href: '/p?r=noord' },
  { label: 'Zuid', value: 8, id: 'zuid', href: '/p?r=zuid' },
]

/** The chosen slice, focused; the host answers its clear with `answer`. */
async function chosenSlice(
  answer: (data: Record<string, unknown>) => Record<string, unknown>,
): Promise<ChartElement> {
  const data = {
    title: 'Aanvragen per regio',
    description: 'Noord 12, Zuid 8.',
    chart: { kind: 'pie', segments: SLICES },
    selectedId: 'noord',
    clearHref: '/p',
  }
  const tile = await mount<ChartElement>('lintje-chart', { data })
  // The host answers the clear itself, so the tile does not go to `clearHref`.
  tile.addEventListener('lintje-mark-select', (event) => {
    event.preventDefault()
    if ((event as CustomEvent<{ id: string | null }>).detail.id === null) tile.data = answer(data)
  })
  const mark = (): HTMLElement | null =>
    tile.shadowRoot!.querySelector<HTMLElement>('[data-mark-id="noord"]')
  await drawn(mark)
  mark()!.focus()
  await userEvent.keyboard('{Enter}')
  return tile
}

/** A tile whose host keeps the choice as a page does: it answers a choice and a clear itself. */
async function hostedChart(
  chart: Record<string, unknown>,
  selectedId: string | null,
  onPhone = false,
): Promise<ChartElement> {
  const tile = await mount<ChartElement>('lintje-chart', {
    data: { title: 'Aanvragen', description: 'Een grafiek.', chart, selectedId, clearHref: '/p' },
  })
  if (onPhone) await phone()
  tile.addEventListener('lintje-mark-select', (event) => {
    event.preventDefault()
    tile.data = {
      ...tile.data,
      selectedId: (event as CustomEvent<{ id: string | null }>).detail.id,
    }
  })
  return tile
}

const chartPart = (tile: ChartElement, selector: string, index = 0): HTMLElement | null =>
  tile.shadowRoot!.querySelectorAll<HTMLElement>(selector)[index] ?? null

/** "Afgewezen" is a row under both sources on a phone; every node opens its page. */
const HOSTED_SANKEY = {
  kind: 'sankey',
  steps: [
    { label: 'Ingediend', nodes: [{ id: 'in', label: 'Aanvragen', href: '/p?k=in' }] },
    {
      label: 'Volledigheid',
      nodes: [
        { id: 'compleet', label: 'Compleet', href: '/p?k=compleet' },
        { id: 'onvolledig', label: 'Onvolledig', href: '/p?k=onvolledig' },
      ],
    },
    {
      label: 'Uitkomst',
      nodes: [
        { id: 'toegekend', label: 'Toegekend', href: '/p?k=toegekend' },
        { id: 'afgewezen', label: 'Afgewezen', href: '/p?k=afgewezen' },
      ],
    },
  ],
  flows: [
    { from: 'in', to: 'compleet', value: 70 },
    { from: 'in', to: 'onvolledig', value: 30 },
    { from: 'compleet', to: 'toegekend', value: 50 },
    { from: 'compleet', to: 'afgewezen', value: 20 },
    { from: 'onvolledig', to: 'toegekend', value: 5 },
    { from: 'onvolledig', to: 'afgewezen', value: 25 },
  ],
}

const HOSTED_TREEMAP = {
  kind: 'treemap',
  parts: [
    { label: 'Noord', value: 12, id: 'noord', href: '/p?r=noord' },
    { label: 'Zuid', value: 8, id: 'zuid', href: '/p?r=zuid' },
  ],
}

const DUMBBELL = {
  kind: 'dumbbell',
  fromLabel: '2024',
  toLabel: '2026',
  rows: [
    { label: 'Noord', from: 6.8, to: 7.3, id: 'noord', href: '/p?r=noord' },
    { label: 'Zuid', from: 7.4, to: 7.1, id: 'zuid', href: '/p?r=zuid' },
  ],
}

const POINTS = [
  { id: 'utr', label: 'Loket Utrecht', value: 12, lon: 5.12, lat: 52.09, href: '/m?loket=utr' },
  { id: 'zwo', label: 'Loket Zwolle', value: 8, lon: 6.09, lat: 52.51, href: '/m?loket=zwo' },
]

const REDRAWN_ROWS: Row[] = [
  {
    name: 'lintje-sortable-list :: a lifted row moved with the arrows keeps the focus on its grip',
    run: async () => {
      const sortable = await lifted()
      await userEvent.keyboard('{ArrowDown}')
      return () => grip(sortable, 'a')
    },
  },
  {
    name: 'lintje-sortable-list :: a lifted row put back with Escape keeps the focus on its grip',
    run: async () => {
      const sortable = await lifted()
      await userEvent.keyboard('{ArrowDown}{Escape}')
      return () => grip(sortable, 'a')
    },
  },
  {
    name: 'lintje-sortable-list :: an open row, folded as it is lifted, moved and put down keeps the focus on its grip',
    run: async () => {
      const sortable = await lifted(true)
      await userEvent.keyboard('{ArrowDown} ')
      return () => grip(sortable, 'a')
    },
  },
  {
    name: 'lintje-sortable-list :: an open row, folded as it is lifted and put back with Escape keeps the focus on its grip',
    run: async () => {
      const sortable = await lifted(true)
      await userEvent.keyboard('{ArrowDown}{Escape}')
      return () => grip(sortable, 'a')
    },
  },
  {
    name: 'lintje-data-table :: a cell’s field, closed with Escape, hands its focus to the cell',
    run: async () => {
      const table = await editing('Zwolle')
      await userEvent.keyboard('{Escape}')
      return () => cell(table, 'Zwolle')
    },
  },
  {
    name: 'lintje-data-table :: a cell’s field, saved with Enter in the last row, hands its focus to the cell',
    run: async () => {
      const table = await editing('Zwolle')
      await userEvent.keyboard('9{Enter}')
      return () => cell(table, 'Zwolle')
    },
  },
  {
    name: 'lintje-data-table :: a column filter’s "Toepassen" hands its focus to the funnel',
    run: async () => {
      const table = await filterPanel(1)
      await userEvent.keyboard('{Enter}')
      return () => tablePart(table, '.lintje-data-table__funnel[data-column="name"]')
    },
  },
  {
    name: 'lintje-data-table :: a column filter’s "Wissen" hands its focus to the funnel',
    run: async () => {
      const table = await filterPanel(0)
      await userEvent.keyboard('{Enter}')
      return () => tablePart(table, '.lintje-data-table__funnel[data-column="name"]')
    },
  },
  {
    name: 'lintje-chart :: the chosen mark, cleared, keeps the focus on that mark',
    run: async () => {
      const tile = await chosenSlice((data) => ({ ...data, selectedId: null }))
      return () => tile.shadowRoot!.querySelector('[data-mark-id="noord"]')
    },
  },
  {
    name: 'lintje-chart :: the chosen mark, cleared and gone, hands its focus to the drawing',
    run: async () => {
      const tile = await chosenSlice((data) => ({
        ...data,
        selectedId: null,
        chart: {
          kind: 'pie',
          segments: [
            { label: 'Noord', value: 12 },
            { label: 'Zuid', value: 8 },
          ],
        },
      }))
      return () => tile.shadowRoot!.querySelector('.lintje-pie-chart__svg')
    },
  },
  {
    name: 'lintje-chart :: a sankey’s row on a phone, cleared with Escape, keeps the focus on that row',
    run: async () => {
      const tile = await hostedChart(HOSTED_SANKEY, 'afgewezen', true)
      // The second "Afgewezen": the row under "Onvolledig".
      const row = () => chartPart(tile, '.lintje-sankey__row-mark[data-mark-id="afgewezen"]', 1)
      await drawn(row)
      row()!.focus()
      await userEvent.keyboard('{Escape}')
      return row
    },
  },
  {
    name: 'lintje-chart :: a treemap’s part chosen on the drawing, cleared with Enter, keeps the focus on the drawing',
    run: async () => {
      const tile = await hostedChart(HOSTED_TREEMAP, null)
      const drawing = () => chartPart(tile, '.lintje-treemap__svg')
      await drawn(drawing)
      drawing()!.focus()
      // Home puts the keys on the largest part, Enter chooses it, Enter again clears it.
      await userEvent.keyboard('{Home}{Enter}')
      await expect.poll(() => tile.data.selectedId).toBe('noord')
      await userEvent.keyboard('{Enter}')
      await expect.poll(() => tile.data.selectedId).toBe(null)
      return drawing
    },
  },
  {
    name: 'lintje-chart :: a treemap’s part chosen on a phone, cleared, keeps the focus on its row',
    run: async () => {
      const tile = await hostedChart(HOSTED_TREEMAP, 'noord', true)
      const part = () => chartPart(tile, '.lintje-treemap__part--button')
      await drawn(part)
      part()!.focus()
      await userEvent.keyboard('{Enter}')
      return part
    },
  },
  {
    name: 'lintje-chart :: a dumbbell’s chosen row, cleared, keeps the focus on that row',
    run: async () => {
      const tile = await hostedChart(DUMBBELL, 'zuid')
      const row = () => chartPart(tile, '[data-mark-id="zuid"]')
      await drawn(row)
      row()!.focus()
      await userEvent.keyboard('{Enter}')
      return row
    },
  },
  {
    name: 'lintje-map :: the selection’s "Selectie opheffen" hands its focus to the chosen mark',
    run: async () => {
      const tile = await mount<HTMLElement & { data: unknown }>('lintje-map', {
        data: {
          variant: 'points',
          geo: 'netherlands',
          values: POINTS,
          unit: 'aanvragen',
          description: 'Loketten in Nederland.',
          selectedId: 'zwo',
        },
      })
      const close = (): HTMLElement | null =>
        tile.shadowRoot!.querySelector<HTMLElement>('.lintje-map-chart__selection-close')
      await drawn(close)
      // The marks come a frame after the panel: the map draws once its box is measured.
      await drawn(() => tile.shadowRoot!.querySelector('[data-mark-id="zwo"]'))
      close()!.focus()
      await userEvent.keyboard('{Enter}')
      return () => tile.shadowRoot!.querySelector('[data-mark-id="zwo"]')
    },
  },
]

/* --- Views: chat, filter zone, form ---------------------------------------- */

const TURN = { id: 't1', message: { text: 'Hoeveel aanvragen kwamen er binnen?', time: '10:12' } }

type Zone = HTMLElement & { open: boolean; modified: number }

/** A host as a page has it: it holds `open` and `modified`, and answers both events. */
async function zone(open: boolean, modified: number): Promise<Zone> {
  const element = document.createElement('lintje-filter-zone') as Zone
  Object.assign(element, { total: 3, modified, open, stick: 'fixed', sentence: [] })
  element.innerHTML = '<label>Regio <select><option>Alle</option></select></label>'
  element.addEventListener('lintje-zone-open-change', (event) => {
    element.open = (event as CustomEvent<{ open: boolean }>).detail.open
  })
  element.addEventListener('lintje-filters-reset', () => (element.modified = 0))
  document.body.append(element)
  await (element as unknown as Updating).updateComplete
  return element
}

const zoneToggle = (element: Zone): HTMLElement | null => inside(element, '.lintje-filter-toggle')

/** Presses a control of the zone's row from the keyboard. */
async function pressInZone(element: Zone, selector: string): Promise<void> {
  const control = (): HTMLElement | null => inside(element, selector)
  await drawn(control)
  control()!.focus()
  await userEvent.keyboard('{Enter}')
}

const VIEW_ROWS: Row[] = [
  {
    name: 'lintje-chat :: "Vraag bewerken", gone when an answer starts, hands its focus to the question box',
    run: async () => {
      const chat = await mount<HTMLElement & { data: unknown }>('lintje-chat', {
        data: { turns: [TURN] },
      })
      const edit = (): HTMLElement | null =>
        button(inside(chat, 'lintje-chat-message', '.lintje-chat-message__edit'))
      await drawn(edit)
      edit()!.focus()
      chat.data = {
        turns: [{ ...TURN, answer: { state: 'streaming', status: 'Cijfers ophalen' } }],
      }
      return () => composerField(inside(chat, '.lintje-chat__composer'))
    },
  },
  {
    name: 'lintje-chat :: "Naar nieuwste", gone at the end, hands its focus to the question box',
    run: async () => {
      const box = document.createElement('div')
      box.style.cssText = 'height: 400px; overflow: auto'
      document.body.append(box)
      const chat = document.createElement('lintje-chat') as HTMLElement & { data: unknown }
      chat.data = {
        turns: Array.from({ length: 6 }, (_, index) => ({
          id: `t${index}`,
          message: { text: `Vraag ${index + 1}` },
          answer: { state: 'ready', text: 'Een lang antwoord. '.repeat(30) },
        })),
      }
      box.append(chat)
      await (chat as unknown as Updating).updateComplete
      await expect.poll(() => box.scrollTop).toBeGreaterThan(0)
      // A conversation that still grows keeps its reader at the end: scroll up once it stands.
      await document.fonts.ready
      await frames(3)
      box.scrollTop = 0
      const latest = (): HTMLElement | null =>
        button(inside(chat, '.lintje-chat__latest lintje-button'))
      await drawn(latest)
      latest()!.focus()
      await userEvent.keyboard('{Enter}')
      return () => composerField(inside(chat, '.lintje-chat__composer'))
    },
  },
  {
    name: 'lintje-filter-zone :: "Filters", opening the zone, keeps its focus',
    run: async () => {
      const element = await zone(false, 0)
      await pressInZone(element, '.lintje-filter-toggle')
      await expect.poll(() => zoneToggle(element)?.getAttribute('aria-expanded')).toBe('true')
      return () => zoneToggle(element)
    },
  },
  {
    name: 'lintje-filter-zone :: the sentence, pressed, hands its focus to "Filters"',
    run: async () => {
      const element = await zone(false, 0)
      await pressInZone(element, '.lintje-summary-bar__sentence')
      await expect.poll(() => element.open).toBe(true)
      return () => zoneToggle(element)
    },
  },
  {
    name: 'lintje-filter-zone :: "Standaard herstellen", gone with its count, hands its focus to the toggle',
    run: async () => {
      const element = await zone(true, 2)
      await pressInZone(element, '.lintje-filter-bar__reset')
      await expect.poll(() => element.modified).toBe(0)
      return () => zoneToggle(element)
    },
  },
  {
    name: 'lintje-filter-zone :: "Standaard herstellen" in the closed bar, gone with its count, hands its focus to the toggle',
    run: async () => {
      const element = await zone(false, 2)
      await pressInZone(element, '.lintje-summary-bar__reset')
      await expect.poll(() => element.modified).toBe(0)
      return () => zoneToggle(element)
    },
  },
  {
    name: 'lintje-form :: a field, disabled while the form saves, gets its focus back after',
    run: async () => {
      const form = document.createElement('lintje-form') as HTMLElement & { busy: boolean }
      form.innerHTML = '<lintje-text-input name="naam" label="Naam"></lintje-text-input>'
      document.body.append(form)
      await (form as unknown as Updating).updateComplete
      const field = (): HTMLElement | null =>
        inside(form.querySelector('lintje-text-input'), 'input')
      await drawn(field)
      field()!.focus()
      form.busy = true
      await expect.poll(() => (field() as HTMLInputElement | null)?.disabled).toBe(true)
      form.busy = false
      return field
    },
  },
  ...(
    [
      ['the add button', (element: Element) => element.shadowRoot!.querySelector('lintje-button')],
      [
        'the remove button of a row',
        (element: Element) =>
          element
            .querySelector('lintje-repeater-row')!
            .shadowRoot!.querySelector('lintje-icon-button'),
      ],
    ] as const
  ).map(([what, host]): Row => ({
    name: `lintje-form :: ${what} of a repeater, disabled while the form saves, gets its focus back after`,
    run: async () => {
      const form = document.createElement('lintje-form') as HTMLElement & { busy: boolean }
      const element = await repeater(2)
      form.append(element)
      document.body.append(form)
      await (form as unknown as Updating).updateComplete
      const control = (): HTMLElement | null => button(host(element))
      await drawn(control)
      control()!.focus()
      form.busy = true
      await expect.poll(() => (host(element) as { disabled?: boolean } | null)?.disabled).toBe(true)
      form.busy = false
      await expect
        .poll(() => (host(element) as { disabled?: boolean } | null)?.disabled)
        .toBe(false)
      return control
    },
  })),
]

/* --- lintje-sub-nav -------------------------------------------------------- */

/** The phone's list, opened from its button, with the focus on `selector` in it. */
async function subNavOpenOn(selector: string): Promise<HTMLElement> {
  const element = await mount<HTMLElement>('lintje-sub-nav', {
    label: 'Instellingen',
    groups: [
      {
        label: 'Soorten gesprek',
        items: [
          { label: 'Vergadering', href: '#vergadering', active: true },
          { label: 'Hoorzitting', href: '#hoorzitting' },
        ],
      },
    ],
    action: { label: 'Nieuw soort gesprek', value: 'nieuw' },
  })
  // The host routes the page itself, so the browser does not leave it.
  element.addEventListener('lintje-navigate', (event) => event.preventDefault())
  await phone()
  await drawn(() => subNavToggle(element))
  subNavToggle(element)!.focus()
  await userEvent.keyboard('{Enter}')
  const control = (): HTMLElement | null => inside(element, selector)
  await drawn(control)
  control()!.focus()
  return element
}

const subNavToggle = (element: Element): HTMLElement | null =>
  inside(element, '.lintje-sub-nav__toggle')

const SUB_NAV_ROWS: Row[] = [
  {
    name: 'lintje-sub-nav :: a page chosen in the phone’s list closes it and hands its focus to its button',
    run: async () => {
      const element = await subNavOpenOn('a[href="#hoorzitting"]')
      await userEvent.keyboard('{Enter}')
      return () => subNavToggle(element)
    },
  },
  {
    name: 'lintje-sub-nav :: the action chosen in the phone’s list closes it and hands its focus to its button',
    run: async () => {
      const element = await subNavOpenOn('.lintje-sub-nav__link--action')
      await userEvent.keyboard('{Enter}')
      return () => subNavToggle(element)
    },
  },
  {
    name: 'lintje-sub-nav :: the phone’s list, closed with Escape, hands its focus to its button',
    run: async () => {
      const element = await subNavOpenOn('a[href="#hoorzitting"]')
      await userEvent.keyboard('{Escape}')
      return () => subNavToggle(element)
    },
  },
]

/* --- lintje-person-group ---------------------------------------------------- */

/** The list of a row of people, opened from the keyboard, with the focus on its first name. */
async function peopleOpenOnName(): Promise<HTMLElement> {
  const element = await mount<HTMLElement>('lintje-person-group', {
    label: 'Meelezers',
    people: [
      { name: 'A. Bakker', initials: 'AB', href: '#ab' },
      { name: 'S. Yılmaz', initials: 'SY', href: '#sy' },
      { name: 'M. Jansen', initials: 'MJ' },
    ],
  })
  const toggle = (): HTMLElement | null => inside(element, '.lintje-person-group__button')
  await drawn(toggle)
  toggle()!.focus()
  await userEvent.keyboard('{Enter}')
  const name = (): HTMLElement | null => inside(element, 'lintje-person', 'a')
  await drawn(name)
  name()!.focus()
  return element
}

const PERSON_GROUP_ROWS: Row[] = [
  {
    name: 'lintje-person-group :: the list, closed with Escape from a name, hands its focus to its button',
    run: async () => {
      const element = await peopleOpenOnName()
      await userEvent.keyboard('{Escape}')
      await expect.poll(() => element.hasAttribute('open')).toBe(false)
      return () => inside(element, '.lintje-person-group__button')
    },
  },
]

/* --- The shell ------------------------------------------------------------- */

const NAVIGATION = [
  { label: 'Overzicht', href: '#overzicht', active: true },
  { label: 'Archief', href: '#archief' },
]

async function shell(data: Record<string, unknown>): Promise<HTMLElement> {
  const element = await mount<HTMLElement>('lintje-shell', {
    data: { name: 'Aanvragen', navigation: NAVIGATION, ...data },
  })
  element.innerHTML = '<p>Inhoud</p>'
  return element
}

/** The side layout's rail, expanded around the keyboard focus on `selector`. */
async function railWithFocusOn(
  data: Record<string, unknown>,
  selector: string,
): Promise<HTMLElement> {
  const element = await shell({ layout: 'side', menu: 'unpinned', ...data })
  const first = (): HTMLElement | null => inside(element, '.lintje-nav__list a')
  await drawn(first)
  first()!.focus()
  const control = (): HTMLElement | null => inside(element, selector)
  await drawn(control)
  control()!.focus()
  return element
}

const shareButton = (element: Element): HTMLElement | null => {
  const found = [
    ...element.shadowRoot!.querySelectorAll<HTMLElement>('.lintje-share__button'),
  ].find((candidate) => candidate.getClientRects().length > 0)
  return button(found) ?? found ?? null
}

/** "Delen" opened from the keyboard. */
async function sharing(): Promise<HTMLElement> {
  const element = await shell({ share: true })
  await drawn(() => shareButton(element))
  shareButton(element)!.focus()
  await userEvent.keyboard('{Enter}')
  await drawn(() => inside(element, '.lintje-share__phone'))
  return element
}

const SHELL_ROWS: Row[] = [
  {
    name: 'lintje-shell :: the rail’s pin, gone on Escape, hands its focus to the logo before it',
    run: async () => {
      const element = await railWithFocusOn({ home: '/' }, '.lintje-nav__pin')
      await userEvent.keyboard('{Escape}')
      return () => inside(element, '.lintje-nav__home')
    },
  },
  {
    name: 'lintje-shell :: the rail’s pin, gone on Escape with no logo link, hands its focus to the first menu item',
    run: async () => {
      const element = await railWithFocusOn({}, '.lintje-nav__pin')
      await userEvent.keyboard('{Escape}')
      return () => inside(element, '.lintje-nav__list a')
    },
  },
  {
    name: 'lintje-shell :: a row of the user menu in the rail’s foot, chosen, hands its focus to the foot',
    run: async () => {
      const element = await railWithFocusOn(
        {
          user: { name: 'M. Jansen', initials: 'MJ' },
          userMenu: [{ value: 'profiel', label: 'Mijn profiel' }],
        },
        '.lintje-nav__user-menu',
      )
      const foot = (): HTMLElement | null =>
        inside(element, '.lintje-nav__user-menu', '.lintje-user-menu__trigger')
      foot()!.focus()
      await userEvent.keyboard('{Enter}')
      // Opened from the keyboard, the focus is on the menu's first row.
      await expect.poll(() => active()?.textContent?.trim()).toBe('Mijn profiel')
      await userEvent.keyboard('{Enter}')
      return foot
    },
  },
  {
    name: 'lintje-shell :: "Open op mijn telefoon" hands its focus to "Terug" by the QR code',
    run: async () => {
      const element = await sharing()
      inside(element, '.lintje-share__phone')!.focus()
      await userEvent.keyboard('{Enter}')
      return () => inside(element, '.lintje-share__back')
    },
  },
  {
    name: 'lintje-shell :: "Terug" by the QR code hands its focus to "Open op mijn telefoon"',
    run: async () => {
      const element = await sharing()
      inside(element, '.lintje-share__phone')!.focus()
      await userEvent.keyboard('{Enter}')
      await drawn(() => inside(element, '.lintje-share__back'))
      inside(element, '.lintje-share__back')!.focus()
      await userEvent.keyboard('{Enter}')
      return () => inside(element, '.lintje-share__phone')
    },
  },
  {
    name: 'lintje-shell :: a done item of "Delen" closes it and hands its focus to "Delen"',
    run: async () => {
      const element = await sharing()
      // Copying asks the system's clipboard, which a test page may not have.
      vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
      const copy = inside(element, '.lintje-share__item')!
      copy.focus()
      await userEvent.keyboard('{Enter}')
      return () => shareButton(element)
    },
  },
  {
    name: 'lintje-shell :: the search of the name bar hands its focus to the phone’s search button',
    run: async () => {
      const element = await shell({ search: true })
      element.setAttribute('name-bar', '')
      const field = (): HTMLElement | null =>
        inside(element, '.lintje-namebar lintje-text-input', 'input')
      await drawn(field)
      field()!.focus()
      await phone()
      return () => inside(element, '.lintje-mobile-header [aria-label="Zoeken"]')
    },
  },
  {
    name: 'lintje-shell :: the search of the name bar hands its focus to its tab',
    run: async () => {
      const element = await shell({ search: true })
      for (const name of ['name-bar', 'mobile-tabs']) element.setAttribute(name, '')
      element.setAttribute('tab-parts', 'search menu')
      const field = (): HTMLElement | null =>
        inside(element, '.lintje-namebar lintje-text-input', 'input')
      await drawn(field)
      field()!.focus()
      await phone()
      return () => inside(element, '.lintje-tab-bar__tab--search')
    },
  },
  {
    name: 'lintje-shell :: the phone’s search button hands its focus to the search of the name bar',
    run: async () => {
      const element = await shell({ search: true })
      element.setAttribute('name-bar', '')
      await phone()
      const tool = (): HTMLElement | null =>
        inside(element, '.lintje-mobile-header [aria-label="Zoeken"]')
      await drawn(tool)
      tool()!.focus()
      await page.viewport(1440, 900)
      return () => inside(element, '.lintje-namebar lintje-text-input', 'input')
    },
  },
  {
    name: 'lintje-shell :: a page chosen in the phone’s menu closes it and hands its focus to the menu button',
    run: async () => {
      const element = await shell({})
      element.addEventListener('lintje-navigate', (event) => event.preventDefault())
      await phone()
      const menu = (): HTMLElement | null => inside(element, '.lintje-mobile-header__button--menu')
      await drawn(menu)
      menu()!.focus()
      await userEvent.keyboard('{Enter}')
      const item = (): HTMLElement | null =>
        inside(element, '.lintje-mobile-menu__item[href="#archief"]')
      await drawn(item)
      item()!.focus()
      await userEvent.keyboard('{Enter}')
      return menu
    },
  },
  {
    name: 'lintje-shell :: a submenu of the bar, closed with Escape, hands its focus to its entry',
    run: async () => {
      const element = await shell({
        navigation: [
          { label: 'Overzicht', href: '#overzicht', active: true },
          {
            label: 'Archief',
            links: [
              { label: 'Besluiten', href: '#besluiten' },
              { label: 'Bezwaren', href: '#bezwaren' },
            ],
          },
        ],
      })
      const entry = (): HTMLElement | null =>
        inside(element, '.lintje-navbar__entry--group:not(.lintje-navbar__entry--menu)')
      await drawn(entry)
      entry()!.focus()
      await userEvent.keyboard('{Enter}')
      const link = (): HTMLElement | null => inside(element, '.lintje-navbar__submenu a')
      await drawn(link)
      link()!.focus()
      await userEvent.keyboard('{Escape}')
      await expect.poll(() => inside(element, '.lintje-navbar__submenu')).toBeNull()
      return entry
    },
  },
]

/* --- lintje-graph ---------------------------------------------------------- */

type GraphTile = HTMLElement & { data: GraphData; updateComplete: Promise<unknown> }

/** A ministry with two services, a municipality behind one, and six people behind the other. */
function graphData(extra: Partial<GraphData> = {}): GraphData {
  const people = Array.from({ length: 6 }, (_, i) => ({
    id: `p${i}`,
    label: `Persoon ${i + 1}`,
    type: 'person',
  }))
  return {
    description: 'Een ministerie met twee diensten.',
    types: [
      { key: 'org', label: 'Organisatie', icon: 'gebouwen-basis-kantoorgebouw' },
      { key: 'person', label: 'Persoon', plural: 'Personen', icon: 'personen-genderneutraal' },
    ],
    nodes: [
      { id: 'min', label: 'Ministerie van Wonen', type: 'org' },
      { id: 'a', label: 'Dienst Subsidies', type: 'org' },
      { id: 'b', label: 'Rijksdienst Gegevens', type: 'org' },
      { id: 'c', label: 'Gemeente Deventer', type: 'org' },
      ...people,
    ],
    edges: [
      { from: 'min', to: 'a' },
      { from: 'min', to: 'b' },
      { from: 'b', to: 'c' },
      ...people.map((person) => ({ from: person.id, to: 'a' })),
    ],
    ...extra,
  }
}

const graphNode = (tile: GraphTile, id: string): HTMLElement | null =>
  tile.shadowRoot!.querySelector<HTMLElement>(`[data-node="${id}"]`)

const GRAPH_ROWS: Row[] = [
  {
    name: 'lintje-graph :: a node folded away by the host hands its focus to the node that folds it',
    run: async () => {
      const tile = await mount<GraphTile>('lintje-graph', { data: graphData() })
      await drawn(() => graphNode(tile, 'c'))
      graphNode(tile, 'c')!.focus()
      tile.data = graphData({ collapsed: ['b'] })
      return () => graphNode(tile, 'b')
    },
  },
  {
    name: 'lintje-graph :: a group opened from its counter hands its focus to its first member',
    run: async () => {
      const tile = await mount<GraphTile>('lintje-graph', { data: graphData() })
      const counter = () =>
        graphNode(tile, 'groep:a:person')?.nextElementSibling as HTMLElement | null
      await drawn(counter)
      counter()!.focus()
      await userEvent.keyboard('{Enter}')
      return () => graphNode(tile, 'p0')
    },
  },
  {
    name: 'lintje-graph :: a line that can no longer be chosen hands its focus to its node',
    run: async () => {
      const data = graphData()
      const withId = {
        ...data,
        edges: data.edges.map((item) => (item.to === 'b' ? { ...item, id: 'r' } : item)),
      }
      const tile = await mount<GraphTile>('lintje-graph', { data: withId })
      const line = () => tile.shadowRoot!.querySelector<HTMLElement>('[data-edge]')
      await drawn(line)
      line()!.focus()
      tile.data = data
      return () => graphNode(tile, 'min')
    },
  },
  {
    name: 'lintje-graph :: a node the host takes away hands its focus to the centre',
    run: async () => {
      const tile = await mount<GraphTile>('lintje-graph', { data: graphData() })
      await drawn(() => graphNode(tile, 'c'))
      graphNode(tile, 'c')!.focus()
      const data = graphData()
      tile.data = { ...data, nodes: data.nodes.filter((item) => item.id !== 'c') }
      return () => graphNode(tile, 'min')
    },
  },
]

/* --- What goes away with the focus on it, in the shell ---------------------------------- */

type ShellElement = HTMLElement & { data: Record<string, unknown> }

/** The shown one of the elements that match: each bar draws its own tools, one is hidden. */
function shown(element: Element, selector: string): HTMLElement | null {
  return (
    [...element.shadowRoot!.querySelectorAll<HTMLElement>(selector)].find(
      (candidate) => candidate.getClientRects().length > 0,
    ) ?? null
  )
}

/** An option of the panel "Weergave" that shows, by its word. */
function viewOption(element: Element, word: string): HTMLElement | null {
  const panel = shown(element, '.lintje-view__popover')
  return (
    [...(panel?.querySelectorAll<HTMLElement>('.lintje-toggle-group__option') ?? [])].find(
      (option) => option.textContent?.trim() === word,
    ) ?? null
  )
}

/**
 * "Weergave" opened from the keyboard, in a shell whose host answers a choice as a page does: it
 * sets the setting in `data` and carries it in the query of every link.
 */
async function viewing(data: Record<string, unknown>): Promise<ShellElement> {
  const element = (await shell({
    view: { mode: 'system', layoutChoice: true },
    navigation: [
      { label: 'Overzicht', href: '?mode=system#overzicht', active: true },
      { label: 'Archief', href: '?mode=system#archief' },
    ],
    ...data,
  })) as ShellElement
  element.addEventListener('lintje-view-change', (event) => {
    const change = (event as CustomEvent<{ mode?: string; layout?: string }>).detail
    const current = element.data as { view: Record<string, unknown> }
    const mode = change.mode ?? String(current.view.mode)
    element.data = {
      ...element.data,
      ...(change.layout ? { layout: change.layout } : {}),
      view: { ...current.view, mode },
      navigation: [
        { label: 'Overzicht', href: `?mode=${mode}#overzicht`, active: true },
        { label: 'Archief', href: `?mode=${mode}#archief` },
      ],
    }
  })
  // On a phone "Weergave" stands in the menu panel: open it first, as a reader does.
  if (window.innerWidth < 768) {
    const phoneShell = element as unknown as HTMLElement & {
      menuOpen: boolean
      updateComplete: Promise<unknown>
    }
    phoneShell.menuOpen = true
    await phoneShell.updateComplete
  }
  const tool = (): HTMLElement | null => {
    const found = shown(element, '.lintje-view__button')
    return button(found) ?? found
  }
  await drawn(tool)
  tool()!.focus()
  await userEvent.keyboard('{Enter}')
  await drawn(() => viewOption(element, 'Licht'))
  return element
}

/** The bar of the top layout, with its groups collapsed into "Menu" when `collapsed`. */
async function barWithGroup(collapsed: boolean): Promise<HTMLElement> {
  const groups = Array.from({ length: collapsed ? 8 : 1 }, (_, index) => ({
    label: `Afdeling ${index + 1} met een lange naam`,
    links: [
      { label: `Besluiten ${index + 1}`, href: `#besluiten-${index + 1}` },
      { label: `Bezwaren ${index + 1}`, href: `#bezwaren-${index + 1}` },
    ],
  }))
  const element = await shell({
    navigation: [{ label: 'Overzicht', href: '#overzicht', active: true }, ...groups],
  })
  // The host routes the page itself, so the browser does not leave it.
  element.addEventListener('lintje-navigate', (event) => event.preventDefault())
  return element
}

/* --- A focus on the tag itself ---------------------------------------------- */

const HOST_FOCUS_ROWS: Row[] = [
  {
    name: 'lintje-icon-button :: a focus on the tag goes to its button',
    run: async () => {
      const element = await mount<HTMLElement>('lintje-icon-button', {
        icon: 'functioneel-kruis',
        label: 'Sluiten',
      })
      element.focus()
      return () => button(element)
    },
  },
  ...[false, true].map((split): Row => ({
    name: `lintje-menu-button${split ? ' split' : ''} :: a focus on the tag goes to ${split ? 'its main half' : 'its trigger'}`,
    run: async () => {
      const element = await mount<HTMLElement>('lintje-menu-button', {
        label: 'Verzenden',
        split,
        items: [{ value: 'later', label: 'Later verzenden' }],
      })
      element.focus()
      return () =>
        inside(element, split ? '.lintje-menu-button__main' : '.lintje-menu-button__trigger')
    },
  })),
  ...[false, true].map((iconOnly): Row => ({
    name: `lintje-copy-button${iconOnly ? ' icon-only' : ''} :: a focus on the tag goes to its button`,
    run: async () => {
      const element = await mount<HTMLElement>('lintje-copy-button', { text: 'AB-1234', iconOnly })
      element.focus()
      return () =>
        iconOnly
          ? inside(element, '.lintje-copy-button__square')
          : button(inside(element, 'lintje-button'))
    },
  })),
  {
    name: 'lintje-date-stepper :: a focus on the tag goes to its date, not to the first arrow',
    run: async () => {
      const element = await mount<HTMLElement>('lintje-date-stepper', { value: '2026-10-04' })
      element.focus()
      return () => inside(element, '.lintje-date-stepper__date')
    },
  },
]

const SHELL_VIEW_ROWS: Row[] = [
  ...[1440, 390].map((width): Row => ({
    name: `lintje-shell :: "Weergave", choosing the other layout at ${width} px, stays open with the focus on the choice`,
    run: async () => {
      if (width === 390) await phone()
      const element = await viewing({ layout: 'side' })
      const top = (): HTMLElement | null => viewOption(element, 'Boven')
      await drawn(top)
      top()!.focus()
      await userEvent.keyboard('{Enter}')
      await expect.poll(() => element.getAttribute('layout')).toBe('top')
      await expect.poll(() => top()?.getAttribute('aria-pressed')).toBe('true')
      return top
    },
  })),
  {
    name: 'lintje-shell :: "Weergave" at 390 px, after the other layout, holds Tab in its new sheet and hands its focus to its tool on Escape',
    run: async () => {
      await phone()
      const element = await viewing({ layout: 'side' })
      const top = (): HTMLElement | null => viewOption(element, 'Boven')
      await drawn(top)
      top()!.focus()
      await userEvent.keyboard('{Enter}')
      await expect.poll(() => top()?.getAttribute('aria-pressed')).toBe('true')
      const sheet = (): HTMLElement | null => shown(element, '.lintje-view__popover')
      for (let press = 0; press < 6; press++) {
        await userEvent.keyboard(TAB)
        expect(holdsFocus(sheet()!)).toBe(true)
      }
      await userEvent.keyboard('{Escape}')
      await expect.poll(() => sheet()).toBeNull()
      return () => shown(element, '.lintje-view__button')
    },
  },
  ...[1440, 390].map((width): Row => ({
    name: `lintje-shell :: "Weergave", choosing dark at ${width} px with the mode in every link, stays open with the focus on the choice`,
    run: async () => {
      if (width === 390) await phone()
      const element = await viewing({ layout: 'side' })
      const dark = (): HTMLElement | null => viewOption(element, 'Donker')
      dark()!.focus()
      await userEvent.keyboard('{Enter}')
      await expect.poll(() => dark()?.getAttribute('aria-pressed')).toBe('true')
      return dark
    },
  })),
  {
    name: 'lintje-shell :: the pin, unpinning the menu from the keyboard at 1440 px, stays with the menu as an expanded rail',
    run: async () => {
      const element = (await shell({ layout: 'side', menu: 'pinned', home: '/' })) as ShellElement
      element.addEventListener('lintje-view-change', (event) => {
        const { menu } = (event as CustomEvent<{ menu?: string }>).detail
        if (menu) element.data = { ...element.data, menu }
      })
      const home = (): HTMLElement | null => inside(element, '.lintje-nav__home')
      await drawn(home)
      home()!.focus()
      // From the keyboard: a Tab, so the focus is the keyboard's in every browser.
      await userEvent.keyboard(TAB)
      const pin = (): HTMLElement | null => inside(element, '.lintje-nav__pin')
      await expect.poll(() => active()).toBe(pin())
      await userEvent.keyboard('{Enter}')
      await expect.poll(() => pin()?.getAttribute('aria-pressed')).toBe('false')
      return pin
    },
  },
  {
    name: 'lintje-shell :: an action chosen in a group of the bar hands its focus to the group’s button',
    run: async () => {
      const element = await shell({
        navigation: [
          { label: 'Overzicht', href: '#overzicht', active: true },
          { label: 'Zaken', links: [{ label: 'Nieuwe zaak', action: 'nieuw' }] },
        ],
      })
      const entry = (): HTMLElement | null =>
        inside(element, '.lintje-navbar__entry--group:not(.lintje-navbar__entry--menu)')
      await drawn(entry)
      entry()!.focus()
      await userEvent.keyboard('{Enter}')
      const row = (): HTMLElement | null => inside(element, '.lintje-navbar__submenu button')
      await drawn(row)
      row()!.focus()
      // Where a dialog the host opens now gives the focus back to.
      let opener: Element | null = null
      element.addEventListener('lintje-action', () => (opener = active()))
      await userEvent.keyboard('{Enter}')
      await expect.poll(() => inside(element, '.lintje-navbar__submenu')).toBeNull()
      expect(opener).toBe(entry())
      return entry
    },
  },
  ...[false, true].map((collapsed): Row => ({
    name: `lintje-shell :: a page chosen in ${collapsed ? '"Menu"' : 'a group'} of the bar, which the host routes, hands its focus to ${collapsed ? '"Menu"' : 'the group’s button'}`,
    run: async () => {
      if (collapsed) await page.viewport(900, 900)
      const element = await barWithGroup(collapsed)
      const entry = (): HTMLElement | null =>
        inside(
          element,
          collapsed
            ? '.lintje-navbar__entry--menu'
            : '.lintje-navbar__entry--group:not(.lintje-navbar__entry--menu)',
        )
      await drawn(entry)
      entry()!.focus()
      await userEvent.keyboard('{Enter}')
      const link = (): HTMLElement | null => inside(element, '.lintje-navbar__submenu a')
      await drawn(link)
      link()!.focus()
      await userEvent.keyboard('{Enter}')
      await expect.poll(() => inside(element, '.lintje-navbar__submenu')).toBeNull()
      return entry
    },
  })),
]

/* --- Panels, lists and forms ------------------------------------------------------------ */

const LINES = Array.from({ length: 40 }, (_, index) => ({
  id: `l${index}`,
  time: `10:${String(index).padStart(2, '0')}:00`,
  level: 'info',
  message: `Regel ${index + 1}`,
}))

type LogElement = HTMLElement & { data: Record<string, unknown> }

/** The log's own line, by its id. */
const logLine = (log: Element, id: string): HTMLElement | null =>
  log.shadowRoot!.querySelector<HTMLElement>(
    `.lintje-log-viewer__log:not(.lintje-log-viewer__log--expanded) .lintje-log-viewer__row[data-id="${id}"]`,
  )

/** A log as a host keeps it: it answers a filter with the lines it sends, and keeps the choice. */
async function logViewer(data: Record<string, unknown>): Promise<LogElement> {
  const log = await mount<LogElement>('lintje-log-viewer', {
    data: { title: 'Import', entries: LINES, ...data },
  })
  log.addEventListener('lintje-log-filter-change', (event) => {
    const filter = (event as CustomEvent<{ level: string }>).detail
    log.data = { ...log.data, filter, entries: filter.level === 'all' ? LINES : [] }
  })
  log.addEventListener('lintje-log-select', (event) => {
    log.data = { ...log.data, selected: (event as CustomEvent<{ id: string | null }>).detail.id }
  })
  return log
}

/** A field with a link to it in an error summary, the link pressed from the keyboard. */
async function summaryLinkTo(field: string, markup: string, setup?: (box: HTMLElement) => void) {
  const box = document.createElement('div')
  box.innerHTML = `<lintje-error-summary></lintje-error-summary>${markup}`
  document.body.append(box)
  setup?.(box)
  const summary = box.querySelector('lintje-error-summary') as HTMLElement & {
    items: unknown[]
  }
  summary.items = [{ field, label: 'Veld', message: 'Vul het veld in' }]
  const link = (): HTMLElement | null => inside(summary, '.lintje-error-summary__link')
  await drawn(link)
  link()!.focus()
  await userEvent.keyboard('{Enter}')
  return box
}

const FILTERS = [
  {
    key: 'regio',
    label: 'Regio',
    kind: 'select',
    default: 'alle',
    value: 'alle',
    options: [
      { value: 'alle', label: 'Alle regio’s' },
      { value: 'noord', label: 'Noord' },
    ],
  },
]

/** A filter bar as a page has it below 768 px: in a shell, or standalone with its own sheet. */
async function filterBarOnPhone(standalone: boolean): Promise<HTMLElement> {
  const data = { filters: FILTERS, ...(standalone ? { standalone: true } : {}) }
  if (standalone) return mount<HTMLElement>('lintje-filter-bar', { data })
  const element = await shell({})
  const bar = Object.assign(document.createElement('lintje-filter-bar'), { data })
  element.append(bar)
  await (bar as unknown as Updating).updateComplete
  return bar
}

const filterSheet = (bar: Element): HTMLElement | null =>
  inside(bar, 'lintje-filter-sheet', '.lintje-filter-sheet')

/** The phone's sentence pressed from the keyboard: the sheet opens and holds the focus. */
async function openSheetFromSentence(bar: Element): Promise<void> {
  const sentence = (): HTMLElement | null =>
    inside(bar, 'lintje-filter-zone', '.lintje-filter-bar__mobile-summary')
  await drawn(sentence)
  sentence()!.focus()
  await userEvent.keyboard('{Enter}')
  await drawn(() => filterSheet(bar))
  await expect.poll(() => holdsFocus(filterSheet(bar)!)).toBe(true)
}

const AREA = { kind: 'circle', centre: [5.12, 52.09], radiusKm: 40 }

/** A map with a drawn area chosen, its panel's close drawn. */
async function mapWithArea(): Promise<HTMLElement> {
  const tile = await mount<HTMLElement & { data: unknown }>('lintje-map', {
    data: {
      variant: 'points',
      geo: 'netherlands',
      values: POINTS,
      unit: 'aanvragen',
      description: 'Loketten in Nederland.',
      controls: { circle: true },
      selectedArea: AREA,
    },
  })
  await drawn(() => tile.shadowRoot!.querySelector('[data-mark-id="zwo"]'))
  return tile
}

const mapClose = (tile: Element): HTMLElement | null =>
  tile.shadowRoot!.querySelector<HTMLElement>('.lintje-map-chart__selection-close')

const SANKEY = {
  kind: 'sankey',
  label: 'Aanvragen',
  steps: [
    {
      label: 'Ingediend',
      nodes: [
        { id: 'online', label: 'Online', href: '#online' },
        { id: 'balie', label: 'Balie', href: '#balie' },
      ],
    },
    { label: 'Beoordeeld', nodes: [{ id: 'beoordeeld', label: 'Beoordeeld', href: '#b' }] },
    { label: 'Uitkomst', nodes: [{ id: 'toegekend', label: 'Toegekend', href: '#t' }] },
  ],
  flows: [
    { from: 'online', to: 'beoordeeld', value: 60 },
    { from: 'balie', to: 'beoordeeld', value: 40 },
    { from: 'beoordeeld', to: 'toegekend', value: 90 },
  ],
}

const TREEMAP = {
  kind: 'treemap',
  label: 'Uitgaven',
  parts: [
    { label: 'Zorg', value: 40, id: 'zorg', href: '#zorg' },
    { label: 'Onderwijs', value: 30, id: 'onderwijs', href: '#onderwijs' },
    { label: 'Wonen', value: 20, id: 'wonen', href: '#wonen' },
  ],
}

/**
 * A chart on a phone with `selectedId` chosen, whose host answers a choice itself; the focus on
 * the `place`-th element that stands for that mark.
 */
async function chartOnPhone(chart: unknown, id: string, place: number): Promise<ChartElement> {
  await phone()
  const data = { title: 'Aanvragen', description: 'Aanvragen per stap.', chart, selectedId: id }
  const tile = await mount<ChartElement>('lintje-chart', { data })
  tile.addEventListener('lintje-mark-select', (event) => {
    event.preventDefault()
    tile.data = { ...data, selectedId: (event as CustomEvent<{ id: string | null }>).detail.id }
  })
  tile.addEventListener('lintje-navigate', (event) => event.preventDefault())
  const marks = (): HTMLElement[] => [
    ...tile.shadowRoot!.querySelectorAll<HTMLElement>(`[data-mark-id="${id}"]`),
  ]
  await expect.poll(() => marks().length).toBeGreaterThan(place)
  marks()[place]!.focus()
  return tile
}

const PANEL_ROWS: Row[] = [
  ...[1, 0].map((left): Row => ({
    name: `lintje-notifications :: the last item, gone with ${left} left, hands its focus to ${left ? 'the item before it' : '"Geen meldingen"'}`,
    run: async () => {
      const bell = await mount<HTMLElement & { items: typeof NOTIFICATIONS }>(
        'lintje-notifications',
        { items: NOTIFICATIONS, open: true },
      )
      const titles = (): NodeListOf<HTMLElement> =>
        bell.shadowRoot!.querySelectorAll<HTMLElement>('.lintje-notifications__title')
      await drawn(() => titles()[1] ?? null)
      titles()[1]!.focus()
      bell.items = NOTIFICATIONS.slice(0, left)
      return () => (left ? titles()[0]! : inside(bell, '.lintje-notifications__empty'))
    },
  })),
  {
    name: 'lintje-menu-button :: the last row, gone from the open menu, hands its focus to the row before it',
    run: async () => {
      const items = ['Een', 'Twee', 'Drie'].map((label) => ({ value: label, label }))
      const menu = await mount<HTMLElement & { items: typeof items }>('lintje-menu-button', {
        label: 'Acties',
        items,
      })
      button(menu)!.focus()
      await userEvent.keyboard('{ArrowUp}')
      await expect.poll(() => active()?.textContent?.trim()).toBe('Drie')
      menu.items = items.slice(0, 2)
      return () => menu.shadowRoot!.querySelectorAll<HTMLElement>('.lintje-menu__row')[1] ?? null
    },
  },
  {
    name: 'lintje-menu-button :: a submenu whose own row leaves opens no other, its focus goes to the menu',
    run: async () => {
      const row = (label: string): object => ({
        value: label,
        label,
        items: [{ value: `${label}-l`, label: `Link ${label}` }],
      })
      const menu = await mount<HTMLElement & { items: object[] }>('lintje-menu-button', {
        label: 'Acties',
        items: [row('Een'), row('Twee')],
      })
      button(menu)!.focus()
      await userEvent.keyboard('{ArrowDown}')
      await expect.poll(() => active()?.textContent?.trim()).toBe('Een')
      await userEvent.keyboard('{ArrowRight}')
      await expect.poll(() => active()?.textContent?.trim()).toBe('Link Een')
      // A count that changes in the row leaves its submenu open.
      menu.items = [{ ...row('Een'), label: 'Een (2)' }, row('Twee')]
      await frames()
      expect(active()?.textContent?.trim()).toBe('Link Een')
      menu.items = [row('Twee')]
      return () => menu.shadowRoot!.querySelectorAll<HTMLElement>('.lintje-menu__row')[0] ?? null
    },
  },
  {
    name: 'lintje-menu-button :: a submenu whose row without a value leaves opens no other, its focus goes to the menu',
    run: async () => {
      const row = (label: string): object => ({
        value: '',
        label,
        items: [{ value: label, label: `Link ${label}` }],
      })
      const menu = await mount<HTMLElement & { items: object[] }>('lintje-menu-button', {
        label: 'Acties',
        items: [row('Een'), row('Twee'), row('Drie')],
      })
      button(menu)!.focus()
      await userEvent.keyboard('{ArrowDown}{ArrowDown}')
      await expect.poll(() => active()?.textContent?.trim()).toBe('Twee')
      await userEvent.keyboard('{ArrowRight}')
      await expect.poll(() => active()?.textContent?.trim()).toBe('Link Twee')
      // The next row moves into its place.
      menu.items = [row('Een'), row('Drie')]
      return () => menu.shadowRoot!.querySelectorAll<HTMLElement>('.lintje-menu__row')[1] ?? null
    },
  },
  {
    name: 'lintje-menu-button :: a submenu whose rows leave hands its focus to its row in the menu',
    run: async () => {
      const row = { value: 'delen', label: 'Delen' }
      const menu = await mount<HTMLElement & { items: object[] }>('lintje-menu-button', {
        label: 'Acties',
        items: [
          { value: 'kopie', label: 'Kopie' },
          { ...row, items: [{ value: 'l', label: 'Link' }] },
        ],
      })
      button(menu)!.focus()
      await userEvent.keyboard('{ArrowUp}')
      await expect.poll(() => active()?.textContent?.trim()).toBe('Delen')
      await userEvent.keyboard('{ArrowRight}')
      await expect.poll(() => active()?.textContent?.trim()).toBe('Link')
      menu.items = [{ value: 'kopie', label: 'Kopie' }, row]
      return () => menu.shadowRoot!.querySelectorAll<HTMLElement>('.lintje-menu__row')[1] ?? null
    },
  },
  {
    name: 'lintje-notifications :: "Alles gelezen", with the list emptied by the host, hands its focus to "Geen meldingen"',
    run: async () => {
      const bell = await mount<HTMLElement & { items: typeof NOTIFICATIONS }>(
        'lintje-notifications',
        { items: NOTIFICATIONS, open: true },
      )
      bell.addEventListener('lintje-notifications-read', () => (bell.items = []))
      const read = (): HTMLElement | null => inside(bell, '.lintje-notifications__read')
      await expect.poll(read).toBeTruthy()
      read()!.focus()
      await userEvent.keyboard('{Enter}')
      return () => inside(bell, '.lintje-notifications__empty')
    },
  },
  {
    name: 'lintje-log-viewer :: "Naar nieuwste", gone once the log follows again, hands its focus to the newest line',
    run: async () => {
      const log = await logViewer({ live: true })
      const box = (): HTMLElement | null => inside(log, '.lintje-log-viewer__log')
      await drawn(box)
      await expect.poll(() => box()!.scrollTop).toBeGreaterThan(0)
      box()!.scrollTop = 0
      await expect.poll(() => box()!.scrollTop).toBe(0)
      await frames()
      log.data = { ...log.data, entries: [...LINES, { ...LINES[0], id: 'l40', message: 'Nieuw' }] }
      const latest = (): HTMLElement | null =>
        button(inside(log, '.lintje-log-viewer__latest-button lintje-button'))
      await drawn(latest)
      latest()!.focus()
      await userEvent.keyboard('{Enter}')
      return () => logLine(log, 'l40')
    },
  },
  {
    name: 'lintje-log-viewer :: "Weer tonen", gone with the lines it shows again, hands its focus to the active line',
    run: async () => {
      const log = await logViewer({})
      // The window as "Venster leegmaken" in "Meer" leaves it: the lines up to l19 hidden.
      ;(log as unknown as { clearedAfter: string }).clearedAfter = 'l19'
      const again = (): HTMLElement | null =>
        button(inside(log, '.lintje-log-viewer__note lintje-button'))
      await drawn(again)
      again()!.focus()
      await userEvent.keyboard('{Enter}')
      return () => logLine(log, 'l39')
    },
  },
  {
    name: 'lintje-log-viewer :: "Weer tonen", with every line cleared, hands its focus to the active line',
    run: async () => {
      const log = await logViewer({})
      ;(log as unknown as { clearedAfter: string }).clearedAfter = 'l39'
      const again = (): HTMLElement | null =>
        button(inside(log, '.lintje-log-viewer__note lintje-button'))
      await drawn(again)
      again()!.focus()
      await userEvent.keyboard('{Enter}')
      return () => logLine(log, 'l39')
    },
  },
  {
    name: 'lintje-log-viewer :: "Weer tonen" in the expanded log hands its focus to a line in that window',
    run: async () => {
      const log = await logViewer({ expandable: true })
      ;(log as unknown as { clearedAfter: string }).clearedAfter = 'l19'
      const expand = (): HTMLElement | null =>
        inside(log, 'lintje-tile', 'lintje-icon-button[label="Vergroot"]')
      await drawn(expand)
      expand()!.click()
      const box = (): HTMLElement | null => inside(log, '.lintje-log-viewer__log--expanded')
      const again = (): HTMLElement | null =>
        button(box()?.querySelector('.lintje-log-viewer__note lintje-button'))
      await drawn(again)
      again()!.focus()
      await userEvent.keyboard('{Enter}')
      return () => box()!.querySelector<HTMLElement>('.lintje-log-viewer__row[data-id="l39"]')
    },
  },
  {
    name: 'lintje-log-viewer :: "Filter wissen", gone with the lines the host sends, hands its focus to the active line',
    run: async () => {
      const log = await logViewer({ entries: [], filter: { level: 'error' } })
      const clear = (): HTMLElement | null =>
        button(inside(log, '.lintje-log-viewer__empty lintje-button'))
      await drawn(clear)
      clear()!.focus()
      await userEvent.keyboard('{Enter}')
      return () => logLine(log, 'l39')
    },
  },
  {
    name: 'lintje-log-viewer :: "Keuze opheffen" hands its focus to the line that was chosen',
    run: async () => {
      const log = await logViewer({ selected: 'l5' })
      const lift = (): HTMLElement | null =>
        button(inside(log, '.lintje-log-viewer__foot lintje-icon-button'))
      await drawn(lift)
      lift()!.focus()
      await userEvent.keyboard('{Enter}')
      return () => logLine(log, 'l5')
    },
  },
  {
    name: 'lintje-form :: "Opnieuw proberen", gone with a save that succeeds, hands its focus to the primary button',
    run: async () => {
      const form = document.createElement('lintje-form') as HTMLElement & {
        busy: boolean
        errors: unknown
        saved: () => void
      }
      form.innerHTML = `<lintje-text-input name="naam" label="Naam"></lintje-text-input>
        <lintje-form-actions><lintje-button variant="primary" type="submit">Opslaan</lintje-button></lintje-form-actions>`
      document.body.append(form)
      await (form as unknown as Updating).updateComplete
      form.errors = { form: 'Opslaan is niet gelukt.' }
      form.addEventListener('lintje-submit', () => {
        form.busy = true
        setTimeout(() => {
          form.busy = false
          form.saved()
        }, 50)
      })
      const retry = (): HTMLElement | null =>
        button(inside(form, 'lintje-error-summary', '.lintje-error-summary__message lintje-button'))
      await drawn(retry)
      retry()!.focus()
      await userEvent.keyboard('{Enter}')
      return () => button(form.querySelector('lintje-form-actions lintje-button'))
    },
  },
  {
    name: 'lintje-error-summary :: a link to an upload hands its focus to "Bestanden kiezen"',
    run: async () => {
      const box = await summaryLinkTo(
        'bijlagen',
        '<lintje-file-upload name="bijlagen" label="Bijlagen"></lintje-file-upload>',
      )
      return () => button(inside(box.querySelector('lintje-file-upload'), 'lintje-button'))
    },
  },
  {
    name: 'lintje-error-summary :: a link to a tag field hands its focus to its field, not to a tag’s cross',
    run: async () => {
      const box = await summaryLinkTo(
        'woorden',
        '<lintje-tag-input name="woorden" label="Woorden"></lintje-tag-input>',
        (root) => {
          ;(root.querySelector('lintje-tag-input') as unknown as { value: string[] }).value = [
            'een',
            'twee',
          ]
        },
      )
      return () => inside(box.querySelector('lintje-tag-input'), 'input')
    },
  },
  {
    name: 'lintje-error-summary :: a link to a number with buttons hands its focus to its field, not to "Verlagen"',
    run: async () => {
      const box = await summaryLinkTo(
        'aantal',
        '<lintje-number-input name="aantal" label="Aantal" stepper value="3"></lintje-number-input>',
      )
      return () => inside(box.querySelector('lintje-number-input'), 'input')
    },
  },
  {
    name: 'lintje-error-summary :: a link to a text editor hands its focus to its text, not to "Vet"',
    run: async () => {
      const box = await summaryLinkTo(
        'tekst',
        '<lintje-text-editor name="tekst" label="Tekst"></lintje-text-editor>',
      )
      return () => inside(box.querySelector('lintje-text-editor'), '[contenteditable]')
    },
  },
  {
    name: 'lintje-file-upload :: a file removed above the one with the focus leaves the focus on that file’s cross',
    run: async () => {
      const upload = await uploadWith([
        ...FILES,
        { id: 'f3', name: 'foto.jpg', size: 40_000, state: 'done' },
      ])
      const third = (): HTMLElement | null =>
        inside(upload.shadowRoot!.querySelector('[data-id="f3"]'), '.lintje-attachment__remove')
      await expect.poll(third).toBeTruthy()
      third()!.focus()
      upload.files = upload.files.filter((file) => file.id !== 'f1')
      await (upload as unknown as Updating).updateComplete
      return third
    },
  },
  {
    name: 'lintje-chat-composer :: a chip removed above the one with the focus leaves the focus on that chip’s cross',
    run: async () => {
      const box = await composerWith([
        ...ATTACHED,
        { id: 'a3', name: 'notitie.txt', size: 2_000, state: 'done' },
      ])
      const third = (): HTMLElement | null =>
        inside(box.shadowRoot!.querySelector('[data-id="a3"]'), '.lintje-attachment__remove')
      await expect.poll(third).toBeTruthy()
      third()!.focus()
      box.files = box.files.filter((file) => file.id !== 'a1')
      await (box as unknown as Updating).updateComplete
      return third
    },
  },
  {
    name: 'lintje-file-upload :: a removed file before a failed one hands its focus to that file’s cross, not to "Opnieuw"',
    run: async () => {
      const upload = await uploadWith([
        FILES[0]!,
        { id: 'f2', name: 'bijlage.pdf', state: 'error', message: 'Te groot', retry: true },
      ])
      await expect.poll(() => fileRemove(upload, 0)).toBeTruthy()
      fileRemove(upload, 0)!.focus()
      await userEvent.keyboard('{Enter}')
      return () => fileRemove(upload, 0)
    },
  },
  {
    name: 'lintje-attachment :: "Opnieuw" on a chip without a cross hands its focus to the chip',
    run: async () => {
      const chip = await mount<HTMLElement & { data: UploadFile }>('lintje-attachment', {
        data: { id: 'b1', name: 'besluit.pdf', state: 'error', message: 'Mislukt', retry: true },
      })
      chip.addEventListener('lintje-file-retry', () => {
        chip.data = { ...chip.data, state: 'busy', progress: 10, message: undefined }
      })
      const retry = (): HTMLElement | null => inside(chip, '.lintje-attachment__retry')
      await drawn(retry)
      retry()!.focus()
      await userEvent.keyboard('{Enter}')
      return () => inside(chip, '.lintje-attachment__main')
    },
  },
  ...(['in a shell', 'standalone'] as const).map((where): Row => ({
    name: `lintje-filter-bar :: ${where}, the sheet open at 390 px closes for good at 1024 px and hands its focus to the sentence`,
    run: async () => {
      await phone()
      const bar = await filterBarOnPhone(where === 'standalone')
      await openSheetFromSentence(bar)
      await page.viewport(1024, 900)
      await expect.poll(() => filterSheet(bar)).toBeNull()
      expect(
        (bar.shadowRoot!.querySelector('lintje-filter-sheet') as HTMLElement & { open: boolean })
          .open,
      ).toBe(false)
      return () => inside(bar, 'lintje-filter-zone', '.lintje-summary-bar__sentence')
    },
  })),
  ...(['button', 'Escape'] as const).map((how): Row => ({
    name: `lintje-map :: a drawn area’s panel, gone with ${how === 'button' ? '"Selectie opheffen"' : 'Escape'}, hands its focus to the map`,
    run: async () => {
      const tile = await mapWithArea()
      await drawn(() => mapClose(tile))
      mapClose(tile)!.focus()
      await userEvent.keyboard(how === 'button' ? '{Enter}' : '{Escape}')
      await expect.poll(() => mapClose(tile)).toBeNull()
      return () => tile.shadowRoot!.querySelector('.leaflet-container')
    },
  })),
  {
    name: 'lintje-dialog :: closed after its opener went, hands its focus to the shell’s content',
    run: async () => {
      const element = await shell({})
      const opener = document.createElement('button')
      opener.textContent = 'Verwijderen'
      element.append(opener)
      await drawn(() => opener)
      const dialog = document.createElement('lintje-dialog') as HTMLElement & { open: boolean }
      Object.assign(dialog, { heading: 'Aanvraag verwijderen?', alert: true })
      dialog.innerHTML =
        '<lintje-button slot="actions" variant="danger">Verwijderen</lintje-button>'
      document.body.append(dialog)
      opener.focus()
      dialog.open = true
      await expect.poll(() => holdsFocus(dialog)).toBe(true)
      // The answer takes the row with its button away, then the window closes.
      opener.remove()
      dialog.open = false
      return () => inside(element, 'main')
    },
  },
  {
    name: 'lintje-tabs :: a tab that goes into "Meer" hands its focus to "Meer"',
    run: async () => {
      const element = await mount<LintjeTabs>('lintje-tabs', { tabs: PARTS, label: 'Onderdelen' })
      const more = (): HTMLElement | null => button(inside(element, '.lintje-tabs__more'))
      const last = inside(element, '#tab-5')!
      last.focus()
      element.style.width = '400px'
      await expect.poll(() => last.inert).toBe(true)
      return more
    },
  },
  {
    name: 'lintje-tabs :: the last tab, gone from the row, hands its focus to the chosen tab',
    run: async () => {
      const element = await mount<LintjeTabs>('lintje-tabs', {
        tabs: PARTS,
        label: 'Onderdelen',
        value: 'geschiedenis',
      })
      inside(element, '#tab-5')!.focus()
      Object.assign(element, { tabs: PARTS.slice(0, 5), value: 'documenten' })
      return () => inside(element, '#tab-2')
    },
  },
  {
    name: 'lintje-tabs :: a tab gone from the middle of the row hands its focus to the chosen tab',
    run: async () => {
      const element = await mount<LintjeTabs>('lintje-tabs', { tabs: PARTS, label: 'Onderdelen' })
      inside(element, '#tab-3')!.focus()
      element.tabs = PARTS.filter((_, index) => index !== 3)
      return () => inside(element, '#tab-0')
    },
  },
  {
    name: 'lintje-tabs :: the last tab of all hands its focus to the next stop on the page',
    run: async () => {
      const element = await mount<LintjeTabs>('lintje-tabs', { tabs: PARTS, label: 'Onderdelen' })
      const after = Object.assign(document.createElement('button'), { textContent: 'Verder' })
      document.body.append(after)
      inside(element, '#tab-0')!.focus()
      element.tabs = []
      return () => after
    },
  },
  {
    name: 'lintje-tabs :: a tab that moves up in the row keeps its focus',
    run: async () => {
      const element = await mount<LintjeTabs>('lintje-tabs', { tabs: PARTS, label: 'Onderdelen' })
      inside(element, '#tab-3')!.focus()
      element.tabs = PARTS.filter((_, index) => index !== 1)
      return () => inside(element, '#tab-2')
    },
  },
  {
    name: 'lintje-tabs :: "Meer", gone where every tab fits, hands its focus to the chosen tab',
    run: async () => {
      const element = await mount<LintjeTabs>('lintje-tabs', { tabs: PARTS, label: 'Onderdelen' })
      const more = (): HTMLElement | null => button(inside(element, '.lintje-tabs__more'))
      element.style.width = '400px'
      await expect.poll(() => inside(element, '#tab-5')!.inert).toBe(true)
      more()!.focus()
      element.style.width = ''
      await expect.poll(() => inside(element, '#tab-5')!.inert).toBe(false)
      return () => inside(element, '#tab-0')
    },
  },
  {
    name: 'lintje-page-header :: an action that goes into "Meer" hands its focus to "Meer"',
    run: async () => {
      const box = document.createElement('div')
      box.style.width = '900px'
      box.innerHTML = `<lintje-page-header>
          <lintje-button slot="actions" variant="tertiary">Exporteren</lintje-button>
          <lintje-button slot="actions" variant="secondary">Delen met het team</lintje-button>
          <lintje-button slot="actions" variant="primary">Nieuwe aanvraag</lintje-button>
        </lintje-page-header>`
      document.body.append(box)
      const header = box.querySelector('lintje-page-header') as HTMLElement & { data: unknown }
      header.data = { title: 'Aanvragen' }
      const first = (): HTMLElement | null => button(header.querySelector('lintje-button'))
      await drawn(first)
      first()!.focus()
      box.style.width = '320px'
      const more = (): HTMLElement | null => button(inside(header, '.lintje-page-header__overflow'))
      await expect.poll(() => header.querySelector('lintje-button')!.inert).toBe(true)
      return more
    },
  },
  ...(
    [
      ['the sankey', 'from the second row of a node', SANKEY, 'beoordeeld', 1],
      ['the treemap', 'from its row in the list', TREEMAP, 'onderwijs', 0],
    ] as const
  ).map(([kind, where, chart, id, place]): Row => ({
    name: `lintje-chart :: ${kind} on a phone, its choice lifted ${where}, keeps the focus there`,
    run: async () => {
      const tile = await chartOnPhone(chart, id, place)
      const at = active()
      await userEvent.keyboard('{Enter}')
      await expect.poll(() => (tile.data as { selectedId: string | null }).selectedId).toBeNull()
      return () => at
    },
  })),
]

/* --- What the host turns off or takes away: menu button, fields, tree ------- */

type MenuButton = HTMLElement & { busyLabel: string; disabled: boolean }

const menuTrigger = (menu: Element): HTMLElement | null =>
  inside(menu, '.lintje-menu-button__trigger')

/** A menu button open from the keyboard, the focus on its first row or its own content. */
async function openMenu(panel: boolean): Promise<MenuButton> {
  const menu = document.createElement('lintje-menu-button') as MenuButton
  Object.assign(menu, {
    label: 'Verzenden',
    items: panel
      ? []
      : [
          { value: 'later', label: 'Later verzenden' },
          { value: 'concept', label: 'Als concept bewaren' },
        ],
  })
  if (panel) {
    const later = document.createElement('button')
    later.textContent = 'Later verzenden'
    menu.append(later)
  }
  document.body.append(menu)
  await (menu as unknown as Updating).updateComplete
  menuTrigger(menu)!.focus()
  await userEvent.keyboard(panel ? '{Enter}' : '{ArrowDown}')
  await expect
    .poll(() => {
      const at = active()
      return at !== null && at !== menuTrigger(menu) && standsIn(at, menu)
    })
    .toBe(true)
  return menu
}

type Field = HTMLElement & { disabled: boolean; readonly: boolean }

/** A field with its panel open and the focus in it, a button after it on the page. */
async function fieldOpen(
  tag: string,
  props: object,
  opens: (field: Field) => Promise<void>,
  set?: HTMLFieldSetElement,
): Promise<{ field: Field; after: HTMLButtonElement }> {
  const field = await mount<Field>(tag, { label: 'Datum', ...props })
  if (set) {
    // These go off with the field, each drawing its stop another way: none may get the focus.
    const group = Object.assign(document.createElement('lintje-checkbox-group'), {
      label: 'Bron',
      options: SOURCES,
    })
    const others = ['lintje-text-editor', 'lintje-file-upload', 'lintje-text-input', 'button'].map(
      (name) => document.createElement(name),
    )
    set.append(field, group, ...others)
    for (const part of [field, group, ...others])
      await (part as unknown as Partial<Updating>).updateComplete
  }
  const after = document.createElement('button')
  after.textContent = 'Volgende'
  document.body.append(after)
  await opens(field)
  const panel = (): Element | null =>
    field.shadowRoot!.querySelector('lintje-popover, [class$="__popover"]')
  await expect
    .poll(() => {
      const at = active()
      const box = panel()
      return at !== null && box !== null && standsIn(at, box)
    })
    .toBe(true)
  return { field, after }
}

async function pressToggle(field: Field, selector: string): Promise<void> {
  field.shadowRoot!.querySelector<HTMLElement>(selector)!.focus()
  await userEvent.keyboard('{Enter}')
}

const POPOVER_FIELDS: [string, object, (field: Field) => Promise<void>][] = [
  [
    'lintje-date-input',
    { value: '2026-03-12' },
    (field) => pressToggle(field, '.lintje-date-input__toggle'),
  ],
  [
    'lintje-time-input',
    { value: '09:00' },
    (field) => pressToggle(field, '.lintje-time-input__toggle'),
  ],
  [
    'lintje-multiselect',
    { options: SOURCES, selected: [] },
    (field) => pressToggle(field, '.lintje-multiselect__field'),
  ],
  [
    'lintje-date-range',
    { range: { from: '02-03-2026', to: '13-03-2026' } },
    // The calendar opens with the focus on its field: the reader steps into it.
    async (field) => {
      await pressToggle(field, '.lintje-date-range__field')
      const back = (): HTMLElement | null => inside(field, '.lintje-month-head__nav')
      await expect.poll(back).toBeTruthy()
      back()!.focus()
    },
  ],
]

const TREE = [
  {
    id: 'a',
    label: 'Afdeling A',
    children: [
      { id: 'a1', label: 'Team A1' },
      { id: 'a2', label: 'Team A2' },
    ],
  },
  { id: 'b', label: 'Afdeling B' },
]

type Tree = HTMLElement & { nodes: typeof TREE; expanded: string[] }

const treeItem = (tree: Element, id: string): HTMLElement | null =>
  inside(tree, `[role="treeitem"][data-id="${id}"]`)

/** A tree with branch A open and the focus on `id`, reached with the arrows. */
async function treeOn(id: string): Promise<Tree> {
  const tree = await mount<Tree>('lintje-tree-view', {
    label: 'Organisatie',
    nodes: TREE,
    expanded: ['a'],
  })
  treeItem(tree, 'a')!.focus()
  while (active()?.getAttribute('data-id') !== id) await userEvent.keyboard('{ArrowDown}')
  return tree
}

const TURNED_OFF_ROWS: Row[] = [
  ...([false, true] as const).flatMap((panel): Row[] =>
    (['busyLabel', 'disabled'] as const).map((what) => ({
      name: `lintje-menu-button :: ${what === 'busyLabel' ? 'busy' : 'disabled'} while its ${panel ? 'panel' : 'menu'} has the focus hands the focus to the trigger`,
      run: async () => {
        const menu = await openMenu(panel)
        if (what === 'busyLabel') menu.busyLabel = 'Bezig met verzenden'
        else menu.disabled = true
        return () => menuTrigger(menu)
      },
    })),
  ),
  {
    name: 'lintje-menu-button :: busy while its submenu has the focus hands the focus to the trigger',
    run: async () => {
      const menu = await mount<MenuButton>('lintje-menu-button', {
        label: 'Verzenden',
        items: [
          {
            value: 'later',
            label: 'Later verzenden',
            items: [
              { value: 'morgen', label: 'Morgen' },
              { value: 'maandag', label: 'Maandag' },
            ],
          },
        ],
      })
      menuTrigger(menu)!.focus()
      await userEvent.keyboard('{ArrowDown}')
      await expect.poll(() => active()?.textContent?.trim()).toContain('Later verzenden')
      await userEvent.keyboard('{ArrowRight}')
      await expect.poll(() => active()?.textContent?.trim()).toBe('Morgen')
      menu.busyLabel = 'Bezig met verzenden'
      return () => menuTrigger(menu)
    },
  },
  ...POPOVER_FIELDS.map(([tag, props, opens]): Row => ({
    name: `${tag} :: disabled while its panel has the focus hands the focus to the next stop`,
    run: async () => {
      const { field, after } = await fieldOpen(tag, props, opens)
      field.disabled = true
      return () => after
    },
  })),
  ...POPOVER_FIELDS.map(([tag, props, opens]): Row => ({
    name: `${tag} :: a fieldset turned off around its open panel hands the focus past the fieldset`,
    run: async () => {
      const set = document.createElement('fieldset')
      document.body.append(set)
      const { after } = await fieldOpen(tag, props, opens, set)
      set.disabled = true
      return () => after
    },
  })),
  ...POPOVER_FIELDS.slice(0, 2).map(([tag, props, opens]): Row => ({
    name: `${tag} :: readonly while its panel has the focus hands the focus to the field`,
    run: async () => {
      const { field } = await fieldOpen(tag, props, opens)
      field.readonly = true
      return () => inside(field, `.${tag}__control`)
    },
  })),
  {
    name: 'lintje-tree-view :: a branch the host folds hands the focus of its child to the branch',
    run: async () => {
      const tree = await treeOn('a2')
      tree.expanded = []
      return () => treeItem(tree, 'a')
    },
  },
  {
    name: 'lintje-tree-view :: a node the host takes away hands its focus to the tree’s stop',
    run: async () => {
      const tree = await treeOn('b')
      tree.nodes = [TREE[0]!]
      return () => treeItem(tree, 'a')
    },
  },
  {
    name: 'lintje-tree-view :: a node before the focus the host takes away leaves the focus on its node',
    run: async () => {
      const tree = await treeOn('b')
      tree.nodes = [TREE[1]!]
      // The focused node keeps the roving stop, so the arrows go on from it.
      return () => {
        const item = treeItem(tree, 'b')
        return item?.tabIndex === 0 ? item : null
      }
    },
  },
  {
    name: 'lintje-tree-view :: the last nodes the host takes away hand their focus to the next stop',
    run: async () => {
      const tree = await treeOn('b')
      const after = document.createElement('button')
      after.textContent = 'Volgende'
      document.body.append(after)
      tree.nodes = []
      return () => after
    },
  },
]

/* --- The contract ---------------------------------------------------------- */

const ROWS: Row[] = [
  ...TURNED_OFF_ROWS,
  ...LIST_ROWS,
  ...DATA_TABLE_ROWS,
  ...FILTER_COLUMN_ROWS,
  ...PAGINATION_ROWS,
  ...FILE_UPLOAD_ROWS,
  ...ATTACHMENT_ROWS,
  ...COMPOSER_ROWS,
  ...TRANSCRIPT_ROWS,
  ...INPUT_ROWS,
  ...COLLECTION_ROWS,
  ...MESSAGE_ROWS,
  ...CONVERSATION_ROWS,
  ...QUESTIONS_ROWS,
  ...MEDIA_ROWS,
  ...REDRAWN_ROWS,
  ...VIEW_ROWS,
  ...SUB_NAV_ROWS,
  ...PERSON_GROUP_ROWS,
  ...SHELL_ROWS,
  ...SHELL_VIEW_ROWS,
  ...PANEL_ROWS,
  ...GRAPH_ROWS,
  ...HOST_FOCUS_ROWS,
]

afterEach(async () => {
  // The viewport goes back while the element is still on the page.
  await page.viewport(1440, 900)
  setFrameState({ sheetOpen: false })
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

describe('the focus when its control goes', () => {
  it.each(ROWS.map((row) => [row.name, row] as const))('%s', async (name, row) => {
    ran++
    const known = KNOWN.find((entry) => entry.test(name))
    try {
      const want = await row.run()
      await expect
        .poll(() => {
          const target = want()
          return target !== null && active() === target
        })
        .toBe(true)
        .catch(() => {
          throw new Error(`the focus is on ${label(active())}, not on ${label(want())}`)
        })
      expect(active()).not.toBe(document.body)
    } catch (error) {
      if (!known) throw error
      seen.add(known)
    }
  })
})

describe('the known handoffs', () => {
  it('all still fail', ({ skip }) => {
    // A run of part of the table cannot say what is fixed.
    if (ran < ROWS.length) skip()
    const fixed = KNOWN.filter((entry) => !seen.has(entry)).map(String)
    expect(fixed, `fixed, so take out of KNOWN:\n${fixed.join('\n')}`).toHaveLength(0)
  })
})

/* --- The order Tab takes, as it shows -------------------------------------------------- */

describe('the order of the focus trap and of what stands over a drawing', () => {
  it.skipIf(server.browser === 'webkit')(
    'in a dialog with a long text that scrolls, Tab goes from the text to the buttons and Shift+Tab back',
    async () => {
      const dialog = document.createElement('lintje-dialog') as HTMLElement & { open: boolean }
      Object.assign(dialog, { heading: 'Voorwaarden', alert: true })
      dialog.innerHTML = `<p>${'Een lange voorwaarde die doorloopt. '.repeat(400)}</p>
        <lintje-button slot="actions">Annuleren</lintje-button>
        <lintje-button slot="actions" variant="primary">Akkoord</lintje-button>`
      document.body.append(dialog)
      dialog.open = true
      const body = (): HTMLElement | null => inside(dialog, '.lintje-dialog__body')
      await drawn(body)
      await expect.poll(() => holdsFocus(dialog)).toBe(true)
      body()!.focus()
      // Chromium and Firefox make a scroller without anything to focus in it a Tab stop.
      await expect.poll(() => active()).toBe(body())
      await userEvent.keyboard(TAB)
      const cancel = button(dialog.querySelector('lintje-button'))
      await expect.poll(() => active()).toBe(cancel)
      await userEvent.keyboard(SHIFT_TAB)
      await expect.poll(() => active()).toBe(body())
    },
  )

  it('in a window, a group of radio buttons is one stop, its checked one', async () => {
    const dialog = document.createElement('lintje-dialog') as HTMLElement & { open: boolean }
    Object.assign(dialog, { heading: 'Opvolging', alert: true })
    dialog.innerHTML = `<lintje-radio-group name="opvolging" label="Opvolging"></lintje-radio-group>
      <lintje-button slot="actions" variant="primary">Opslaan</lintje-button>`
    const group = dialog.querySelector('lintje-radio-group') as HTMLElement & {
      options: unknown[]
      value: string
    }
    group.options = [
      { value: 'geen', label: 'Geen' },
      { value: 'eigen', label: 'Eigen team' },
      { value: 'over', label: 'Overdragen' },
    ]
    group.value = 'eigen'
    document.body.append(dialog)
    dialog.open = true
    const checked = (): HTMLElement | null => inside(group, 'input:checked')
    await drawn(checked)
    await expect.poll(() => holdsFocus(dialog)).toBe(true)
    checked()!.focus()
    // Shift+Tab from the first stop wraps to the last, the action.
    await userEvent.keyboard(SHIFT_TAB)
    const save = button(dialog.querySelector('lintje-button'))
    await expect.poll(() => active()).toBe(save)
    // Tab from the last wraps to the first stop: the checked button, not the first one.
    await userEvent.keyboard(TAB)
    await expect.poll(() => active()).toBe(checked())
  })

  it('in the narrow filter row of the log, the open search comes after the level and the tools', async () => {
    const box = document.createElement('div')
    box.style.width = '320px'
    document.body.append(box)
    const log = document.createElement('lintje-log-viewer') as unknown as LogElement
    log.data = { title: 'Import', entries: LINES, filter: { search: 'import' } }
    box.append(log)
    const row = (): HTMLElement | null => inside(log, '.lintje-log-viewer__filters')
    await expect.poll(() => row()?.classList.contains('is-narrow')).toBe(true)
    const stops = tabbables(row()!)
    const at = (selector: string): number =>
      stops.findIndex((stop) => standsIn(stop, inside(log, selector)!))
    expect(at('lintje-select')).toBe(0)
    expect(at('.lintje-log-viewer__search')).toBe(1)
    expect(at('lintje-find')).toBe(3)
  })

  it('on the map, the layers and the zoom buttons come before the first mark, and Tab from a chosen mark goes into its panel', async () => {
    const tile = await mount<HTMLElement & { data: unknown }>('lintje-map', {
      data: {
        variant: 'points',
        geo: 'netherlands',
        values: POINTS,
        unit: 'aanvragen',
        description: 'Loketten in Nederland.',
        layers: [
          { value: 'loketten', label: 'Loketten' },
          { value: 'regio', label: 'Regio' },
        ],
        layer: 'loketten',
        selectedId: 'utr',
      },
    })
    tile.addEventListener('lintje-mark-select', (event) => event.preventDefault())
    const mark = (): SVGElement | null =>
      tile.shadowRoot!.querySelector<SVGElement>('[data-mark-id="utr"]')
    await drawn(mark)
    // In the source of the one root they stand in: the chrome, then the marks.
    const order = [
      ...tile.shadowRoot!.querySelectorAll(
        '.lintje-map-chart__layer, .lintje-map-chart__zoom-button, [data-mark-id]',
      ),
    ]
    const at = (selector: string): number => order.findIndex((stop) => stop.matches(selector))
    expect(at('.lintje-map-chart__layer')).toBeGreaterThanOrEqual(0)
    expect(at('.lintje-map-chart__layer')).toBeLessThan(at('[data-mark-id]'))
    expect(at('.lintje-map-chart__zoom-button')).toBeLessThan(at('[data-mark-id]'))
    ;(mark() as unknown as HTMLElement).focus()
    await userEvent.keyboard(TAB)
    const close = tile.shadowRoot!.querySelector<HTMLElement>('.lintje-map-chart__selection-close')
    await expect.poll(() => active()).toBe(close)
    await userEvent.keyboard(SHIFT_TAB)
    await expect.poll(() => active()).toBe(mark())
  })

  it.each(['in a shell', 'standalone'] as const)(
    'the filter sheet %s, closed at 1024 px, stays closed back at 390 px',
    async (where) => {
      await phone()
      const bar = await filterBarOnPhone(where === 'standalone')
      await openSheetFromSentence(bar)
      await page.viewport(1024, 900)
      await expect.poll(() => filterSheet(bar)).toBeNull()
      await phone()
      await frames()
      expect(filterSheet(bar)).toBeNull()
    },
  )
})
