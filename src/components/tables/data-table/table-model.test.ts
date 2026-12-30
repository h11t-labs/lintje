import type { DataTableData } from '../../../types'
import { buildTableModel } from './table-view'
import { expect, it, vi } from 'vitest'
import { TableColumns } from './table-columns'
import { groupRows, sortRows, tablePages } from './table-model'
import { TableSelection, toggleScope } from './table-selection'

it('infers a sparse column once across sorting and alignment, then starts fresh for new data', () => {
  const column = { key: 'value', header: 'Aantal' }
  const rows = [{ value: null }, { value: null }, { value: 2 }, { value: 1 }]
  const columns = new TableColumns({ caption: 'Aantallen', rowKey: 'id', columns: [column], rows })
  const scan = vi.spyOn(rows, 'find')
  expect(
    sortRows(rows, columns, { key: 'value', direction: 'asc' }).map((row) => row.value),
  ).toEqual([null, null, 1, 2])
  expect(columns.alignsRight(column)).toBe(true)
  expect(scan).toHaveBeenCalledOnce()
  expect(
    new TableColumns({
      caption: 'Aantallen',
      rowKey: 'id',
      columns: [column],
      rows: [{ value: 'tekst' }],
    }).alignsRight(column),
  ).toBe(false)
})

it('counts earlier groups in the editor offset, skipping collapsed rows for Tab', () => {
  const rows = [
    { group: 'B', id: 3 },
    { group: 'A', id: 2 },
    { group: 'B', id: 1 },
  ]
  const groups = groupRows(rows, [...rows].reverse(), { key: 'group', header: 'Groep' })
  const page = tablePages(rows, groups, {
    page: 1,
    mobilePage: 0,
    pageSize: 1,
    host: false,
    rowTotal: 3,
    collapsed: ['A'],
  })
  expect(page.before).toBe(2)
  expect(page.visible).toEqual([])
  expect(page.mobileGroups?.[0].rows.map((row) => row.id)).toEqual([1, 3])
  expect(page.pageCount).toBe(2)
})

it('leaves other pages selected and skips disabled rows in a partial selection', () => {
  const checked = ['other', 'a']
  const { ids, all, any } = new TableSelection(checked, ['b']).scope(['a', 'b', 'c'])
  expect(all).toBe(false)
  expect(any).toBe(true)
  expect(toggleScope(checked, ids, true)).toEqual(['other', 'a', 'c'])
  expect(toggleScope(checked, ids, false)).toEqual(['other'])
})

const table: DataTableData = {
  caption: 'Loketten',
  rowKey: 'key',
  selectable: true,
  clickable: true,
  columnChooser: true,
  groupBy: 'region',
  columns: [
    { key: 'region', header: 'Regio' },
    { key: 'key', header: 'Loket' },
    { key: 'note', header: 'Notitie' },
    { key: 'count', header: 'Aantal', mobileMeasure: true, editor: { kind: 'number' } },
  ],
  detailFields: [{ key: 'info', label: 'Toelichting' }],
  rows: [
    { key: 'a', region: 'West', count: 1 },
    { key: 'b', region: 'West', count: 3 },
    { key: 'c', region: 'Oost', count: 2 },
    { key: 'd', region: 'Noord', count: 0 },
  ],
  groupTotals: { West: { count: 4 } },
  totals: { count: 6 },
  uncheckableIds: ['a'],
}

const state = {
  columnOrder: null,
  hiddenKeys: ['note'],
  sort: { key: 'count', direction: 'desc' } as const,
  page: 0,
  mobilePage: 1,
  pageSize: 1,
  collapsed: ['Oost'],
  openRows: [],
  checkedIds: ['b'],
}

it('shares columns, totals and selection while keeping the two pages independent', () => {
  const view = buildTableModel(table, new TableColumns(table), state)
  expect(view.columns.map((column) => column.key)).toEqual(['key', 'count'])
  expect(view.details.map((column) => column.key)).toEqual(['note', 'info'])
  expect(view.mobile.measure?.key).toBe('count')
  expect(view.grid.ids).toEqual(['b', 'a'])
  expect(view.pages.mobileGroups?.[0].key).toBe('Oost')
  expect(view.pages.pageGroups?.[0].totals).toEqual({ count: 4 })
  expect(view.totals).toEqual({ count: 6 })
  expect(view.clickable).toBe(false)
  expect(view.scope().ids).toEqual(['b', 'c', 'd'])
  expect(view.rangeOrder()).toEqual(['b', 'd'])
})

it('preserves host order and scopes selection to the supplied page', () => {
  const data = { ...table, paging: 'host' as const, rowCount: 30, rows: table.rows.slice(0, 2) }
  const view = buildTableModel(data, new TableColumns(data), { ...state, pageSize: 2 })
  expect(view.pages.groups).toBeNull()
  expect(view.pages.pageCount).toBe(15)
  expect(view.pages.mobileRows).toBe(data.rows)
  expect(view.grid.ids).toEqual(['a', 'b'])
  expect(view.scope()).toEqual({ ids: ['b'], all: true, any: true })
})
