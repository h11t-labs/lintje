import { expect, it } from 'vitest'
import type { DataTableData } from '../../../types'
import { TableColumns } from './table-columns'
import { buildTableModel } from './table-view'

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
