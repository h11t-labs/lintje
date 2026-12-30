import type { DataTableData, SortState } from '../../../types'
import type { Row, TableColumns } from './table-columns'
import { groupRows, sortRows, tablePages } from './table-model'
import { TableSelection } from './table-selection'

interface TableState {
  columnOrder: string[] | null
  hiddenKeys: string[]
  sort: SortState
  page: number
  mobilePage: number
  pageSize: number
  collapsed: string[]
  openRows: string[]
  checkedIds: string[]
}

/** One render, shared by the tile and modal and by both layouts. */
export function buildTableModel(data: DataTableData, fields: TableColumns, state: TableState) {
  const columns = fields.shown(state.columnOrder, state.hiddenKeys)
  const shown = new Set(columns)
  const details = fields.ungrouped.filter((column) => !shown.has(column))
  for (const { key, label, format, decimals, unit } of data.detailFields ?? []) {
    details.push({ key, header: label, format, decimals, unit })
  }
  const measure = columns.find((column) => column.mobileMeasure) ?? columns[1] ?? columns[0]
  const mobileDetails = [
    ...columns.filter((column) => column !== columns[0] && column !== measure),
    ...details,
  ]
  const rowActions = data.rowActions?.length ? data.rowActions : null
  const actionColumn = Boolean(rowActions || data.columnChooser)
  const selectable = Boolean(data.selectable)
  const mobileActions = Boolean(rowActions || mobileDetails.length)
  const sublineColumns = fields.all.filter((column) => column.mobileSubline)

  const source = data.rows ?? []
  const host = data.paging === 'host'
  const rows = host ? source : sortRows(source, fields, state.sort)
  const groups = fields.group ? groupRows(source, rows, fields.group, data.groupTotals) : null
  const pages = tablePages(rows, groups, {
    page: state.page,
    mobilePage: state.mobilePage,
    pageSize: state.pageSize,
    host,
    rowTotal: host ? (data.rowCount ?? source.length) : source.length,
    collapsed: state.collapsed,
  })
  const keyOf = (row: Row) => String(row[data.rowKey ?? 'id'])
  const selection = new TableSelection(state.checkedIds, data.uncheckableIds)
  // Only header and group checkboxes that are drawn need a selection count.
  const scopes = new Map<Row[], ReturnType<TableSelection['scope']>>()
  function scope(list = source) {
    let result = scopes.get(list)
    if (!result) {
      result = selection.scope(list.map(keyOf))
      scopes.set(list, result)
    }
    return result
  }

  return {
    pages,
    columns,
    details,
    totals: data.totals,
    totalsLabel: data.totalsLabel ?? 'Totaal',
    rowActions,
    actionColumn,
    selectable,
    clickable: Boolean(data.clickable) && !selectable,
    span: columns.length + Number(selectable) + Number(details.length > 0) + Number(actionColumn),
    filters: fields.all.filter((column) => column.filter),
    hasEditors: fields.all.some((column) => column.editor),
    hasCellControls: columns.some((column) => column.editor || column.slot),
    mobile: {
      measure,
      sortable: columns.filter((column) => column.sortable !== false),
      details: mobileDetails,
      actionColumn: mobileActions,
      span: mobileActions ? 3 : 2,
      sublineColumns,
      hasSubline: Boolean(data.mobileSublineTemplate || sublineColumns.length),
    },
    sort: state.sort,
    selection,
    scope,
    openRows: new Set(state.openRows),
    grid: { ids: pages.visible.map(keyOf), columns, offset: pages.before },
    // Shift selection spans pages, in drawn order, excluding closed groups.
    rangeOrder() {
      const drawn = groups
        ? groups.filter((group) => !pages.collapsed.has(group.key)).flatMap((group) => group.rows)
        : rows
      return drawn.map(keyOf).filter((id) => !selection.disabled.has(id))
    },
  }
}
