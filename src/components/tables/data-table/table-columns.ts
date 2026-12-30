import { formatNumber, formatPercent } from '../../../core/format'
import { NO_PERSON } from '../person/person'
import { formatDate, formatDateTime, instantOf, parseDate, partsOf } from '../../shared/date-format'
import type { CellValue, TableColumnData, DataTableData } from '../../../types'
import { shownColumns } from './filters'

export type Row = Record<string, CellValue>
const NUMERIC_FORMATS = new Set(['number', 'percent', 'decimal', 'change', 'change-compact'])
/** A change as it shows, rounded to its decimals: its glyph and sign follow it, never -0. */
export function shownChange(column: TableColumnData, value: number): number {
  return Number(value.toFixed(column.decimals ?? 0)) || 0
}

function isNumeric(column: TableColumnData, rows: Row[]): boolean {
  if (column.format) return NUMERIC_FORMATS.has(column.format)
  return typeof rows.find((row) => row[column.key] != null)?.[column.key] === 'number'
}

const warnedDates = new Set<string>()

/**
 * A `date` or `datetime` value: its shown text and its moment in ms, or `null` when it is no
 * ISO value; the dev build says so once per value.
 */
export function readDate(
  column: TableColumnData,
  value: string | number,
): { text: string; time: number } | null {
  const iso = String(value)
  if (column.format === 'date') {
    const parts = partsOf(iso)
    if (parts) return { text: formatDate(iso), time: Date.UTC(parts[0], parts[1] - 1, parts[2]) }
  } else {
    const time = instantOf(iso)
    if (time != null) return { text: formatDateTime(iso), time }
  }
  const seen = `${column.format} ${iso}`
  if (import.meta.env?.DEV && !warnedDates.has(seen)) {
    warnedDates.add(seen)
    console.warn(
      `<lintje-data-table>: "${iso}" in column "${column.key}" is no ISO ${column.format === 'date' ? 'date (2026-01-05)' : 'date-time (2026-01-05T14:30:00+01:00)'}; it shows as given and sorts lowest.`,
    )
  }
  return null
}

const warnedEditors = new Set<string>()

/** A `date` or `datetime` column; a date editor writes `dd-mm-jjjj`, so its column reads as before. */
export function isDateFormat(column: TableColumnData): boolean {
  if (column.format !== 'date' && column.format !== 'datetime') return false
  if (column.editor?.kind !== 'date') return true
  if (import.meta.env?.DEV && !warnedEditors.has(column.key)) {
    warnedEditors.add(column.key)
    console.warn(
      `<lintje-data-table>: column "${column.key}" has format "${column.format}" and a date editor; the editor's dd-mm-jjjj wins and the format is ignored.`,
    )
  }
  return false
}

export function formatText(column: TableColumnData, value: CellValue): string | null {
  // Not assigned is a value with its word, not a missing figure.
  if (column.format === 'person') {
    return value == null
      ? (column.empty ?? NO_PERSON)
      : (column.people?.[String(value)]?.name ?? String(value))
  }
  if (value == null) return null
  if (column.format === 'label') return column.labels?.[String(value)]?.label ?? String(value)
  if (isDateFormat(column)) return readDate(column, value)?.text ?? String(value)
  let text: string
  if (typeof value === 'string' || column.format === 'text') text = String(value)
  else if (column.format === 'change' || column.format === 'change-compact') {
    // Both read the same words; `change-compact` only draws less of them.
    const shown = shownChange(column, value)
    const glyph = shown > 0 ? '▲' : shown < 0 ? '▼' : '●'
    text = `${glyph} ${shown > 0 ? '+' : ''}${formatNumber(shown, column.decimals ?? 0)}%`
  } else if (column.format === 'percent') text = formatPercent(value, column.decimals ?? 0)
  else if (column.format === 'decimal') text = formatNumber(value, column.decimals ?? 1)
  else text = formatNumber(value, column.decimals ?? 0)
  return column.unit ? `${text} ${column.unit}` : text
}

export class TableColumns {
  readonly all: TableColumnData[]
  /** Without the column the rows are grouped on, which has its own row: the first names a row. */
  readonly ungrouped: TableColumnData[]
  readonly group?: TableColumnData
  readonly #numeric = new Map<TableColumnData, boolean>()

  constructor(private readonly data?: DataTableData | null) {
    const columns = data?.columns ?? []
    const groupKey = data?.paging === 'host' ? undefined : data?.groupBy
    const name = columns.find((column) => column.key !== groupKey)
    // A name that opens its row is not also edited in its cell.
    this.all =
      data?.openable && name?.editor
        ? columns.map((column) => (column === name ? { ...name, editor: undefined } : column))
        : columns
    if (groupKey) this.group = this.all.find((column) => column.key === groupKey)
    this.ungrouped = this.all.filter((column) => column !== this.group)
  }

  shown(order: string[] | null, hidden: string[]) {
    return !this.data?.columnChooser && !hidden.length
      ? this.ungrouped
      : shownColumns(this.ungrouped, order, hidden)
  }

  // A sparse column may have no value until the last row. Scan it once per dataset.
  #isNumeric(column: TableColumnData): boolean {
    let numeric = this.#numeric.get(column)
    if (numeric === undefined) {
      numeric = isNumeric(column, this.data?.rows ?? [])
      this.#numeric.set(column, numeric)
    }
    return numeric
  }
  alignsRight(column: TableColumnData): boolean {
    return (column.align ?? (this.#isNumeric(column) ? 'right' : 'left')) === 'right'
  }
  /** Missing sorts lowest. */
  sortValue(column: TableColumnData, row: Row): number | string {
    const value = row[column.key]
    // A label and a person sort by the word a reader sees, not by the host's code; nobody lowest.
    if ((column.format === 'label' || column.format === 'person') && value != null)
      return formatText(column, value) ?? ''
    // A date or a moment sorts by its time, not by its text: `+01:00` and `+02:00` differ.
    if (isDateFormat(column)) {
      return (value == null ? null : readDate(column, value)?.time) ?? Number.NEGATIVE_INFINITY
    }
    // A date column holds `dd-mm-jjjj`, which sorts by day as text; its ISO form sorts by date.
    if (column.editor?.kind === 'date') {
      const parsed = parseDate(String(value ?? ''))
      return parsed.kind === 'ok' ? parsed.iso : ''
    }
    return value ?? (this.#isNumeric(column) ? Number.NEGATIVE_INFINITY : '')
  }
}
