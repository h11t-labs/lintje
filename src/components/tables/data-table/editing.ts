/**
 * Editing a cell in `<lintje-data-table>`: the column's `editor` turns its cells into tab stops.
 *
 * A save is a request, `lintje-cell-edit` `{ id, column, value }`; until the host's next `data`
 * the new value stands muted behind a spinner. That `data` answers it: `busyCells` is still
 * saving, `cellErrors` reopens the field with the message, a cell in neither is saved. The table
 * never keeps the value. Only the desktop table edits.
 */
import { html, nothing, type TemplateResult } from 'lit'
import { classMap } from 'lit/directives/class-map.js'
import { renderIcon } from '../../../icons/render'
import '../../feedback/spinner/spinner'
import { NO_PERSON } from '../person/person'
import type {
  CellValue,
  DataTableData,
  TableCellError,
  TableCellRef,
  TableColumnData,
  TableOption,
} from '../../../types'
import { uniqueId } from '../../../core/id'
import { answerEscape, isFreshEscape } from '../../../core/escape'

export interface CellPosition {
  row: number
  column: number
}

export type CellMove = 'down' | 'next' | 'previous'

/** The cell a save moves to, or `null`; next and previous skip what `editable` refuses. */
export function nextEditableCell(
  from: CellPosition,
  move: CellMove,
  rows: number,
  columns: number,
  editable: (row: number, column: number) => boolean,
): CellPosition | null {
  if (move === 'down') {
    for (let row = from.row + 1; row < rows; row++) {
      if (editable(row, from.column)) return { row, column: from.column }
    }
    return null
  }
  const step = move === 'next' ? 1 : -1
  const last = rows * columns
  for (
    let index = from.row * columns + from.column + step;
    index >= 0 && index < last;
    index += step
  ) {
    const position = { row: Math.floor(index / columns), column: index % columns }
    if (editable(position.row, position.column)) return position
  }
  return null
}

export function cellKey(ref: TableCellRef): string {
  return `${ref.id}\u001f${ref.column}`
}

export function editText(value: CellValue): string {
  return value == null ? '' : String(value)
}

/**
 * The options of a `select` editor. A `person` column without its own takes the people, in their
 * order, after the empty word: its value `''` is sent as `null`.
 */
export function editorOptions(column: TableColumnData): TableOption[] {
  if (column.editor?.options || column.format !== 'person') return column.editor?.options ?? []
  return [
    { value: '', label: column.empty ?? NO_PERSON },
    ...Object.entries(column.people ?? {}).map(([value, person]) => ({
      value,
      label: person.name,
    })),
  ]
}

export type CellMode =
  | { kind: 'rest' }
  | { kind: 'busy'; value: string }
  | { kind: 'editor'; value: string; error?: string }

export interface EditGrid {
  ids: string[]
  columns: TableColumnData[]
  /** The first row on this page is row `offset + 1` (for the field label). */
  offset: number
  /** The tile's table or the expanded modal's: both stand in one shadow root, so ids name it. */
  copy: 'tile' | 'modal'
}

/** The table one save is about, and how the controller reaches it. */
export interface EditingHost {
  requestUpdate(): void
  editCell(detail: TableCellRef & { value: string | null }): void
}

/** The open field that has the focus, its cell and its caret, while the table draws. */
interface HeldField {
  field: HTMLElement
  cell: string
  caret: [number | null, number | null]
}

export class CellEditing {
  editing: TableCellRef | null = null
  /** What the table's status line reads out: saving, saved, refused. */
  message: string = ''

  readonly #host: EditingHost
  readonly #prefix = uniqueId('lintje-data-table')
  readonly #pending = new Map<string, string>()
  /** The values the host refused, so the field opens again with them. */
  readonly #refused = new Map<string, string>()
  /** Errors closed with Escape; cleared when the host sends other errors. */
  readonly #dismissed = new Set<string>()
  #errorsSeen = JSON.stringify([])
  #errors = new Map<string, TableCellError>()
  #busy = new Set<string>()
  // The table the reader works in (the tile's or the modal's).
  #table: Element | null = null
  #focus: { key: string; target: 'cell' | 'editor' } | null = null
  /** The table is drawing: a field that loses the focus now was moved or removed, not left. */
  #drawing = false
  #held: HeldField | null = null
  /** What the reader typed so far: an open field keeps it when the host sends another value. */
  readonly #drafts = new Map<string, string>()

  constructor(host: EditingHost) {
    this.#host = host
  }

  get hintId(): string {
    return `${this.#prefix}-hint`
  }

  sync(data: DataTableData | null | undefined): void {
    const errors = data?.cellErrors ?? []
    const seen = JSON.stringify(errors)
    if (seen !== this.#errorsSeen) {
      this.#errorsSeen = seen
      this.#dismissed.clear()
    }
    this.#errors = new Map(errors.map((error) => [cellKey(error), error]))
    // A refusal that is gone takes the correction typed under it along.
    for (const key of this.#drafts.keys()) {
      const open = this.editing !== null && cellKey(this.editing) === key
      if (!open && !this.#errors.has(key)) this.#drafts.delete(key)
    }
    this.#busy = new Set((data?.busyCells ?? []).map(cellKey))
    for (const [key, value] of this.#pending) {
      if (this.#busy.has(key)) continue
      this.#pending.delete(key)
      const error = this.#errors.get(key)
      if (error) {
        this.#refused.set(key, value)
        this.message = `Niet opgeslagen: ${error.message}`
      } else {
        this.#refused.delete(key)
        this.message = 'Opgeslagen'
      }
    }
  }

  mode(ref: TableCellRef, original: CellValue): CellMode {
    const key = cellKey(ref)
    const pending = this.#pending.get(key)
    if (pending !== undefined) return { kind: 'busy', value: pending }
    if (this.#busy.has(key)) return { kind: 'busy', value: editText(original) }
    const error = this.#errors.get(key)
    const draft = this.#drafts.get(key)
    if (error && !this.#dismissed.has(key)) {
      return {
        kind: 'editor',
        value: draft ?? error.value ?? this.#refused.get(key) ?? editText(original),
        error: error.message,
      }
    }
    if (this.editing && cellKey(this.editing) === key)
      return { kind: 'editor', value: draft ?? editText(original) }
    return { kind: 'rest' }
  }

  open(ref: TableCellRef, from: Element): void {
    this.#table = from.closest('table')
    this.editing = ref
    this.#drafts.delete(cellKey(ref))
    this.#focus = { key: cellKey(ref), target: 'editor' }
    this.#host.requestUpdate()
  }

  cancel(ref: TableCellRef): void {
    const key = cellKey(ref)
    this.#drafts.delete(key)
    if (this.#errors.has(key)) this.#dismissed.add(key)
    this.#refused.delete(key)
    if (this.editing && cellKey(this.editing) === key) this.editing = null
    this.#focus = { key, target: 'cell' }
    this.#host.requestUpdate()
  }

  // Sends the value when it differs from the row's or answers a refusal; a `move` opens the next.
  commit(
    ref: TableCellRef,
    value: string,
    original: CellValue,
    move: CellMove | null,
    grid: EditGrid,
  ): void {
    const key = cellKey(ref)
    this.#drafts.delete(key)
    const refused = this.#errors.has(key) && !this.#dismissed.has(key)
    if (refused || value !== editText(original)) {
      if (refused) this.#dismissed.add(key)
      this.#pending.set(key, value)
      this.message = 'Wordt opgeslagen'
      const column = grid.columns.find((candidate) => candidate.key === ref.column)
      const none = column?.format === 'person' && value === ''
      this.#host.editCell({ id: ref.id, column: ref.column, value: none ? null : value })
    }
    this.editing = null
    this.#focus = { key, target: 'cell' }
    if (move) {
      const columns = grid.columns
      const from = {
        row: grid.ids.indexOf(ref.id),
        column: columns.findIndex((column) => column.key === ref.column),
      }
      const next = nextEditableCell(from, move, grid.ids.length, columns.length, (row, column) =>
        this.editable(
          { id: grid.ids[row] ?? '', column: columns[column]?.key ?? '' },
          columns[column],
        ),
      )
      if (next) {
        const target = { id: grid.ids[next.row] ?? '', column: columns[next.column]?.key ?? '' }
        this.editing = target
        this.#focus = { key: cellKey(target), target: 'editor' }
      }
    }
    this.#host.requestUpdate()
  }

  editable(ref: TableCellRef, column: TableColumnData | undefined): boolean {
    const key = cellKey(ref)
    return Boolean(column?.editor) && !this.#pending.has(key) && !this.#busy.has(key)
  }

  /** Before the table draws: which open field has the focus. */
  beforeDraw(root: ParentNode): void {
    this.#drawing = true
    const field = root.querySelector<HTMLElement>('.lintje-data-table__editor:focus')
    const cell = field?.closest<HTMLElement>('[data-cell]')?.dataset.cell
    const caret: [number | null, number | null] =
      field instanceof HTMLInputElement ? [field.selectionStart, field.selectionEnd] : [null, null]
    this.#held = field && cell !== undefined ? { field, cell, caret } : null
  }

  afterDraw(root: ParentNode): void {
    this.#drawing = false
    const held = this.#held
    this.#held = null
    // A field that left with its row is closed without a save: the reader did not leave it.
    const { editing } = this
    if (editing) {
      const key = cellKey(editing)
      const cells = [...root.querySelectorAll<HTMLElement>('[data-cell]')]
      if (!cells.some((cell) => cell.dataset.cell === key)) {
        this.editing = null
        this.#drafts.delete(key)
      }
    }
    if (this.#focus) this.#restoreFocus(root)
    else if (held && !held.field.matches(':focus')) this.#refocus(root, held)
  }

  /** A field that moved with its row lost the focus on the way; in another group it is a new one. */
  #refocus(root: ParentNode, { field, cell, caret }: HeldField): void {
    if (field.isConnected) return field.focus()
    const scope: ParentNode = this.#table?.isConnected ? this.#table : root
    const next = [...scope.querySelectorAll<HTMLElement>('[data-cell]')]
      .find((candidate) => candidate.dataset.cell === cell)
      ?.querySelector<HTMLElement>('.lintje-data-table__editor')
    next?.focus()
    if (next instanceof HTMLInputElement) next.setSelectionRange(...caret)
  }

  #restoreFocus(root: ParentNode): void {
    const focus = this.#focus
    if (!focus) return
    this.#focus = null
    const scope: ParentNode = this.#table?.isConnected ? this.#table : root
    const cell = [...scope.querySelectorAll<HTMLElement>('[data-cell]')].find(
      (candidate) => candidate.dataset.cell === focus.key,
    )
    if (!cell) return
    const editor = cell.querySelector<HTMLInputElement | HTMLSelectElement>(
      '.lintje-data-table__editor',
    )
    if (focus.target === 'editor' && editor) {
      editor.focus()
      if (editor instanceof HTMLInputElement) editor.select()
    } else cell.focus()
  }

  /* --- Drawing ------------------------------------------------------------- */

  // `content` is the value as the table formats it; `label` the field's name ("Titel van rij 2").
  content(
    ref: TableCellRef,
    column: TableColumnData,
    original: CellValue,
    content: unknown,
    label: string,
    grid: EditGrid,
  ): unknown {
    const mode = this.mode(ref, original)
    if (mode.kind === 'busy') {
      // A chosen person stands as the reader chose them: by name, not by id.
      const said =
        column.format === 'person'
          ? editorOptions(column).find((option) => option.value === mode.value)?.label
          : undefined
      return html`<span class="lintje-data-table__busy"
        ><lintje-spinner size="16"></lintje-spinner><span>${said ?? mode.value}</span></span
      >`
    }
    if (mode.kind === 'rest') {
      return html`${content}${renderIcon('functioneel-bewerken', {
        size: 14,
        className: 'lintje-data-table__edit-icon',
      })}`
    }
    const errorId = mode.error
      ? `${this.#prefix}-${grid.copy}-error-${grid.ids.indexOf(ref.id)}-${ref.column}`
      : null
    const onKeydown = (event: KeyboardEvent): void => {
      const field = event.currentTarget as HTMLInputElement | HTMLSelectElement
      event.stopPropagation()
      // The key ends the word being composed, not the edit.
      if (event.isComposing) return
      if (isFreshEscape(event)) {
        answerEscape(event)
        this.cancel(ref)
      } else if (event.key === 'Enter') {
        event.preventDefault()
        this.commit(ref, field.value, original, 'down', grid)
      } else if (event.key === 'Tab') {
        event.preventDefault()
        this.commit(ref, field.value, original, event.shiftKey ? 'previous' : 'next', grid)
      }
    }
    const onInput = (event: Event): void => {
      const { value } = event.currentTarget as HTMLInputElement | HTMLSelectElement
      this.#drafts.set(cellKey(ref), value)
    }
    // Leaving the field saves it; a refused value stays open until Enter or Escape.
    const onBlur = (event: FocusEvent): void => {
      if (this.#drawing || mode.error || !this.editing || cellKey(this.editing) !== cellKey(ref))
        return
      this.commit(ref, (event.currentTarget as HTMLInputElement).value, original, null, grid)
    }
    const classes = classMap({
      'lintje-data-table__editor': true,
      'focus-inset': true,
      'is-error': Boolean(mode.error),
    })
    const editor = column.editor
    const field =
      editor?.kind === 'select'
        ? html`<select
            class=${classes}
            aria-label=${label}
            aria-invalid=${mode.error ? 'true' : nothing}
            aria-describedby=${errorId ?? nothing}
            @input=${onInput}
            @keydown=${onKeydown}
            @blur=${onBlur}
          >
            ${editorOptions(column).map(
              (option) =>
                html`<option value=${option.value} ?selected=${option.value === mode.value}>
                  ${option.label ?? option.value}
                </option>`,
            )}
          </select>`
        : html`<input
            type="text"
            class=${classes}
            inputmode=${editor?.kind === 'number' ? 'decimal' : nothing}
            placeholder=${editor?.kind === 'date' ? 'dd-mm-jjjj' : nothing}
            aria-label=${label}
            aria-invalid=${mode.error ? 'true' : nothing}
            aria-describedby=${errorId ?? nothing}
            .value=${mode.value}
            @input=${onInput}
            @keydown=${onKeydown}
            @blur=${onBlur}
          />`
    return html`${field}${
      mode.error
        ? html`<span id=${errorId ?? nothing} class="lintje-data-table__edit-error">${mode.error}</span>`
        : nothing
    }`
  }

  cellClasses(ref: TableCellRef, original: CellValue): Record<string, boolean> {
    const mode = this.mode(ref, original)
    return {
      'lintje-data-table__cell--editable': true,
      'is-editing': mode.kind === 'editor',
      'is-busy': mode.kind === 'busy',
    }
  }

  cellKeydown(ref: TableCellRef, event: KeyboardEvent): void {
    if (event.target !== event.currentTarget) return
    if (event.key !== 'Enter' && event.key !== 'F2') return
    // The row's own Enter (drilldown) must not fire as well.
    event.preventDefault()
    event.stopPropagation()
    this.open(ref, event.currentTarget as Element)
  }

  renderStatus(): TemplateResult {
    return html`<span id=${this.hintId} class="visually-hidden">Bewerkbaar met Enter of F2</span
      ><span class="visually-hidden" role="status">${this.message}</span>`
  }
}
