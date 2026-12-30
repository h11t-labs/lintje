import type { DataTableData, CellValue, SortState, TableColumnData } from '../../../types'
import type { Row, TableColumns } from './table-columns'
export const MOBILE_PAGE_SIZE = 5
/** One group of `groupBy`: its raw value as a key, and its rows in the sorted order. */
export type Group = { key: string; value: CellValue; rows: Row[]; totals?: DataTableData['totals'] }
/** Text in Dutch order, its numbers as numbers: "Loket 2" before "Loket 10". */
const TEXT_ORDER = new Intl.Collator('nl', { numeric: true })

export function sortRows(rows: Row[], columns: TableColumns, sort: SortState): Row[] {
  const column = columns.all.find((candidate) => candidate.key === sort.key)
  if (!column) return rows
  const copy = [...rows]
  copy.sort((a, b) => {
    const valueA = columns.sortValue(column, a)
    const valueB = columns.sortValue(column, b)
    const order =
      typeof valueA === 'number' && typeof valueB === 'number'
        ? valueA - valueB
        : TEXT_ORDER.compare(String(valueA), String(valueB))
    return sort.direction === 'asc' ? order : -order
  })
  return copy
}

/** Groups keep the first occurrence order even when their rows are sorted. */
export function groupRows(
  source: Row[],
  rows: Row[],
  column: TableColumnData,
  totals?: DataTableData['groupTotals'],
): Group[] {
  const groups = new Map<string, Group>()
  for (const row of source) {
    const value = row[column.key] ?? null
    const key = String(value)
    if (!groups.has(key)) groups.set(key, { key, value, rows: [], totals: totals?.[key] })
  }
  for (const row of rows) groups.get(String(row[column.key] ?? null))?.rows.push(row)
  return [...groups.values()]
}

/** Row keys as keys for the drawing, which takes each once: rows without one all read "undefined". */
export function uniqueKeys(keys: string[]): string[] {
  const seen = new Map<string, number>()
  return keys.map((key) => {
    const count = seen.get(key) ?? 0
    seen.set(key, count + 1)
    return count ? `${key}\u001f${count}` : key
  })
}

export function tablePages(
  rows: Row[],
  groups: Group[] | null,
  options: {
    page: number
    mobilePage: number
    pageSize: number
    host: boolean
    rowTotal: number
    collapsed: string[]
  },
) {
  const { page, pageSize, host, rowTotal } = options
  const units = groups?.length ?? rowTotal
  const mobileSize = groups || host ? pageSize : MOBILE_PAGE_SIZE
  const mobilePage = host ? page : options.mobilePage
  const start = page * pageSize
  const mobileStart = mobilePage * mobileSize
  const pageGroups = groups?.slice(start, start + pageSize) ?? null
  const mobileGroups = groups?.slice(mobileStart, mobileStart + mobileSize) ?? null
  const collapsed = new Set(options.collapsed)
  // Tab skips collapsed rows. The editor's row number still counts all preceding groups.
  const visible = pageGroups
    ? pageGroups.filter((group) => !collapsed.has(group.key)).flatMap((group) => group.rows)
    : host
      ? rows
      : rows.slice(start, start + pageSize)
  const before = groups
    ? groups.slice(0, start).reduce((count, group) => count + group.rows.length, 0)
    : start
  return {
    groups,
    collapsed,
    pageSize,
    units,
    mobileSize,
    mobilePage,
    pageCount: Math.ceil(units / pageSize),
    mobilePageCount: Math.ceil(units / mobileSize),
    pageGroups,
    mobileGroups,
    visible,
    before,
    mobileRows: groups ? [] : host ? rows : rows.slice(mobileStart, mobileStart + mobileSize),
  }
}
