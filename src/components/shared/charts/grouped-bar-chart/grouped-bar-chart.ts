/** Grouped bars: several variables side by side per category; the second is the comparison. */
import { html, svg, nothing, type TemplateResult } from 'lit'
import { ref } from 'lit/directives/ref.js'
import { styleProps } from '../../../../core/style-props'
import {
  DEFAULT_PLOT_AREA,
  LABEL_ROOM_BELOW,
  axisColumn,
  band,
  barSpan,
  valueScale,
  yPosition,
} from '../shared/scale'
import { formatNumber, formatDataLabel, dataLabelFits } from '../../../../core/format'
import { staggerStyle, zeroStyle } from '../shared/stagger'
import { DEFAULT_SERIES_COLOR, chartColor } from '../shared/colors'
import {
  NO_DATA_KEY,
  renderChartFrame,
  renderLegend,
  thinNames,
  type LegendItem,
  type SvgSlot,
} from '../shared/axes'
import { renderTooltip } from '../shared/tooltip'
import { chartArea, type ChartOptions, type TooltipContent } from '../shared/controller'
import { layerMotion, layerWeights } from '../shared/layer-motion'
import { markSelection } from '../shared/mark-select'
import { nearestHit, type MarkBox } from '../shared/nearest-mark'
import { plotKeys, renderPlotStatus } from '../shared/plot-keys'
import type { ChartSpec } from '../shared/types'

const NO_DATA = 'geen gegevens'
const known = (values: (number | null)[]): number[] =>
  values.filter((value): value is number => value != null)

type GroupedBarSpec = Extract<ChartSpec, { kind: 'grouped-bar' }>

export function renderGroupedBarChart(spec: GroupedBarSpec, options: ChartOptions): TemplateResult {
  const { controller, description } = options
  const { labels, axisTitle, small = false } = spec
  const id = controller.id

  controller.measure({
    width: true,
    height: options.height ?? (small ? '--chart-h-small' : '--chart-h-main'),
    // In the modal the token is the body's inner height; the legend and axis title come off it.
    fit: Boolean(options.expanded) && !options.mobile,
  })

  const series = spec.series.map((row, j) => ({
    ...row,
    color:
      chartColor(row.color) ?? (j === 0 ? DEFAULT_SERIES_COLOR : 'var(--color-chart-secondary)'),
    hidden: controller.hiddenSeries.includes(row.label),
  }))
  const visible = series.filter((row) => !row.hidden)
  const selection = markSelection(
    options,
    visible.flatMap((row) => row.links ?? []),
  )
  // Every series sets the scale, so switching one off moves nothing up or down.
  const { min, max, ticks } = valueScale(series.flatMap((row) => known(row.values)))
  const axis = axisColumn(ticks, controller.width, { font: controller.font })
  const slotWidth =
    band(0, labels.length, chartArea(options, { left: axis.width })).width /
    Math.max(1, visible.length)
  // Kept while a switch makes the labels fit or not, so it moves nothing up or down.
  const labelRoom = min < 0 ? LABEL_ROOM_BELOW : 0
  const area = chartArea(options, {
    left: axis.width,
    bottom: DEFAULT_PLOT_AREA.bottom + labelRoom,
  })
  const baseline = area.height - area.bottom
  const yAt = (value: number) => yPosition(value, max, area, min)
  const zero = yAt(0)
  // A bar switched off narrows out and its neighbours close up; its nodes stay, so switched back
  // on it widens in place rather than drawing in again.
  const weights = layerWeights(
    controller,
    series.map((row) => row.label).join('\u0000'),
    series.map((row) => (row.hidden ? 0 : 1)),
  )
  const motion = layerMotion(controller)
  const unit =
    band(0, labels.length, area).width /
    Math.max(
      1,
      weights.reduce((a, b) => a + b, 0),
    )
  const offsets = weights.map((_, j) => weights.slice(0, j).reduce((a, b) => a + b, 0) * unit)
  // Labels only if each fits its slot; adjacent slots are 2 px apart.
  const showLabels = visible.every((row) =>
    known(row.values).every((value) =>
      dataLabelFits(formatDataLabel(value, slotWidth), slotWidth - 2),
    ),
  )

  const legend: LegendItem[] = series.map((row) => ({
    label: row.label,
    color: row.color,
    shape: 'square',
    hidden: row.hidden,
    fixed: series.length < 2,
  }))
  if (visible.some((row) => row.values.some((value) => value == null))) legend.push(NO_DATA_KEY)

  const contentAt = (i: number): TooltipContent => ({
    title: labels[i],
    rows: visible.map((row) => ({
      label: row.label,
      value: row.values[i] == null ? NO_DATA : formatNumber(row.values[i]!),
      color: row.color,
    })),
  })
  const keys = plotKeys(controller, labels.length, (i) => ({
    x: band(i, labels.length, area).center,
    y: yAt(Math.max(0, ...known(visible.map((row) => row.values[i])))),
    content: contentAt(i),
  }))

  const boxes: MarkBox[] = []
  const marks: SvgSlot = labels.map((label, i) => {
    const group = band(i, labels.length, area)
    return svg`
      <g class="lintje-chart__bar-group ${min < 0 ? 'lintje-chart__bar-group--across' : ''} ${controller.hoverIndex === i ? 'is-hovered' : ''}"
         ${styleProps({ ...staggerStyle(i, labels.length), ...(min < 0 ? zeroStyle(zero) : {}) })}
         @mousemove=${(event: MouseEvent) => keys.point(event, i)}
         @mouseleave=${keys.leave}>
        ${series.map((row, j) => {
          const value = row.values[i]
          const x = group.x + offsets[j]
          const width = Math.max(0, weights[j] * unit - 2)
          // A missing value is no bar of height 0: its slot is hatched over the plot's height (rule 15).
          if (value == null) {
            return svg`<rect class="lintje-chart__missing" x=${x} y=${area.top} width=${width}
                             height=${Math.max(0, baseline - area.top)} fill="url(#hatch-${id})" />`
          }
          const { top: y, height } = barSpan(value, yAt(value), zero)
          // A bar switched off is no mark: not to the pointer, the keyboard or the reader.
          const mark = row.hidden
            ? undefined
            : selection.of(
                row.links?.[i],
                `${label} · ${row.label}`,
                `${label}, ${row.label}: ${formatNumber(value)}`,
              )
          boxes.push({ x, y, width, height, mark })
          return svg`
            <g>
              <rect class="lintje-chart__bar lintje-chart__mark ${mark?.state ?? ''}"
                    x=${x} y=${y} width=${width}
                    height=${height} fill=${row.color}
                    data-mark-id=${mark?.markId ?? nothing} role=${mark?.role ?? nothing}
                    tabindex=${mark?.tabIndex ?? nothing} aria-pressed=${mark?.pressed ?? nothing}
                    aria-label=${mark?.label ?? nothing} aria-hidden=${mark ? nothing : 'true'}
                    @click=${mark?.click ?? nothing} @auxclick=${mark?.click ?? nothing} @keydown=${mark?.keydown ?? nothing} />
              <!-- Every label keeps its node and fades, so one that fits after a switch does not
                   draw in again. -->
              <g class="lintje-chart__series ${!row.hidden && showLabels ? '' : 'is-off'}">
                <text x=${x + width / 2} y=${value < 0 ? y + height + 15 : y - 4} text-anchor="middle"
                      class="lintje-chart__data-label">${formatDataLabel(value, slotWidth)}</text>
              </g>
            </g>
          `
        })}
      </g>
    `
  })

  return html`
    <div class="lintje-chart-wrap"
         ${ref(controller.attach)} ?data-in-view=${controller.inView} data-tooltip-anchor
         @keydown=${(event: KeyboardEvent) => controller.dismiss(event) || selection.escape(event)}>
      ${renderLegend({ items: legend, onToggle: (key) => controller.toggleSeries(key) })}
      ${renderChartFrame(
        {
          font: controller.font,
          id,
          ticks,
          min,
          max,
          labelRoom,
          area,
          axisTitle,
          description,
          formatTick: axis.format,
          xLabels: thinNames(
            labels.map((label, i) => ({ label, x: band(i, labels.length, area).center })),
            controller,
          ),
          interactive: selection.interactive,
          keys,
        },
        nearestHit(area, boxes, svg`<g ${ref(motion.attach)}>${marks}</g>`),
      )}
      ${renderTooltip(controller)}
      ${renderPlotStatus(controller)}
    </div>
  `
}
