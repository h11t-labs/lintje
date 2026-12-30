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
