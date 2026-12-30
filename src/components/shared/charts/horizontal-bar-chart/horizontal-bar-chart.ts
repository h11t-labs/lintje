/**
 * Horizontal bars with a threshold. The threshold is black and dashed,
 * never a second data color; a row above it takes `aboveThresholdColor` (red by default), so the
 * exceedance is carried by more than the bar length alone. The threshold is the legend's one
 * switch; the bars have no key.
 */
import { html, svg, nothing, type TemplateResult } from 'lit'
import { ref } from 'lit/directives/ref.js'
import { styleProps } from '../../../../core/style-props'
import { formatNumber, textWidth } from '../../../../core/format'
import { figureDecimals, rowLabelColumn } from '../shared/scale'
import { staggerStyle } from '../shared/stagger'
import { chartColor } from '../shared/colors'
import { renderTooltip } from '../shared/tooltip'
import type { ChartOptions, TooltipContent } from '../shared/controller'
import { markSelection } from '../shared/mark-select'
import {
  drawingRole,
  focusRingStyle,
  renderFocusRing,
  renderHatch,
  renderLegend,
  NO_DATA_KEY,
  THRESHOLD_KEY,
  type LegendItem,
} from '../shared/axes'
import { plotKeys, renderPlotStatus } from '../shared/plot-keys'
import type { ChartSpec } from '../shared/types'

type HorizontalBarSpec = Extract<ChartSpec, { kind: 'horizontal-bar' }>

const NO_DATA = 'geen gegevens'
const BAR_HEIGHT = 16
/** Between a bar's end and its figure. */
const FIGURE_GAP = 6

/** The baseline that puts capitals and figures of 12 px, 8 px tall, on the middle of a bar. */
export const rowBaseline = (barTop: number) => barTop + BAR_HEIGHT / 2 + 4

/** A missing value is no bar of length 0: the row is hatched over the plot (rule 15). */
export const renderRowGap = (id: string, x: number, y: number, width: number) =>
  svg`<rect class="lintje-chart__missing" x=${x} y=${y} width=${width} height=${BAR_HEIGHT}
            fill="url(#hatch-${id})" />
    <text x=${x + 6} y=${rowBaseline(y)}
          class="lintje-chart__data-label lintje-chart__data-label--halo">${NO_DATA}</text>`

/** Row charts draw 26 px per row; the 24 px under them hold the norm's label. */
export function rowsHeight(count: number): number {
  return count * 26 + 24
}

export function renderHorizontalBarChart(
  spec: HorizontalBarSpec,
  options: ChartOptions,
): TemplateResult {
  const { controller, description } = options
  const { rows, threshold, thresholdLabel, unit } = spec
  const color = chartColor(spec.color) ?? 'var(--color-chart-dark-yellow)'
  const aboveThresholdColor = chartColor(spec.aboveThresholdColor) ?? 'var(--color-chart-red)'
  const id = controller.id
  // The row itself carries the href, the way a table row does; without an id of
  // its own the label is the identity. A missing row is no mark, as a missing bar is none.
  const links = rows.map((row) =>
    row.href && row.value != null ? { id: row.id ?? row.label, href: row.href } : null,
  )
  const selection = markSelection(options, links)

  const rowHeight = 26
  const barHeight = BAR_HEIGHT
  const height = rowsHeight(rows.length)
  // Measured width: this way 12 px axis text stays 12 px, even in a narrow tile.
  controller.measure({ width: true, height })
  const width = controller.width
  // The label column follows the widest label, within its caps.
  const column = rowLabelColumn(
    rows.map((row) => row.label),
    width,
    { font: controller.font },
  )
  const { labelEnd, barStart } = column
  // An all-zero set still has a scale, as `axisScale` gives one; its bars are 0 wide.
  const values = rows.map((row) => row.value ?? 0)
  const min = Math.min(...values, threshold ?? 0, 0)
  const max = Math.max(...values, threshold ?? 0) * 1.15 || (min < 0 ? 0 : 1)
  const decimals = figureDecimals([...rows.map((row) => row.value), threshold])
  const withUnit = (value: number | null) =>
    value == null ? NO_DATA : `${formatNumber(value, decimals)}${unit ? ` ${unit}` : ''}`
  // The figure of a bar below zero stands left of it, between the names and the longest one.
  const widestBelow = Math.ceil(
    Math.max(
      0,
      ...rows.map((row) =>
        row.value != null && row.value < 0
          ? textWidth(withUnit(row.value), controller.font, 700) + 2 * FIGURE_GAP
          : 0,
      ),
    ),
  )
  const plotWidth = Math.max(40, width - barStart - 60)
  const figureRoom = Math.max(0, Math.min(widestBelow, width - barStart - 40))
  // The bars give way where a figure right of its bar would pass the edge of the drawing.
  const fitting = Math.min(
    Math.max(40, plotWidth - figureRoom) / (max - min),
    ...rows.flatMap(({ value }) => {
      if (value == null || value < 0 || value === min) return []
      const figure = textWidth(withUnit(value), controller.font, 700) + FIGURE_GAP
      return [Math.max(0, width - barStart - figureRoom - Math.ceil(figure)) / (value - min)]
    }),
  )
  // Below that the figures no longer fit beside any bar: the bars keep a size to point at.
  const perUnit = Math.max(fitting, 40 / (max - min))
  const zero = barStart + figureRoom - min * perUnit
  const xAt = (value: number) => zero + value * perUnit
  const normOff = threshold != null && controller.hiddenSeries.includes(THRESHOLD_KEY)
  const missing = rows.some((row) => row.value == null)
  const legend: LegendItem[] = []
  if (threshold != null) {
    legend.push({
      key: THRESHOLD_KEY,
      label: thresholdLabel ?? `Norm ${withUnit(threshold)}`,
      color: 'var(--color-chart-emphasis)',
      shape: 'dashed',
      hidden: normOff,
    })
  }
  if (missing) legend.push(NO_DATA_KEY)
  const contentAt = (i: number): TooltipContent => {
    const row = rows[i]
    const above = threshold != null && row.value != null && row.value > threshold
    return {
      title: row.label,
      rows: [
        { label: 'Waarde', value: withUnit(row.value), color: above ? aboveThresholdColor : color },
        ...(threshold != null && !normOff
          ? [
              {
                label: thresholdLabel ?? 'Norm',
                value: withUnit(threshold),
                color: 'var(--color-chart-emphasis)',
                marker: 'dashed' as const,
              },
            ]
          : []),
      ],
    }
  }
  const keys = plotKeys(controller, rows.length, (i) => ({
    x: xAt(rows[i].value ?? 0),
    y: i * rowHeight + 4,
    content: contentAt(i),
  }))

  return html`
    <div class="lintje-chart-wrap lintje-chart--rows" ${ref(controller.attach)} ?data-in-view=${controller.inView}
         data-tooltip-anchor
         @keydown=${(event: KeyboardEvent) => controller.dismiss(event) || selection.escape(event)}>
      ${
        legend.length > 0
          ? renderLegend({ items: legend, onToggle: (key) => controller.toggleSeries(key) })
          : nothing
      }
      <figure class="lintje-chart">
      <svg viewBox="0 0 ${width} ${height}" class="lintje-chart__svg" role=${drawingRole(selection.interactive)}
           aria-labelledby="${id}-desc" width=${width} height=${height}
           ${styleProps({ height: `${height}px`, ...focusRingStyle(id) })}
           tabindex="0" @keydown=${keys.keydown} @focus=${keys.focus} @blur=${keys.blur}>
        <desc id="${id}-desc">${description}</desc>
        <defs>${renderFocusRing(id)}${missing ? renderHatch(`hatch-${id}`) : nothing}</defs>
        ${
          threshold != null
            ? svg`
          <g class="lintje-chart__series ${normOff ? 'is-off' : ''}">
            <line class="lintje-chart__threshold" x1=${xAt(threshold)} x2=${xAt(threshold)}
                  y1=${4} y2=${rows.length * rowHeight + 2} />
            <text x=${xAt(threshold) + 6} y=${rows.length * rowHeight + 16} class="lintje-chart__axis-label">
              ${thresholdLabel ?? `norm ${withUnit(threshold)}`}
            </text>
          </g>
        `
            : nothing
        }
        ${rows.map((row, i) => {
          const y = i * rowHeight + 4
          const value = row.value
          if (value == null) {
            return svg`
            <g class="lintje-chart__bar-row ${controller.hoverIndex === i ? 'is-hovered' : ''}"
               @mousemove=${(event: MouseEvent) => keys.point(event, i)}
               @mouseleave=${keys.leave}>
              <rect x=${0} y=${y - 5} width=${width} height=${rowHeight} fill="transparent" />
              <text x=${labelEnd} y=${rowBaseline(y)} text-anchor="end" class="lintje-chart__axis-label">${column.fit(row.label)}</text>
              ${renderRowGap(id, barStart, y, plotWidth)}
            </g>
          `
          }
          const aboveThreshold = threshold != null && value > threshold
          const below = value < 0
          const end = xAt(value)
          const mark = selection.of(links[i], row.label, `${row.label}: ${withUnit(value)}`)
          return svg`
            <g class="lintje-chart__bar-row ${controller.hoverIndex === i ? 'is-hovered' : ''}"
               @mousemove=${(event: MouseEvent) => keys.point(event, i)}
               @mouseleave=${keys.leave}>
              <!-- Hit area across the whole row, so the tooltip doesn't flicker between bars. -->
              <rect x=${0} y=${y - 5} width=${width} height=${rowHeight} fill="transparent" />
              <text x=${labelEnd} y=${rowBaseline(y)} text-anchor="end" class="lintje-chart__axis-label">${column.fit(row.label)}</text>
              <rect class="lintje-chart__bar lintje-chart__bar--horizontal ${below ? 'lintje-chart__bar--left' : ''} lintje-chart__mark ${mark.state}"
                    ${styleProps(staggerStyle(i, rows.length))}
                    x=${below ? end : zero} y=${y} width=${Math.abs(end - zero)} height=${barHeight}
                    fill=${aboveThreshold ? aboveThresholdColor : color}
                    data-mark-id=${mark.markId} role=${mark.role} tabindex=${mark.tabIndex}
                    aria-pressed=${mark.pressed} aria-label=${mark.label}
                    @click=${mark.click} @auxclick=${mark.click} @keydown=${mark.keydown} />
              <text x=${below ? end - FIGURE_GAP : end + FIGURE_GAP} y=${rowBaseline(y)}
                    text-anchor=${below ? 'end' : nothing} font-weight="700"
                    class="lintje-chart__data-label ${threshold != null ? 'lintje-chart__data-label--halo' : ''}">
                ${withUnit(value)}
              </text>
            </g>
          `
        })}
        <line class="lintje-chart__row-base" x1=${zero} x2=${zero} y1=${0} y2=${rows.length * rowHeight + 2} />
      </svg>
      </figure>
      ${renderTooltip(controller)}
      ${renderPlotStatus(controller)}
    </div>
  `
}
