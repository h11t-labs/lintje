/** Heatmap with class legend; below 768 px the days become columns, the hours rows. */
import { html, nothing, type TemplateResult } from 'lit'
import { ref } from 'lit/directives/ref.js'
import { styleProps } from '../../../../core/style-props'
import { formatNumber } from '../../../../core/format'
import { figureDecimals } from '../shared/scale'
import { gridStaggerStyle } from '../shared/stagger'
import { renderLegend } from '../shared/axes'
import { renderTooltip } from '../shared/tooltip'
import { formatWithUnit, heatmapClassFor, heatmapClasses } from './heatmap-classes'
import { screenScale, type ChartOptions, type TooltipContent } from '../shared/controller'
import { markSelection } from '../shared/mark-select'
import { plotKeys, renderPlotStatus, type PlotPoint } from '../shared/plot-keys'
import type { ChartSpec } from '../shared/types'

export type { HeatmapClass } from './heatmap-classes'
export { heatmapBounds, heatmapClasses } from './heatmap-classes'

type HeatmapSpec = Extract<ChartSpec, { kind: 'heatmap' }>
type HeatmapGrid = NonNullable<HeatmapSpec['mobile']>

const CELL_HEIGHT = 34 // .lintje-heatmap__cell in heatmap-chart.css

/** Rows become columns and columns rows. */
function transpose<T>(
  grid: readonly (readonly T[])[] | undefined,
  rows: number,
  columns: number,
): T[][] {
  return Array.from({ length: columns }, (_, column) =>
    Array.from({ length: rows }, (__, row) => grid?.[row]?.[column] as T),
  )
}

/** A label word up to this long (`10:00`) never breaks, and so widens every column. */
const WHOLE_WORD = 5

/**
 * The least width of a value column, the same for each: the longest figure and the longest label
 * word that stays whole. In `ch`, the width of a digit; a separator takes half of one.
 */
function columnWidths(labels: readonly string[], values: HeatmapGrid['values']) {
  const decimals = figureDecimals(values.flat())
  const width = (text: string) => text.length - (text.match(/[.,:]/g)?.length ?? 0) / 2
  const longest = (texts: string[]) => Math.max(0, ...texts.map(width))
  const figures = values.flat().map((value) => (value == null ? '' : formatNumber(value, decimals)))
  const words = labels.flatMap((label) => label.split(/\s+/))
  return {
    '--lintje-heatmap-figure': `${longest(figures)}ch`,
    '--lintje-heatmap-label': `${Math.min(longest(words), WHOLE_WORD)}ch`,
  }
}

/**
 * The phone's grid when the host sent none: a grid wider than it is tall turns on its side, so
 * the long axis runs down the page (rule 9). It is compact, as the host's own would be.
 */
export function phoneGrid(spec: HeatmapSpec): HeatmapGrid | undefined {
  if (spec.mobile) return spec.mobile
  const rows = spec.rowLabels.length
  const columns = spec.columnLabels.length
  if (columns <= rows) return undefined
  return {
    columnLabels: spec.rowLabels,
    rowLabels: spec.columnLabels,
    values: transpose(spec.values, rows, columns),
    links: spec.links ? transpose(spec.links, rows, columns) : undefined,
  }
}

/**
 * The heatmap's height before a first measurement: the rows and the header row with the
 * border-spacing between and around them (12 px header text, 1.2 line, padded), the gap and the
 * legend. It follows heatmap-chart.css.
 */
export function heatmapHeight(spec: HeatmapSpec, mobile = false): string {
  const rows = (mobile ? phoneGrid(spec) : undefined)?.rowLabels.length ?? spec.rowLabels.length
  return `calc(${rows} * (${CELL_HEIGHT}px + var(--space-1)) + 4 * var(--space-1) + 0.9rem + var(--space-3) + var(--h-target-text))`
}

/** A name that comes back, a week's second "ma", is told apart by its turn. */
function labelKeys(labels: readonly string[]): string[] {
  const turns = new Map<string, number>()
  return labels.map((label) => {
    const turn = turns.get(label) ?? 0
    turns.set(label, turn + 1)
    return `${label}\u001f${turn}`
  })
}

export function renderHeatmap(spec: HeatmapSpec, options: ChartOptions): TemplateResult {
  const { controller, description, mobile = false } = options
  // Below 768 px the heatmap switches representation: the host's, or the grid on its side (rule 9).
  const swap = mobile ? phoneGrid(spec) : undefined
  const columnLabels = swap?.columnLabels ?? spec.columnLabels
  const rowLabels = swap?.rowLabels ?? spec.rowLabels
  const values = swap?.values ?? spec.values
  // The swap has its own cells, so it carries its own drilldowns.
  const links = swap ? swap.links : spec.links
  const compact = swap ? true : (spec.compact ?? spec.small ?? false)
  const { unit } = spec
  const decimals = figureDecimals(values.flat())
  const selection = markSelection(options, (links ?? []).flat())

  /* The classes follow the values drawn; a `bounds` from the spec keeps them fixed over time. */
  const classes = heatmapClasses(values, { bounds: spec.bounds, unit })
  const classFor = (value: number) => heatmapClassFor(classes, value)

  // Nothing to measure: the grid is a table. The draw-in waits for the heatmap to come into view.
  controller.measure({})

  // In the host's own orientation, so the choice stays on its cell when the grid turns. A phone
  // grid of the host's own may stand either way: its cell is looked for both ways.
  const turned = swap !== undefined && !spec.mobile
  const rowKeys = labelKeys(rowLabels)
  const columnKeys = labelKeys(columnLabels)
  const cellKey = (row: number, column: number) =>
    turned
      ? { row: columnKeys[column], column: rowKeys[row] }
      : { row: rowKeys[row], column: columnKeys[column] }
  const selected = (() => {
    const chosen = controller.selectedCell
    if (!chosen) return null
    const find = (cross: boolean) => {
      const row = rowKeys.indexOf(cross ? chosen.column : chosen.row)
      const column = columnKeys.indexOf(cross ? chosen.row : chosen.column)
      return row < 0 || column < 0 ? null : { row, column }
    }
    return find(turned) ?? (spec.mobile ? find(true) : null)
  })()
  // A class switched off dims its cells rather than hiding them: an empty cell reads as no
  // measurement (rule 15).
  const classKey = (ramp: number) => `class-${ramp}`
  const isOff = (klass: number) => controller.hiddenSeries.includes(classKey(classes[klass].ramp))

  const cellName = (row: number, column: number) => `${rowLabels[row]} · ${columnLabels[column]}`
  const cellSentence = (row: number, column: number, value: number) =>
    `${rowLabels[row]} ${columnLabels[column]}: ${formatWithUnit(value, unit, decimals)}, klasse ${classes[classFor(value)].label}`
  const contentAt = (row: number, column: number): TooltipContent => {
    const value = values[row]?.[column]
    if (value == null) {
      return { title: cellName(row, column), rows: [{ label: '', value: 'geen meting' }] }
    }
    const klass = classes[classFor(value)]
    return {
      title: cellName(row, column),
      rows: [
        {
          label: `klasse ${klass.label}`,
          value: formatWithUnit(value, unit, decimals),
          color: klass.color,
        },
      ],
    }
  }
  const marks = rowLabels.map((_, row) =>
    columnLabels.map((__, column) => selection.of(links?.[row]?.[column], cellName(row, column))),
  )
  const chooseCell = (row: number, column: number) => {
    const isSelected = selected?.row === row && selected?.column === column
    controller.selectedCell = isSelected ? null : cellKey(row, column)
    controller.requestUpdate()
    return !isSelected
  }

  /*
   * The grid is one Tab stop and the arrow keys walk its cells, every cell, an empty one too, so
   * up and down keep the column. A cell that drills is a stop of its own, as a mark is.
   */
  const columns = columnLabels.length
  const at = (index: number, drawing: Element): PlotPoint => {
    const row = Math.floor(index / columns)
    const column = index % columns
    const value = values[row]?.[column]
    const box = drawing.getBoundingClientRect()
    const cell =
      drawing.querySelectorAll('.lintje-heatmap__slot')[index]?.getBoundingClientRect() ?? box
    const scale = screenScale(drawing)
    return {
      x: (cell.left + cell.width / 2 - box.left) / scale,
      y: (cell.top + cell.height / 2 - box.top) / scale,
      reach: cell.height / 2 / scale,
      content: contentAt(row, column),
      // An empty cell is said as its tooltip reads: "ma · 2: geen meting".
      sentence: value == null ? undefined : cellSentence(row, column, value),
    }
  }
  const keys = plotKeys(controller, rowLabels.length * columns, at, { columns })
  const keydown = (event: KeyboardEvent) => {
    // Enter or space on the grid chooses the cell the keys stand on.
    const index = controller.hoverIndex
    if ((event.key === 'Enter' || event.key === ' ') && event.target === event.currentTarget) {
      if (index == null) return
      const row = Math.floor(index / columns)
      const column = index % columns
      const value = values[row]?.[column]
      if (value == null) return
      const mark = marks[row][column]
      let chosen: boolean
      if (mark.clickable) {
        // A link answers Enter only, as `mark.keydown` does.
        if (typeof mark.keydown !== 'function' || (event.key === ' ' && mark.role === 'link'))
          return
        mark.keydown(event)
        chosen = !mark.state.includes('is-selected')
      } else {
        event.preventDefault()
        chosen = chooseCell(row, column)
      }
      // The choice is seen; it is said too, as the focus stays on the grid.
      controller.sayStatus(
        chosen ? `${rowLabels[row]} ${columnLabels[column]} gekozen` : 'Keuze opgeheven',
      )
      return
    }
    keys.keydown(event)
  }

  return html`
    <div class="lintje-heatmap" ${ref(controller.attach)} ?data-in-view=${controller.inView}
         data-tooltip-anchor ${styleProps(columnWidths(columnLabels, values))}
         @keydown=${(event: KeyboardEvent) => controller.dismiss(event) || selection.escape(event)}>
      ${renderLegend({
        items: classes.map((klass) => ({
          key: classKey(klass.ramp),
          label: klass.label,
          color: klass.color,
          shape: 'square',
          hidden: controller.hiddenSeries.includes(classKey(klass.ramp)),
          fixed: classes.length < 2,
        })),
        onToggle: (key) => controller.toggleSeries(key),
      })}
      <table class="lintje-heatmap__grid ${compact ? 'is-compact' : ''}" tabindex="0"
             @keydown=${keydown} @focus=${keys.focus} @blur=${keys.blur}>
        <caption class="visually-hidden">${description}</caption>
        <thead>
          <tr>
            <td></td>
            ${columnLabels.map((label) => html`<th scope="col" class="lintje-heatmap__column-label"><span class="lintje-heatmap__column-label-text">${label}</span></th>`)}
          </tr>
        </thead>
        <tbody>
          ${rowLabels.map(
            (rowLabel, row) => html`
            <tr>
              <th scope="row" class="lintje-heatmap__row-label" title=${rowLabel}>
                <span class="lintje-heatmap__row-label-text">${rowLabel}</span>
              </th>
              ${columnLabels.map((_, column) => {
                const value = values[row]?.[column]
                // An empty cell gets the slot/cell pair without the button: `display: flex` on
                // the `<td>` itself took it out of the table's layout (rule 15). Its words are
                // in the cell, for a reader that never sees a `title`.
                if (value == null) {
                  return html`
                    <td class="lintje-heatmap__slot">
                      <div class="lintje-heatmap__cell is-empty"
                           title="${rowLabel} · ${columnLabels[column]}: geen meting">
                        <span class="visually-hidden">geen meting</span>
                      </div>
                    </td>
                  `
                }
                const klass = classFor(value)
                /*
                 * A cell that drills is the host's: `aria-pressed` follows `selectedId`. The
                 * button activates on Enter and Space itself, so the mark's key handler stays
                 * off, or it would fire twice. Any other cell is reached by the grid's keys.
                 */
                const mark = marks[row][column]
                const isSelected =
                  !mark.clickable && selected?.row === row && selected?.column === column
                const index = row * columns + column
                return html`
                  <td class="lintje-heatmap__slot">
                    <button
                      type="button"
                      class="lintje-heatmap__cell lintje-heatmap__cell--class-${classes[klass].ramp} ${isSelected ? 'is-selected' : ''} ${isOff(klass) ? 'is-dimmed' : ''} ${controller.hoverIndex === index ? 'is-hovered' : ''} ${mark.state}"
                      data-mark-id=${mark.markId}
                      role=${mark.role === 'link' ? 'link' : nothing}
                      tabindex=${mark.clickable ? mark.tabIndex : -1}
                      ${styleProps({
                        '--lintje-cell': classes[klass].color,
                        ...gridStaggerStyle(column, row, columnLabels.length, rowLabels.length),
                      })}
                      @click=${
                        mark.clickable
                          ? mark.click
                          : (event: MouseEvent) => {
                              chooseCell(row, column)
                              // The grid keeps the focus, so the arrow keys go on from here.
                              controller.liftAt(index)
                              ;(event.currentTarget as Element)
                                .closest<HTMLElement>('.lintje-heatmap__grid')
                                ?.focus({ preventScroll: true })
                            }
                      }
                      @auxclick=${mark.click}
                      @mousemove=${
                        compact
                          ? undefined
                          : (event: MouseEvent) =>
                              controller.showTooltip(event, contentAt(row, column))
                      }
                      @mouseleave=${compact ? undefined : () => controller.pointerLeft()}
                      aria-pressed=${mark.clickable ? mark.pressed : isSelected}
                      aria-label=${cellSentence(row, column, value)}
                    >${formatNumber(value, decimals)}</button>
                  </td>
                `
              })}
            </tr>
          `,
          )}
        </tbody>
      </table>

      <!-- Selected cell: a 48 px line with day, block, value, class. -->
      ${
        selected && values[selected.row]?.[selected.column] != null
          ? html`
        <p class="lintje-heatmap__selection">
          <b>${rowLabels[selected.row]} ${columnLabels[selected.column]}</b> ·
          ${formatWithUnit(values[selected.row][selected.column]!, unit, decimals)} · klasse
          ${classes[classFor(values[selected.row][selected.column]!)].label}
        </p>
      `
          : nothing
      }

      ${renderTooltip(controller)}
      ${renderPlotStatus(controller)}
    </div>
  `
}
