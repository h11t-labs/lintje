/**
 * The table's sort hit area.
 *
 * happy-dom has no layout, so a click on a coordinate cannot be replayed here.
 * What makes the cell's padding part of the hit area is structural and is
 * checked as such: the sortable `th` gives its padding away (the `--sortable`
 * modifier) and its whole content is the button, so there is no spot inside the
 * cell that is not inside the button. The rendered geometry is checked where it
 * runs, in headless Chrome.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import './data-table'
import * as model from './table-model'
import { TableColumns } from './table-columns'
import { TableSelection } from './table-selection'
import type { LintjePagination } from '../pagination/pagination'
import type { DataTableData, SortState } from '../../../types'

type TableElement = HTMLElement & { data: DataTableData; updateComplete: Promise<unknown> }

const data: DataTableData = {
  caption: 'Loketten met aanvragen',
  columns: [
    { key: 'name', header: 'Loket' },
    { key: 'requests', header: 'Aanvragen' },
    { key: 'note', header: 'Toelichting', sortable: false },
  ],
  rows: [
    { name: 'Utrecht', requests: 12, note: 'a' },
    { name: 'Rotterdam', requests: 30, note: 'b' },
  ],
  rowKey: 'name',
}

async function mount(): Promise<TableElement> {
  const element = document.createElement('lintje-data-table') as TableElement
  element.data = structuredClone(data)
  document.body.append(element)
  await element.updateComplete
  return element
}

function headerCells(element: TableElement): HTMLTableCellElement[] {
  const table = element.shadowRoot?.querySelector('.lintje-data-table__full')
  return [...(table?.querySelectorAll('thead th') ?? [])] as HTMLTableCellElement[]
}

describe('the sortable header cell', () => {
  it('hands its padding to a button that fills the cell', async () => {
    const element = await mount()
    const [nameCell] = headerCells(element)
    expect(nameCell.classList.contains('lintje-data-table__header-cell--sortable')).toBe(true)
    // Nothing inside the cell sits outside the button: every child is the button,
    // and no text leaks beside it. So the cell's padding belongs to the button.
    expect(nameCell.children.length).toBe(1)
    expect(nameCell.children[0]?.classList.contains('lintje-data-table__sort-button')).toBe(true)
    expect(nameCell.textContent?.trim()).toBe(nameCell.children[0]?.textContent?.trim())
  })

  it('leaves a column that cannot be sorted without a button', async () => {
    const element = await mount()
    const noteCell = headerCells(element)[2] as HTMLTableCellElement
    expect(noteCell.classList.contains('lintje-data-table__header-cell--sortable')).toBe(false)
    expect(noteCell.querySelector('.lintje-data-table__sort-button')).toBeNull()
  })

  it('sorts and reports the sort when the cell is clicked', async () => {
    const element = await mount()
    const events: (SortState | null)[] = []
    element.addEventListener('lintje-sort-change', (event) => {
      events.push((event as CustomEvent<SortState | null>).detail)
    })

    const requestsCell = headerCells(element)[1] as HTMLTableCellElement
    const button = requestsCell.querySelector('button') as HTMLButtonElement
    button.click()
    await element.updateComplete

    // A numeric column starts descending; the cell says so to a screen reader too.
    expect(events).toEqual([{ key: 'requests', direction: 'desc' }])
    expect(headerCells(element)[1]?.getAttribute('aria-sort')).toBe('descending')
    expect(headerCells(element)[1]?.classList.contains('is-sorted')).toBe(true)
    expect(headerCells(element)[0]?.getAttribute('aria-sort')).toBe('none')

    button.click()
    await element.updateComplete
    expect(events[1]).toEqual({ key: 'requests', direction: 'asc' })
    expect(headerCells(element)[1]?.getAttribute('aria-sort')).toBe('ascending')
  })
})

describe('the pager', () => {
  async function paged(): Promise<TableElement> {
    const element = document.createElement('lintje-data-table') as TableElement
    element.data = {
      ...structuredClone(data),
      pageSize: 1,
      rows: Array.from({ length: 20 }, (_, index) => ({
        name: `Loket ${String(index + 1).padStart(2, '0')}`,
        requests: index,
      })),
    }
    document.body.append(element)
    await element.updateComplete
    return element
  }

  const pager = (element: TableElement, variant: 'full' | 'mobile'): LintjePagination =>
    element.shadowRoot!.querySelector(
      `lintje-pagination.lintje-data-table__pagination--${variant}`,
    ) as LintjePagination

  const names = (element: TableElement): string[] =>
    [...element.shadowRoot!.querySelectorAll('.lintje-data-table__full tbody th')].map(
      (cell) => cell.textContent?.trim() ?? '',
    )

  it('is lintje-pagination, as buttons, for each representation with its own page size', async () => {
    const element = await paged()
    const full = pager(element, 'full')
    const mobile = pager(element, 'mobile')
    await full.updateComplete
    expect(full.page).toBe(1)
    expect(full.pageCount).toBe(20)
    expect(full.pageSize).toBe(1)
    expect(full.total).toBe(20)
    expect(full.hasAttribute('href-template')).toBe(false)
    expect(full.shadowRoot!.querySelector('a')).toBeNull()
    expect(mobile.pageCount).toBe(4)
    expect(mobile.pageSize).toBe(5)
  })

  it('shows the chosen page and keeps the pager’s event to itself', async () => {
    const element = await paged()
    const outside: unknown[] = []
    element.addEventListener('lintje-page-change', (event) => outside.push(event))
    const full = pager(element, 'full')
    await full.updateComplete
    full.shadowRoot!.querySelector<HTMLButtonElement>('[aria-label="Ga naar pagina 20"]')!.click()
    await element.updateComplete
    await full.updateComplete
    expect(names(element)).toEqual(['Loket 20'])
    expect(full.page).toBe(20)
    expect(full.shadowRoot!.querySelector('.lintje-pagination__count')?.textContent).toBe(
      '20 van 20 rijen',
    )
    expect(outside).toEqual([])
  })

  it('goes back to the first page when the sort changes', async () => {
    const element = await paged()
    const full = pager(element, 'full')
    await full.updateComplete
    full.shadowRoot!.querySelector<HTMLButtonElement>('[aria-label="Ga naar pagina 3"]')!.click()
    await element.updateComplete
    headerCells(element)[1]!.querySelector('button')!.click()
    await element.updateComplete
    expect(pager(element, 'full').page).toBe(1)
  })

  it('moves back to the last page that still exists when the rows become fewer', async () => {
    const element = await paged()
    const state = element as unknown as { page: number; mobilePage: number }
    state.page = 19
    state.mobilePage = 3
    await element.updateComplete
    expect(names(element)).toEqual(['Loket 20'])
    element.data = { ...element.data, rows: element.data.rows.slice(0, 6) }
    await element.updateComplete
    expect(state.page).toBe(5)
    expect(state.mobilePage).toBe(1)
    expect(names(element)).toEqual(['Loket 06'])
    element.data = { ...element.data, rows: [] }
    await element.updateComplete
    expect(state.page).toBe(0)
    expect(state.mobilePage).toBe(0)
  })
})

// Read from disk, not imported: vitest does not run the CSS pipeline, so an `?inline`
// import comes back empty.
describe('a row is one line', () => {
  it('keeps every body cell on one line, so a value does not break at its hyphen', async () => {
    const { readFileSync } = await import('node:fs')
    const css = readFileSync('src/components/tables/data-table/data-table.css', 'utf8').replace(
      /\/\*[\s\S]*?\*\//g,
      '',
    )
    expect(css).toMatch(/\.lintje-data-table__cell\s*\{[^}]*white-space: nowrap;/)
  })
})

describe('plain, on an application page', () => {
  it('draws the table without a tile, and its states too', async () => {
    const element = document.createElement('lintje-data-table') as TableElement & { plain: boolean }
    element.plain = true
    element.data = { ...structuredClone(data), title: 'Loketten' }
    document.body.append(element)
    await element.updateComplete
    const root = element.shadowRoot as ShadowRoot
    expect(element.hasAttribute('plain')).toBe(true)
    expect(root.querySelector('lintje-tile')).toBeNull()
    expect(root.querySelector('.lintje-data-table__full caption')?.textContent).toBe(data.caption)

    element.data = { ...structuredClone(data), state: 'empty', message: 'Nog geen loketten.' }
    await element.updateComplete
    expect(root.querySelector('.lintje-data-table__full')).toBeNull()
    // Without a tile the table draws the tile's empty state, as a status region filled a frame later.
    await new Promise(requestAnimationFrame)
    await element.updateComplete
    const empty = root.querySelector('.lintje-chart-state--empty .lintje-empty-state')
    expect(empty?.textContent?.trim()).toBe('Nog geen loketten.')
    expect(empty?.getAttribute('role')).toBe('status')
  })

  it('says empty and error in its own words, with the last known value', async () => {
    const element = document.createElement('lintje-data-table') as TableElement & { plain: boolean }
    element.plain = true
    element.data = { ...structuredClone(data), state: 'empty' }
    document.body.append(element)
    await element.updateComplete
    await new Promise(requestAnimationFrame)
    await element.updateComplete
    const root = element.shadowRoot as ShadowRoot
    expect(root.querySelector('.lintje-empty-state')?.textContent?.trim()).toBe('Geen gegevens.')

    element.data = { ...structuredClone(data), state: 'error', lastKnown: '12 om 07:45' }
    await element.updateComplete
    const announcement = root.querySelector('lintje-announcement') as
      | (HTMLElement & { data?: { text: string } })
      | null
    expect(announcement?.data?.text).toBe('Laden mislukt.')
    expect(root.querySelector('.lintje-chart-state__last-known')?.textContent).toBe('12 om 07:45')
  })
})

const frame = (): Promise<void> => new Promise((resolve) => requestAnimationFrame(() => resolve()))

/** What the table's own status region says, after its fill frame. */
async function said(element: TableElement): Promise<string> {
  await element.updateComplete
  await frame()
  await element.updateComplete
  const regions = [...element.shadowRoot!.querySelectorAll('.lintje-data-table > [role="status"]')]
  return regions.map((region) => region.textContent?.trim()).join('')
}

describe('the status region', () => {
  it('says a sort and a page, and names the pager after the caption', async () => {
    const element = document.createElement('lintje-data-table') as TableElement
    element.data = {
      ...structuredClone(data),
      pageSize: 1,
      rows: Array.from({ length: 3 }, (_, index) => ({ name: `Loket ${index}`, requests: index })),
    }
    document.body.append(element)
    await element.updateComplete
    headerCells(element)[1]!.querySelector('button')!.click()
    expect(await said(element)).toBe('Gesorteerd op aanvragen, aflopend.')

    const full = element.shadowRoot!.querySelector(
      'lintje-pagination.lintje-data-table__pagination--full',
    ) as LintjePagination
    expect(full.label).toBe('Paginering Loketten met aanvragen')
    await full.updateComplete
    full.shadowRoot!.querySelector<HTMLButtonElement>('[aria-label="Ga naar pagina 2"]')!.click()
    // The pager says the page, once: the table's own region keeps its last sentence.
    expect(await said(element)).toBe('Gesorteerd op aanvragen, aflopend.')
    await full.updateComplete
    expect(full.shadowRoot!.querySelector('[role="status"]')!.textContent?.trim()).toBe(
      'Pagina 2 van 3',
    )
  })

  it('says it loads on its own from a region that stays, the skeleton only drawn', async () => {
    const element = document.createElement('lintje-data-table') as TableElement
    element.setAttribute('plain', '')
    element.data = structuredClone(data)
    document.body.append(element)
    await element.updateComplete
    const region = (): Element => element.shadowRoot!.querySelector('[role="status"]')!
    const before = region()
    element.data = { ...element.data!, state: 'loading' }
    await element.updateComplete
    await frame()
    await element.updateComplete
    expect(region()).toBe(before)
    expect(region().textContent?.trim()).toBe('Gegevens laden…')
    expect(element.shadowRoot!.querySelectorAll('[role="status"]')).toHaveLength(1)
    expect(
      element.shadowRoot!.querySelector('.lintje-chart-skeleton')!.getAttribute('aria-hidden'),
    ).toBe('true')
  })

  it('says the count after a filter only once the host has loaded it', async () => {
    const element = document.createElement('lintje-data-table') as TableElement
    element.data = {
      ...structuredClone(data),
      totalRows: 2,
      columns: [
        { key: 'name', header: 'Loket', filter: { kind: 'text' } },
        { key: 'requests', header: 'Aanvragen' },
      ],
      filters: { name: 'Utr' },
      rows: [data.rows[0]!],
    }
    document.body.append(element)
    await element.updateComplete
    // The host loads first, then sends the rows the filter leaves.
    element.addEventListener('lintje-filter-change', () => {
      element.data = { ...element.data, filters: {}, state: 'loading' }
    })
    element.shadowRoot!.querySelector<HTMLButtonElement>('.lintje-data-table__chip-clear')!.click()
    expect(await said(element)).toBe('')
    element.data = { ...element.data, state: 'ready', rows: structuredClone(data.rows) }
    expect(await said(element)).toBe('2 van 2 rijen')
  })

  it('starts silent in the tile after the expanded copy closes, and speaks again after', async () => {
    const element = document.createElement('lintje-data-table') as TableElement
    // `expand()` runs the hook the modal's close runs; setting `expanded` would skip it.
    const expand = (open: boolean): void =>
      (element as unknown as { expand(open: boolean): void }).expand(open)
    element.data = { ...structuredClone(data), expandable: true }
    document.body.append(element)
    await element.updateComplete
    headerCells(element)[1]!.querySelector('button')!.click()
    expect(await said(element)).toBe('Gesorteerd op aanvragen, aflopend.')

    expand(true)
    expect(await said(element)).toBe('')
    expand(false)
    expect(await said(element)).toBe('')

    headerCells(element)[1]!.querySelector('button')!.click()
    expect(await said(element)).toBe('Gesorteerd op aanvragen, oplopend.')
  })

  it('says how many rows a filter left when the host gives no total', async () => {
    const element = document.createElement('lintje-data-table') as TableElement
    element.data = {
      ...structuredClone(data),
      columns: [
        { key: 'name', header: 'Loket', filter: { kind: 'text' } },
        { key: 'requests', header: 'Aanvragen' },
      ],
      filters: { name: 'Utr' },
    }
    document.body.append(element)
    await element.updateComplete
    element.addEventListener('lintje-filter-change', () => {
      element.data = { ...element.data, filters: {}, rows: structuredClone(data.rows) }
    })
    element.shadowRoot!.querySelector<HTMLButtonElement>('.lintje-data-table__chip-clear')!.click()
    expect(await said(element)).toBe('2 rijen')
  })
})

describe('a threshold cell', () => {
  it('carries a glyph beside the number, and the words for a screen reader', async () => {
    const element = document.createElement('lintje-data-table') as TableElement
    element.data = {
      ...structuredClone(data),
      columns: [
        { key: 'name', header: 'Loket' },
        {
          key: 'requests',
          header: 'Aanvragen',
          threshold: { value: 25, caution: 10, direction: 'above-is-bad' },
        },
      ],
      rows: [
        { name: 'Utrecht', requests: 12 },
        { name: 'Rotterdam', requests: 30 },
        { name: 'Delft', requests: 2 },
      ],
    } as DataTableData
    document.body.append(element)
    await element.updateComplete
    const cells = [
      // Not the sizer's copy of the widest value.
      ...element.shadowRoot!.querySelectorAll(
        '.lintje-data-table__full tbody:not(.lintje-data-table__sizer) .lintje-threshold-cell',
      ),
    ]
    const glyphs = cells.map((cell) => cell.querySelector('svg')?.getAttribute('aria-hidden'))
    // Delft, Rotterdam, Utrecht: within, over, near the norm.
    expect(glyphs).toEqual([undefined, 'true', 'true'])
    expect(cells.map((cell) => cell.querySelector('.visually-hidden')?.textContent)).toEqual([
      ' · binnen norm',
      ' · boven norm',
      ' · dicht bij norm',
    ])
  })
})

describe('a clickable row', () => {
  it('has its name as its one Tab stop: a button without href, the chosen one current', async () => {
    const element = document.createElement('lintje-data-table') as TableElement
    element.data = { ...structuredClone(data), clickable: true, selectedId: 'Rotterdam' }
    document.body.append(element)
    await element.updateComplete
    const clicks: unknown[] = []
    element.addEventListener('lintje-row-click', (event) => clicks.push(event))
    const rows = [
      ...element.shadowRoot!.querySelectorAll<HTMLElement>(
        '.lintje-data-table__full .lintje-data-table__row',
      ),
    ]
    expect(rows).toHaveLength(2)
    expect(rows.every((row) => !row.hasAttribute('tabindex'))).toBe(true)
    expect(rows.every((row) => !row.hasAttribute('aria-selected'))).toBe(true)
    // Utrecht, then the chosen Rotterdam.
    const names = ['Utrecht', 'Rotterdam'].map((name) =>
      rows
        .find((row) => row.textContent?.includes(name))!
        .querySelector<HTMLElement>('.lintje-data-table__open')!,
    )
    expect(names[0]!.tagName).toBe('BUTTON')
    expect(names[0]!.hasAttribute('aria-current')).toBe(false)
    expect(names[1]!.getAttribute('aria-current')).toBe('true')
    // The button's click (Enter, space or a pointer) is the row's.
    ;(names[0] as HTMLElement).click()
    expect(clicks).toHaveLength(1)
    const phone = [...element.shadowRoot!.querySelectorAll('.lintje-data-table__mobile-row')].find(
      (row) => row.textContent?.includes('Rotterdam'),
    )!
    expect(phone.hasAttribute('tabindex')).toBe(false)
    expect(phone.querySelector('.lintje-data-table__open')!.getAttribute('aria-current')).toBe(
      'true',
    )
  })

  it('leaves Enter on the name button to that button', async () => {
    const element = document.createElement('lintje-data-table') as TableElement
    element.data = { ...structuredClone(data), clickable: true, openable: true }
    document.body.append(element)
    await element.updateComplete
    const clicks: unknown[] = []
    element.addEventListener('lintje-row-click', (event) => clicks.push(event))
    const open = element.shadowRoot!.querySelector<HTMLElement>(
      '.lintje-data-table__full .lintje-data-table__open',
    )!
    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
    open.dispatchEvent(enter)
    expect(enter.defaultPrevented).toBe(false)
    expect(clicks).toEqual([])
    // The opener is the Tab stop; the row's own click is the pointer's.
    const row = element.shadowRoot!.querySelector<HTMLElement>('.lintje-data-table__full tbody tr')!
    expect(row.hasAttribute('tabindex')).toBe(false)
    const mobileRow = element.shadowRoot!.querySelector('.lintje-data-table__mobile-row')!
    expect(mobileRow.hasAttribute('aria-selected')).toBe(false)
  })
})

describe('a row with an href', () => {
  afterEach(() => vi.restoreAllMocks())

  const linked = async (extra: Partial<DataTableData> = {}): Promise<TableElement> => {
    const element = document.createElement('lintje-data-table') as TableElement
    element.data = {
      ...structuredClone(data),
      rows: [{ name: 'Utrecht', requests: 12, note: 'a', href: '?loket=utrecht' }, data.rows[1]],
      clickable: true,
      ...extra,
    }
    document.body.append(element)
    await element.updateComplete
    return element
  }
  const row = (element: TableElement, name: string) =>
    [
      ...element.shadowRoot!.querySelectorAll<HTMLElement>('.lintje-data-table__full tbody tr'),
    ].find((tr) => tr.textContent?.includes(name))!
  const stub = () => vi.spyOn(window.location, 'assign').mockImplementation(() => {})
  const heard = (element: TableElement, name: string) => {
    const details: unknown[] = []
    element.addEventListener(name, (event) => details.push((event as CustomEvent).detail))
    return details
  }

  it('goes there after lintje-row-click when nobody cancels it, from the row and its name', async () => {
    const assign = stub()
    const element = await linked()
    const clicks = heard(element, 'lintje-row-click')
    const navigations = heard(element, 'lintje-navigate')
    row(element, 'Utrecht').click()
    expect(clicks).toEqual([{ id: 'Utrecht', label: 'Utrecht', href: '?loket=utrecht' }])
    expect(assign).toHaveBeenCalledWith('?loket=utrecht')
    // The name is the row's link, the Tab stop: on it the browser follows the href itself.
    const link = row(element, 'Utrecht').querySelector('a.lintje-data-table__open')!
    expect(link.getAttribute('href')).toBe('?loket=utrecht')
    const click = new MouseEvent('click', { bubbles: true, composed: true, cancelable: true })
    link.dispatchEvent(click)
    expect(clicks).toHaveLength(2)
    expect(navigations).toHaveLength(2)
    expect(click.defaultPrevented).toBe(false)
    expect(assign).toHaveBeenCalledTimes(1)
  })

  it('stays when the host cancels the event', async () => {
    const assign = stub()
    const element = await linked()
    element.addEventListener('lintje-row-click', (event) => event.preventDefault())
    row(element, 'Utrecht').click()
    expect(assign).not.toHaveBeenCalled()
    const click = new MouseEvent('click', { bubbles: true, composed: true, cancelable: true })
    row(element, 'Utrecht').querySelector('a')!.dispatchEvent(click)
    expect(click.defaultPrevented).toBe(true)
  })

  it('opens it in a new tab on a modifier or middle click, without lintje-row-click', async () => {
    const assign = stub()
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    const element = await linked()
    const clicks = heard(element, 'lintje-row-click')
    const navigations = heard(element, 'lintje-navigate')
    row(element, 'Utrecht').dispatchEvent(new MouseEvent('click', { ctrlKey: true }))
    const middle = new MouseEvent('auxclick', { button: 1, cancelable: true })
    row(element, 'Utrecht').dispatchEvent(middle)
    // The right button opens the context menu, nothing else.
    row(element, 'Utrecht').dispatchEvent(new MouseEvent('auxclick', { button: 2 }))
    expect(clicks).toEqual([])
    expect(navigations).toEqual([
      { href: '?loket=utrecht', newTab: true },
      { href: '?loket=utrecht', newTab: true },
    ])
    expect(open).toHaveBeenCalledTimes(2)
    expect(open).toHaveBeenCalledWith('?loket=utrecht', '_blank', 'noopener')
    expect(middle.defaultPrevented).toBe(true)
    expect(assign).not.toHaveBeenCalled()
  })

  it('opens no tab when the host cancels lintje-navigate', async () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    const element = await linked()
    element.addEventListener('lintje-navigate', (event) => event.preventDefault())
    row(element, 'Utrecht').dispatchEvent(new MouseEvent('click', { ctrlKey: true }))
    expect(open).not.toHaveBeenCalled()
  })

  it('only sends the event for a row without one, also with a modifier', async () => {
    const assign = stub()
    const element = await linked()
    const clicks = heard(element, 'lintje-row-click')
    row(element, 'Rotterdam').click()
    row(element, 'Rotterdam').dispatchEvent(new MouseEvent('click', { ctrlKey: true }))
    row(element, 'Rotterdam').dispatchEvent(new MouseEvent('auxclick', { button: 1 }))
    expect(clicks).toEqual([
      { id: 'Rotterdam', label: 'Rotterdam' },
      { id: 'Rotterdam', label: 'Rotterdam' },
    ])
    expect(assign).not.toHaveBeenCalled()
  })

  it('goes there from the name of an openable row too, unless cancelled', async () => {
    const assign = stub()
    const element = await linked({ clickable: false, openable: true })
    const opens = heard(element, 'lintje-row-open')
    const name = row(element, 'Utrecht').querySelector<HTMLElement>('.lintje-data-table__open')!
    name.click()
    expect(opens).toEqual([{ id: 'Utrecht', label: 'Utrecht', href: '?loket=utrecht' }])
    expect(assign).toHaveBeenCalledWith('?loket=utrecht')
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    name.dispatchEvent(new MouseEvent('click', { metaKey: true }))
    expect(opens).toHaveLength(1)
    expect(open).toHaveBeenCalledWith('?loket=utrecht', '_blank', 'noopener')
    element.addEventListener('lintje-row-open', (event) => event.preventDefault())
    name.click()
    expect(assign).toHaveBeenCalledTimes(1)
  })
})

describe('the phone representation', () => {
  const wide: DataTableData = {
    ...structuredClone(data),
    columns: [
      { key: 'name', header: 'Loket' },
      { key: 'requests', header: 'Aanvragen', mobileMeasure: true },
      { key: 'note', header: 'Toelichting' },
      { key: 'staff', header: 'Medewerkers' },
    ],
    rows: [
      { name: 'Utrecht', requests: 12, note: 'a', staff: null },
      { name: 'Rotterdam', requests: 30, note: 'b', staff: 4 },
    ],
    rowActions: [{ value: 'openen', label: 'Openen' }],
  }

  async function phone(extra: Partial<DataTableData> = {}): Promise<TableElement> {
    const element = document.createElement('lintje-data-table') as TableElement
    element.data = { ...structuredClone(wide), ...extra }
    document.body.append(element)
    await element.updateComplete
    return element
  }

  const mobile = (element: TableElement): HTMLTableElement =>
    element.shadowRoot!.querySelector('.lintje-data-table__mobile') as HTMLTableElement

  it('keeps the row menu and opens the other columns under the row', async () => {
    const element = await phone()
    const table = mobile(element)
    const menus = table.querySelectorAll('tbody lintje-menu-button')
    expect(menus.length).toBe(2)
    // Sorted on the name: Rotterdam, then Utrecht.
    expect(menus[1]!.getAttribute('label')).toBe('Acties voor Utrecht')

    const toggle = table.querySelectorAll<HTMLButtonElement>(
      '.lintje-data-table__mobile-toggle',
    )[1]!
    expect(toggle.getAttribute('aria-label')).toBe('Alle gegevens van Utrecht')
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    const detail = table.querySelector(`#${toggle.getAttribute('aria-controls')}`) as HTMLElement
    expect(detail.hidden).toBe(true)

    toggle.click()
    await element.updateComplete
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(detail.hidden).toBe(false)
    const list = detail.querySelector('lintje-description-list') as HTMLElement & {
      items: { label: string; value: unknown }[]
    }
    // A missing value stays missing, never 0 (rule 15).
    expect(list.items).toEqual([
      { label: 'Toelichting', value: 'a' },
      { label: 'Medewerkers', value: null },
    ])
  })

  it('sorts on every column from the Sorteren menu, and says which', async () => {
    const element = await phone()
    const menu = element.shadowRoot!.querySelector(
      '.lintje-data-table__sort-menu',
    ) as HTMLElement & {
      items: { value?: string; checked?: boolean }[]
    }
    expect(menu.items.filter((item) => item.value?.startsWith('column:')).length).toBe(4)
    const sorts: unknown[] = []
    element.addEventListener('lintje-sort-change', (event) =>
      sorts.push((event as CustomEvent).detail),
    )
    menu.dispatchEvent(new CustomEvent('lintje-action', { detail: { value: 'column:staff' } }))
    await element.updateComplete
    menu.dispatchEvent(new CustomEvent('lintje-action', { detail: { value: 'direction:asc' } }))
    await element.updateComplete
    expect(sorts).toEqual([
      { key: 'staff', direction: 'desc' },
      { key: 'staff', direction: 'asc' },
    ])
    expect(await said(element)).toBe('Gesorteerd op medewerkers, oplopend.')
  })

  it('marks the measure header sorted only when the sort is on it', async () => {
    const element = await phone()
    const header = (): HTMLElement => mobile(element).querySelectorAll('thead th')[1] as HTMLElement
    expect(header().getAttribute('aria-sort')).toBe('none')
    // Both arrows stand in their box; neither is the sorted one.
    expect(header().querySelector('.lintje-data-table__sort-icon')?.textContent).toBe('▲▼')
    expect(header().querySelector('.lintje-data-table__sort-icon .is-on')).toBeNull()
    header().querySelector('button')!.click()
    await element.updateComplete
    expect(header().getAttribute('aria-sort')).toBe('descending')
    expect(header().querySelector('.lintje-data-table__sort-icon .is-on')?.textContent).toBe('▼')
    expect(header().querySelector('.lintje-data-table__sort-icon .is-off')?.textContent).toBe('▲')
  })
})

describe('the focus when its control leaves', () => {
  const active = (element: TableElement): Element | null => element.shadowRoot!.activeElement

  it('goes from the last chip’s cross to its column’s funnel', async () => {
    const element = document.createElement('lintje-data-table') as TableElement
    element.data = {
      ...structuredClone(data),
      columns: [
        { key: 'name', header: 'Loket', filter: { kind: 'text' } },
        { key: 'requests', header: 'Aanvragen' },
      ],
      filters: { name: 'Utr' },
    }
    document.body.append(element)
    await element.updateComplete
    const cross = element.shadowRoot!.querySelector<HTMLButtonElement>(
      '.lintje-data-table__chip-clear',
    )!
    cross.focus()
    cross.click()
    await element.updateComplete
    await element.updateComplete
    expect(active(element)?.classList.contains('lintje-data-table__funnel')).toBe(true)
  })

  it('says when "Selectie opheffen" empties the selection', async () => {
    const element = document.createElement('lintje-data-table') as TableElement
    element.data = {
      ...structuredClone(data),
      selectable: true,
      checkedIds: ['Utrecht'],
      bulkActions: [{ value: 'toewijzen', label: 'Toewijzen' }],
    }
    document.body.append(element)
    await element.updateComplete
    // happy-dom cannot hold focus inside a nested shadow root; the browser test checks where it goes.
    element.shadowRoot!.querySelector<HTMLElement>('.lintje-data-table__selection-clear')!.click()
    expect(await said(element)).toBe('Selectie opgeheven')
    expect(element.shadowRoot!.querySelector('.lintje-data-table__selection')).toBeNull()
  })
})

describe('a date column', () => {
  it('sorts by the date, not by the text of the day', async () => {
    const element = document.createElement('lintje-data-table') as TableElement
    element.data = {
      caption: 'Afspraken',
      columns: [
        { key: 'name', header: 'Afspraak' },
        { key: 'on', header: 'Datum', editor: { kind: 'date' } },
      ],
      rows: [
        { name: 'Maart', on: '02-03-2026' },
        { name: 'Januari', on: '15-01-2026' },
        { name: 'Leeg', on: null },
        { name: 'December', on: '31-12-2025' },
      ],
      rowKey: 'name',
      defaultSort: { key: 'on', direction: 'asc' },
    }
    document.body.append(element)
    await element.updateComplete
    const table = element.shadowRoot?.querySelector('.lintje-data-table__full')
    const rows = table?.querySelectorAll('tbody:not(.lintje-data-table__sizer) tr') ?? []
    const names = [...rows].map((row) => row.firstElementChild?.textContent?.trim())
    expect(names).toEqual(['Leeg', 'December', 'Januari', 'Maart'])
  })
})

describe('the expanded table', () => {
  it('shares columns and selection across both layouts and copies, then rebuilds on change', async () => {
    const element = (await mount()) as TableElement & { expanded: boolean; hiddenKeys: string[] }
    const shown = vi.spyOn(TableColumns.prototype, 'shown')
    const scope = vi.spyOn(TableSelection.prototype, 'scope')
    try {
      element.data = { ...element.data, expandable: true, selectable: true, columnChooser: true }
      element.expanded = true
      await element.updateComplete
      expect(element.shadowRoot?.querySelectorAll('.lintje-data-table__full')).toHaveLength(2)
      expect(shown).toHaveBeenCalledOnce()
      expect(scope).toHaveBeenCalledOnce()
      element.hiddenKeys = ['note']
      await element.updateComplete
      expect(shown).toHaveBeenCalledTimes(2)
      expect(shown.mock.calls[1]?.[1]).toEqual(['note'])
    } finally {
      shown.mockRestore()
      scope.mockRestore()
    }
  })

  it('sorts and groups once for the tile and modal together', async () => {
    const element = (await mount()) as TableElement & { expanded: boolean }
    const sort = vi.spyOn(model, 'sortRows')
    const group = vi.spyOn(model, 'groupRows')
    try {
      element.data = { ...element.data, expandable: true, groupBy: 'note' }
      element.expanded = true
      await element.updateComplete
      expect(element.shadowRoot?.querySelectorAll('.lintje-data-table__full')).toHaveLength(2)
      expect(sort).toHaveBeenCalledTimes(1)
      expect(group).toHaveBeenCalledTimes(1)
    } finally {
      sort.mockRestore()
      group.mockRestore()
    }
  })

  it('keeps every id once in the shadow root, the edit hint among them', async () => {
    const element = document.createElement('lintje-data-table') as TableElement & {
      expanded: boolean
    }
    element.data = {
      ...structuredClone(data),
      expandable: true,
      columns: [
        { key: 'name', header: 'Loket' },
        { key: 'requests', header: 'Aanvragen', editor: { kind: 'number' } },
      ],
    }
    document.body.append(element)
    await element.updateComplete
    element.expanded = true
    await element.updateComplete
    const root = element.shadowRoot as ShadowRoot
    expect(root.querySelectorAll('.lintje-data-table__full')).toHaveLength(2)
    const ids = [...root.querySelectorAll('[id]')].map((node) => node.id)
    expect(ids.filter((id, index) => ids.indexOf(id) !== index)).toEqual([])
    const hint = root.querySelector('td[aria-describedby]')?.getAttribute('aria-describedby')
    expect(hint && root.getElementById(hint)).toBeTruthy()
  })
})

describe('a truncated column', () => {
  const note = 'Controle aan de F-pier vertraagd door een storing in de poortjes'

  async function mountTruncated(extra: Partial<DataTableData> = {}): Promise<TableElement> {
    const element = document.createElement('lintje-data-table') as TableElement
    element.data = {
      caption: 'Loketten met een lange toelichting',
      columns: [
        { key: 'name', header: 'Loket' },
        { key: 'note', header: 'Toelichting', truncate: true },
      ],
      rows: [
        { name: 'Utrecht', note },
        { name: 'Zwolle', note: null },
      ],
      rowKey: 'name',
      ...extra,
    }
    document.body.append(element)
    await element.updateComplete
    return element
  }

  const noteCell = (element: TableElement, name: string): HTMLElement => {
    const rows = element.shadowRoot!.querySelectorAll('.lintje-data-table__full tbody tr')
    const row = [...rows].find(
      (candidate) => candidate.querySelector('th')?.textContent?.trim() === name,
    )
    return row!.querySelector('td') as HTMLElement
  }

  it('hides the drawn copy, with the whole value in its title and for a reader', async () => {
    const cell = noteCell(await mountTruncated(), 'Utrecht')
    expect(cell.classList.contains('lintje-data-table__cell--truncate')).toBe(true)
    const drawn = cell.querySelector('.lintje-data-table__cell-text')!
    expect(drawn.getAttribute('aria-hidden')).toBe('true')
    expect(drawn.getAttribute('title')).toBe(note)
    expect(drawn.textContent?.trim()).toBe(note)
    expect(cell.querySelector(':scope > .visually-hidden')?.textContent).toBe(note)
  })

  it('draws a missing value as the dash, said once', async () => {
    const cell = noteCell(await mountTruncated(), 'Zwolle')
    expect(cell.querySelector('.lintje-data-table__cell-text')).toBeNull()
    expect(cell.querySelectorAll('.visually-hidden')).toHaveLength(1)
    expect(cell.querySelector('.visually-hidden')?.textContent).toBe('geen gegevens')
  })

  it('leaves the phone representation whole', async () => {
    const element = await mountTruncated()
    const mobile = element.shadowRoot!.querySelector('.lintje-data-table__mobile')!
    expect(mobile.querySelector('.lintje-data-table__cell-text')).toBeNull()
    expect(mobile.querySelector('.lintje-data-table__mobile-measure')?.textContent?.trim()).toBe(
      note,
    )
  })

  it('cuts a file name in its middle with `middle`, and any other value at its end', async () => {
    const file = 'begroting-2026-versie-2-definitief.pdf'
    const element = await mountTruncated({
      columns: [
        { key: 'name', header: 'Loket' },
        { key: 'note', header: 'Bestand', truncate: 'middle' },
        { key: 'day', header: 'Datum', truncate: 'middle', format: 'date' },
        { key: 'size', header: 'Grootte', truncate: 'middle', unit: 'kB' },
      ],
      rows: [{ name: 'Utrecht', note: file, day: '2026-01-05', size: 'ongeveer-twaalfhonderd' }],
    })
    const [name, day, size] = [
      ...element.shadowRoot!.querySelectorAll<HTMLElement>(
        '.lintje-data-table__full tbody .lintje-data-table__cell-text',
      ),
    ]
    expect(name!.classList.contains('lintje-middle-cut')).toBe(true)
    expect(name!.querySelector('.lintje-middle-cut__tail')!.textContent).toBe('nitief.pdf')
    expect(name!.textContent).toBe(file)
    expect(name!.getAttribute('title')).toBe(file)
    expect(name!.closest('td')!.classList.contains('lintje-data-table__cell--truncate')).toBe(true)
    expect(day!.classList.contains('lintje-middle-cut')).toBe(false)
    expect(size!.classList.contains('lintje-middle-cut')).toBe(false)
  })

  it('truncates a name that opens its row inside the button', async () => {
    const element = await mountTruncated({
      columns: [{ key: 'name', header: 'Loket', truncate: true }],
      openable: true,
    })
    const name = element.shadowRoot!.querySelector('.lintje-data-table__full tbody th')!
    expect(name.classList.contains('lintje-data-table__cell--truncate')).toBe(true)
    const button = name.querySelector('.lintje-data-table__open')!
    expect(button.querySelector('.visually-hidden')?.textContent).toBe('Utrecht')
  })
})

describe('a compact change column with a tooltip template', () => {
  async function mountWithTooltip(tooltip: string): Promise<Map<string, HTMLElement>> {
    const element = document.createElement('lintje-data-table') as TableElement
    element.data = {
      caption: 'Loketten met hun trend',
      columns: [
        { key: 'name', header: 'Loket' },
        { key: 'requests', header: 'Aanvragen' },
        { key: 'change', header: 'Trend', format: 'change-compact', decimals: 1, tooltip },
      ],
      rows: [
        { name: 'Utrecht', requests: 1250, change: 4.2, previous: 1200 },
        { name: 'Zwolle', requests: 300, change: -2, previous: null },
      ],
      rowKey: 'name',
    }
    document.body.append(element)
    await element.updateComplete
    const cells = new Map<string, HTMLElement>()
    for (const row of element.shadowRoot!.querySelectorAll('.lintje-data-table__full tbody tr')) {
      const name = row.querySelector('th')?.textContent?.trim()
      const cell = row.querySelectorAll('td')[1] as HTMLElement | undefined
      if (name && cell) cells.set(name, cell)
    }
    return cells
  }

  it('fills the template from the row, each value read the way its column reads it', async () => {
    const cells = await mountWithTooltip(
      '{change} tegenover vorige week · {requests} nu, was {previous}',
    )
    const words = '▲ +4,2% tegenover vorige week · 1.250 nu, was 1200'
    const utrecht = cells.get('Utrecht')!
    expect(utrecht.querySelector('.lintje-data-table__change')?.getAttribute('title')).toBe(words)
    expect(utrecht.querySelector('.lintje-data-table__change-words')?.textContent).toBe(words)
    expect(utrecht.querySelector('.visually-hidden')?.textContent).toBe(words)
  })

  it('reads a gap in the row as a dash', async () => {
    const cells = await mountWithTooltip('{change} · was {previous}')
    expect(
      cells.get('Zwolle')?.querySelector('.lintje-data-table__change')?.getAttribute('title'),
    ).toBe('▼ -2,0% · was —')
  })

  it('is ignored by a column that is not compact', async () => {
    const element = document.createElement('lintje-data-table') as TableElement
    element.data = {
      caption: 'Loketten met hun trend',
      columns: [
        { key: 'name', header: 'Loket' },
        { key: 'change', header: 'Trend', format: 'change', tooltip: '{change} en meer' },
      ],
      rows: [{ name: 'Utrecht', change: 4 }],
      rowKey: 'name',
    }
    document.body.append(element)
    await element.updateComplete
    const cell = element.shadowRoot!.querySelector('.lintje-data-table__full tbody td')!
    expect(cell.querySelector('[title]')).toBeNull()
    expect(cell.querySelector('.lintje-data-table__change-words')).toBeNull()
  })
})

describe('a compact change column', () => {
  async function cellsByName(): Promise<{
    element: TableElement
    cells: Map<string, HTMLElement>
  }> {
    const element = document.createElement('lintje-data-table') as TableElement
    element.data = {
      caption: 'Loketten met hun trend',
      columns: [
        { key: 'name', header: 'Loket' },
        { key: 'change', header: 'T.o.v. vorige week', format: 'change-compact', decimals: 1 },
      ],
      rows: [
        { name: 'Utrecht', change: 4.2 },
        { name: 'Rotterdam', change: -1.4 },
        { name: 'Zwolle', change: 0 },
      ],
      rowKey: 'name',
    }
    document.body.append(element)
    await element.updateComplete
    const cells = new Map<string, HTMLElement>()
    for (const row of element.shadowRoot!.querySelectorAll('.lintje-data-table__full tbody tr')) {
      const name = row.querySelector('th')?.textContent?.trim()
      const cell = row.querySelector('td')
      if (name && cell) cells.set(name, cell)
    }
    return { element, cells }
  }

  it('shows the glyph alone, in the tone of `change`', async () => {
    const { cells } = await cellsByName()
    const glyph = (name: string) => cells.get(name)!.querySelector('.lintje-data-table__change')!
    expect(glyph('Utrecht').textContent).toBe('▲')
    expect(glyph('Utrecht').classList.contains('lintje-data-table__change--up')).toBe(true)
    expect(glyph('Rotterdam').textContent).toBe('▼')
    expect(glyph('Rotterdam').classList.contains('lintje-data-table__change--down')).toBe(true)
    expect(glyph('Zwolle').textContent).toBe('●')
    expect(glyph('Zwolle').classList.contains('lintje-data-table__change--flat')).toBe(true)
  })

  it('keeps the whole change for a reader', async () => {
    const { cells } = await cellsByName()
    for (const cell of cells.values()) {
      expect(cell.querySelector('.lintje-data-table__change')?.getAttribute('aria-hidden')).toBe(
        'true',
      )
    }
    expect(cells.get('Utrecht')?.querySelector('.visually-hidden')?.textContent).toBe('▲ +4,2%')
    expect(cells.get('Rotterdam')?.querySelector('.visually-hidden')?.textContent).toBe('▼ -1,4%')
    expect(cells.get('Zwolle')?.querySelector('.visually-hidden')?.textContent).toBe('● 0,0%')
  })

  it('aligns right like a number', async () => {
    const { cells } = await cellsByName()
    expect(cells.get('Utrecht')?.classList.contains('lintje-data-table__cell--align-right')).toBe(
      true,
    )
  })

  it('puts the whole change in the glyph’s tooltip, and keeps the words for the keyboard', async () => {
    const { cells } = await cellsByName()
    const utrecht = cells.get('Utrecht')!
    expect(utrecht.querySelector('.lintje-data-table__change')?.getAttribute('title')).toBe(
      '▲ +4,2%',
    )
    const words = utrecht.querySelector('.lintje-data-table__change-words')!
    expect(words.textContent).toBe('▲ +4,2%')
    expect(words.getAttribute('aria-hidden')).toBe('true')
  })

  it('shows the change whole as the phone row’s measure', async () => {
    const { element } = await cellsByName()
    const measures = [
      ...element.shadowRoot!.querySelectorAll(
        '.lintje-data-table__mobile .lintje-data-table__mobile-measure',
      ),
    ].map((measure) => measure.textContent?.trim())
    expect(measures).toContain('▲ +4,2%')
  })
})

describe('data without columns yet', () => {
  afterEach(() => vi.restoreAllMocks())

  // A host that draws the table before the columns are known sends only what it has.
  const early = (extra: Partial<DataTableData> = {}): DataTableData =>
    ({ rows: [], state: 'loading', ...extra }) as unknown as DataTableData

  async function mountEarly(extra: Partial<DataTableData> = {}): Promise<TableElement> {
    const element = document.createElement('lintje-data-table') as TableElement
    element.data = early(extra)
    document.body.append(element)
    await element.updateComplete
    return element
  }

  it('draws the loading state and does not throw', async () => {
    const element = await mountEarly()
    const root = element.shadowRoot!
    expect(root.querySelector('lintje-tile')?.getAttribute('state')).toBe('loading')
    expect(root.querySelector('[slot="loading"]')).not.toBeNull()
    expect(root.querySelector('.lintje-data-table__full')).toBeNull()
  })

  it('draws the table when the columns and rows come', async () => {
    const element = await mountEarly()
    element.data = structuredClone(data)
    await element.updateComplete
    expect(headerCells(element)).toHaveLength(3)
    expect(element.shadowRoot!.querySelectorAll('.lintje-data-table__full tbody th')).toHaveLength(
      2,
    )
  })

  it('downloads without throwing', async () => {
    const element = await mountEarly({ download: { filename: 'loketten' } })
    let file: Blob | undefined
    vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
      file = blob as Blob
      return 'blob:loketten'
    })
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    expect(() => (element as unknown as { csv(): void }).csv()).not.toThrow()
    expect(file).toBeDefined()
  })
})

describe('a slot column', () => {
  const slotData: DataTableData = {
    caption: 'Bestellingen',
    columns: [
      { key: 'name', header: 'Artikel', slot: true },
      { key: 'count', header: 'Aantal', slot: true },
    ],
    rows: [
      { name: 'Pennen', count: 12 },
      { name: 'Mappen', count: 4 },
    ],
    rowKey: 'name',
    clickable: true,
  }

  async function mountSlots(): Promise<TableElement> {
    const element = document.createElement('lintje-data-table') as TableElement
    element.data = structuredClone(slotData)
    document.body.append(element)
    await element.updateComplete
    return element
  }

  afterEach(() => document.body.replaceChildren())

  it('names a slot per cell, with the value as its fallback', async () => {
    const element = await mountSlots()
    const full = element.shadowRoot!.querySelector('.lintje-data-table__full')!
    const slot = full.querySelector<HTMLSlotElement>('slot[name="count-Pennen"]')
    expect(slot).not.toBeNull()
    expect(slot!.textContent?.trim()).toBe('12')
  })

  it('draws each slot once, and never in the name column', async () => {
    const element = await mountSlots()
    expect(element.shadowRoot!.querySelectorAll('slot[name="count-Pennen"]')).toHaveLength(1)
    expect(element.shadowRoot!.querySelector('slot[name="name-Pennen"]')).toBeNull()
  })
})

describe('lintje-data-table level', () => {
  it('hands the heading level a host asks for to its tile', async () => {
    const element = await mount()
    const tile = (): Element | null => element.shadowRoot!.querySelector('lintje-tile')
    expect(tile()?.hasAttribute('level')).toBe(false)
    ;(element as TableElement & { level?: number }).level = 2
    await element.updateComplete
    expect(tile()?.getAttribute('level')).toBe('2')
  })
})

describe('a change column where rising is bad', () => {
  async function changes(
    format: 'change' | 'change-compact',
    inverted?: boolean,
  ): Promise<Map<string, Element>> {
    const element = document.createElement('lintje-data-table') as TableElement
    element.data = {
      caption: 'Wachttijd per loket',
      columns: [
        { key: 'name', header: 'Loket' },
        { key: 'change', header: 'T.o.v. vorige week', format, inverted },
      ],
      rows: [
        { name: 'Utrecht', change: 4 },
        { name: 'Zwolle', change: -3 },
      ],
      rowKey: 'name',
    }
    document.body.append(element)
    await element.updateComplete
    const spans = new Map<string, Element>()
    for (const row of element.shadowRoot!.querySelectorAll('.lintje-data-table__full tbody tr')) {
      const name = row.querySelector('th')?.textContent?.trim()
      const span = row.querySelector('.lintje-data-table__change')
      if (name && span) spans.set(name, span)
    }
    return spans
  }

  for (const format of ['change', 'change-compact'] as const) {
    it(`swaps the tone with \`inverted\` (${format}), the direction stays`, async () => {
      const spans = await changes(format, true)
      const up = spans.get('Utrecht')!.classList
      expect(up.contains('lintje-data-table__change--up')).toBe(true)
      expect(up.contains('lintje-data-table__change--inverted')).toBe(true)
      const down = spans.get('Zwolle')!.classList
      expect(down.contains('lintje-data-table__change--down')).toBe(true)
      expect(down.contains('lintje-data-table__change--inverted')).toBe(true)
    })

    it(`is not inverted without \`inverted\` (${format})`, async () => {
      const spans = await changes(format)
      for (const span of spans.values()) {
        expect(span.classList.contains('lintje-data-table__change--inverted')).toBe(false)
      }
      expect(spans.size).toBe(2)
    })
  }
})

describe('the order of text and the sign of a change', () => {
  async function mountWith(table: DataTableData): Promise<TableElement> {
    const element = document.createElement('lintje-data-table') as TableElement
    element.data = table
    document.body.append(element)
    await element.updateComplete
    return element
  }

  function rowTexts(element: TableElement): string[] {
    const rows = element.shadowRoot!.querySelectorAll(
      '.lintje-data-table__full tbody:not(.lintje-data-table__sizer) tr',
    )
    return [...rows].map((row) =>
      [...row.querySelectorAll('th, td')].map((cell) => cell.textContent?.trim()).join(' | '),
    )
  }

  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('sorts text with numbers in it in the order a reader counts', async () => {
    const element = await mountWith({
      caption: 'Loketten',
      columns: [{ key: 'name', header: 'Loket' }],
      rows: [{ name: 'Loket 2' }, { name: 'Loket 10' }, { name: 'Loket 1' }],
      rowKey: 'name',
      sort: { key: 'name', direction: 'asc' },
    })
    expect(rowTexts(element)).toEqual(['Loket 1', 'Loket 2', 'Loket 10'])
  })

  it('takes the glyph, sign and tone of a change from the value it shows', async () => {
    const element = await mountWith({
      caption: 'Wijziging',
      columns: [
        { key: 'name', header: 'Loket' },
        { key: 'c', header: 'Wijziging', format: 'change', decimals: 1 },
      ],
      rows: [
        { name: 'A', c: -0.04 },
        { name: 'B', c: 0.04 },
        { name: 'C', c: 0.06 },
      ],
      rowKey: 'name',
      sort: { key: 'name', direction: 'asc' },
    })
    expect(rowTexts(element)).toEqual(['A | ● 0,0%', 'B | ● 0,0%', 'C | ▲ +0,1%'])
    const changes = element.shadowRoot!.querySelectorAll(
      '.lintje-data-table__full tbody:not(.lintje-data-table__sizer) .lintje-data-table__change',
    )
    expect([...changes].map((change) => /--(up|down|flat)\b/.exec(change.className)?.[1])).toEqual([
      'flat',
      'flat',
      'up',
    ])
  })

  it('draws no arrow in a compact change that shows as 0', async () => {
    const element = await mountWith({
      caption: 'Wijziging',
      columns: [
        { key: 'name', header: 'Loket' },
        { key: 'c', header: 'Wijziging', format: 'change-compact', decimals: 1 },
      ],
      rows: [{ name: 'A', c: -0.04 }],
      rowKey: 'name',
    })
    const glyph = element.shadowRoot!.querySelector('.lintje-data-table__change--compact')!
    expect(glyph.textContent).toBe('●')
    expect(glyph.getAttribute('title')).toBe('● 0,0%')
  })
})

describe('a table grouped on its first column', () => {
  const data: DataTableData = {
    caption: 'Aanvragen',
    rowKey: 'id',
    groupBy: 'service',
    selectable: true,
    columnChooser: true,
    rowActions: [{ value: 'open', label: 'Openen' }],
    columns: [
      { key: 'service', header: 'Dienst' },
      { key: 'name', header: 'Naam' },
      { key: 'count', header: 'Aantal' },
    ],
    rows: [
      { id: '1', service: 'Noord', name: 'Anna', count: 3 },
      { id: '2', service: 'Noord', name: 'Carla', count: 5 },
    ],
  }

  it('names a row after its first shown column', async () => {
    const element = Object.assign(document.createElement('lintje-data-table'), { data })
    document.body.append(element)
    await element.updateComplete
    const root = element.shadowRoot!
    const table = root.querySelector('.lintje-data-table__full')!
    const boxes = [...table.querySelectorAll('tbody .lintje-choice__label')].map((label) =>
      label.textContent!.trim(),
    )
    expect(boxes).toContain('Anna selecteren')
    expect(boxes).toContain('Carla selecteren')
    expect(
      [...table.querySelectorAll('tbody [aria-label], tbody [label]')]
        .map((item) => item.getAttribute('aria-label') ?? item.getAttribute('label') ?? '')
        .filter((name) => name.includes('Noord')),
    ).toEqual([])

    const changes: unknown[] = []
    element.addEventListener('lintje-columns-change', (event) =>
      changes.push((event as CustomEvent).detail),
    )
    root.querySelector<HTMLElement>('.lintje-data-table__chooser-button')!.click()
    await element.updateComplete
    expect(root.querySelector('.lintje-data-table__chooser-note')!.textContent).toBe(
      'Naam staat altijd vooraan.',
    )
    const list = root.querySelector('lintje-sortable-list')!
    expect(list.items.map((item) => item.label)).toEqual(['Aantal'])
    list.dispatchEvent(new CustomEvent('lintje-checked-change', { detail: { ids: [] } }))
    expect(changes).toEqual([{ order: ['name', 'count'], hidden: ['count'] }])
    element.remove()
  })
})
