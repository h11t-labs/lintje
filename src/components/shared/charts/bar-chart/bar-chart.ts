/**
 * Vertical bars with data labels, an optional solid trend line in the emphasis colour and a
 * forecast. When one label doesn't fit, all data labels drop rather than leaving single bars
 * unlabeled. A forecast bar is open, never the full colour of a measured one.
 */
import { html, svg, nothing, type TemplateResult } from 'lit'
import { ref } from 'lit/directives/ref.js'
import { styleProps } from '../../../../core/style-props'
import {
  DEFAULT_PLOT_AREA,
  LABEL_ROOM_BELOW,
  axisColumn,
  band,
  barSpan,
  yPosition,
  type PlotArea,
} from '../shared/scale'
import { formatNumber, formatDataLabel, dataLabelFits, textWidth } from '../../../../core/format'
import { staggerStyle, zeroStyle } from '../shared/stagger'
import { DEFAULT_SERIES_COLOR, chartColor, lineCasing } from '../shared/colors'
import {
  NO_DATA_KEY,
  renderAsOfMarker,
  renderChartFrame,
  renderLegend,
  thinNames,
  type LegendItem,
  type SvgSlot,
} from '../shared/axes'
import { renderTooltip } from '../shared/tooltip'
import { chartArea, type ChartOptions, type TooltipContent } from '../shared/controller'
import { markSelection } from '../shared/mark-select'
import { nearestHit, type MarkBox } from '../shared/nearest-mark'
import { plotKeys, renderPlotStatus } from '../shared/plot-keys'
import { LONE_POINT_RADIUS, knownRuns } from '../shared/runs'
import {
  FORECAST_LABEL,
  INTERVAL_LABEL,
  boundsAt,
  forecastScale,
  forecastDescription,
  forecastRoom,
  forecastStart,
  forecastWordFits,
  hasInterval,
  intervalRow,
  intervalValues,
} from '../shared/forecast'
import type { ChartSpec } from '../shared/types'

/** Tints of one color, for a subdivision of a single variable. */
export const TINTS = [
  'var(--color-chart-tint-1)',
  'var(--color-chart-tint-2)',
  'var(--color-chart-tint-3)',
  'var(--color-chart-tint-4)',
  'var(--color-chart-tint-5)',
]

type BarSpec = Extract<ChartSpec, { kind: 'bar' }>

/** The width of the caps on a forecast bar's margin. */
const INTERVAL_CAP = 8

const NO_DATA = 'geen gegevens'

export function renderBarChart(spec: BarSpec, options: ChartOptions): TemplateResult {
  const { controller, description } = options
  const { labels, values, axisTitle, trend, dataLabels = true, small = false, links } = spec
  const color = chartColor(spec.color) ?? DEFAULT_SERIES_COLOR
  const from = forecastStart(spec.forecastFrom, labels.length)
  const forecastLabel = spec.forecastLabel ?? FORECAST_LABEL
  const name = axisTitle ?? 'Waarde'
  // The edge of an open bar and its margin: a light colour's dark edge, so it reaches 3:1.
  const edge = lineCasing(color) ?? color
  const isForecast = (i: number) => from != null && i >= from
  const id = controller.id
  const selection = markSelection(options, links ?? [])
  const missing = values.some((value) => value == null)

  controller.measure({
    width: true,
    height: options.height ?? (small ? '--chart-h-small' : '--chart-h-main'),
    // In the modal the token is the body's inner height; the legend and axis title come off it.
    fit: Boolean(options.expanded) && !options.mobile,
  })

  const { min, max, ticks } = forecastScale(
    values.filter((value): value is number => value != null),
    from != null ? intervalValues(spec.forecast) : [],
  )
  const axis = axisColumn(ticks, controller.width, { font: controller.font })
  // Between the band of the last measured bar and that of the first forecast one; it does not
  // depend on the top, which leaves the forecast's word a row of its own when it needs one.
  const boundaryAt = (plot: PlotArea) => {
    const first = band(from!, labels.length, plot)
    return first.center - first.bandWidth / 2
  }
  const across = chartArea(options, { left: axis.width })
  const fits =
    from == null || forecastWordFits(boundaryAt(across), across, forecastLabel, controller.font)
  // Labels only if each fits its band with 4 px to spare; the band depends on the width alone.
  const { width: barWidth, bandWidth } = band(0, labels.length, across)
  const showLabels =
    dataLabels &&
    values.every(
      (value) => value == null || dataLabelFits(formatDataLabel(value, barWidth), bandWidth - 4),
    )
  const labelRoom = min < 0 && showLabels ? LABEL_ROOM_BELOW : 0
  const area = chartArea(options, {
    left: axis.width,
    bottom: DEFAULT_PLOT_AREA.bottom + labelRoom,
    ...(from != null ? { top: DEFAULT_PLOT_AREA.top + forecastRoom(fits) } : {}),
  })
  // The margin of a forecast bar, clamped to the plot; none without both bounds.
  const intervalAt = (i: number) => {
    if (!isForecast(i) || values[i] == null) return null
    const { low, high } = boundsAt(spec.forecast, i)
    if (low == null || high == null) return null
    const clamp = (value: number) => yAt(Math.min(max, Math.max(min, value)))
    return { top: clamp(high), bottom: clamp(low) }
  }
  const baseline = area.height - area.bottom
  const yAt = (value: number) => yPosition(value, max, area, min)
  const zero = yAt(0)

  const contentAt = (i: number): TooltipContent => ({
    title: labels[i],
    ...(isForecast(i) ? { note: forecastLabel.toLowerCase() } : {}),
    rows: [
      {
        label: name,
        value: values[i] == null ? NO_DATA : formatNumber(values[i]!),
        color,
        ...(isForecast(i) ? { marker: 'open' as const } : {}),
      },
      ...(isForecast(i) && spec.forecast ? [intervalRow(spec.forecast, i)] : []),
      // The trend's figure, as the CSV gives it; the swatch is its line.
      ...(trend
        ? [
            {
              label: 'Trend',
              value: trend[i] == null ? NO_DATA : formatNumber(trend[i]!),
              color: 'var(--color-chart-emphasis)',
              marker: 'line' as const,
            },
          ]
        : []),
    ],
  })
  const keys = plotKeys(controller, labels.length, (i) => ({
    x: band(i, labels.length, area).center,
    y:
      values[i] == null
        ? area.top
        : Math.min(yAt(values[i]!), zero, intervalAt(i)?.top ?? Infinity),
    content: contentAt(i),
  }))
  const boundaryX = from != null ? boundaryAt(area) : 0

  // A missing value breaks the trend, as it breaks a line (rule 15).
  const trendRuns = knownRuns(trend ?? [], (value, i) => ({
    x: band(i, labels.length, area).center,
    y: yAt(value),
  }))

  const legend: LegendItem[] = [
    ...(from != null
      ? [
          { label: name, color, shape: 'square' as const, fixed: true },
          { label: forecastLabel, color, shape: 'open' as const, fixed: true },
          ...(hasInterval(spec.forecast, from, labels.length)
            ? [
                {
                  label: spec.intervalLabel ?? INTERVAL_LABEL,
                  color,
                  shape: 'interval' as const,
                  fixed: true,
                },
              ]
            : []),
        ]
      : []),
    ...(trendRuns.length > 0
      ? [
          {
            label: 'Trend',
            color: 'var(--color-chart-emphasis)',
            shape: 'line' as const,
            fixed: true,
          },
        ]
      : []),
    ...(missing ? [NO_DATA_KEY] : []),
  ]

  const boxes: MarkBox[] = []
  const marks: SvgSlot = [
    values.map((value, i) => {
      const slot = band(i, labels.length, area)
      // A missing value is no bar of height 0: its slot is hatched over the plot's height (rule 15).
      if (value == null) {
        return svg`<rect class="lintje-chart__missing" x=${slot.x} y=${area.top} width=${slot.width}
                         height=${Math.max(0, baseline - area.top)} fill="url(#hatch-${id})"
                         @mousemove=${(event: MouseEvent) => keys.point(event, i)}
                         @mouseleave=${keys.leave} />
                   ${
                     textWidth(NO_DATA, controller.font) + 8 <= slot.width
                       ? svg`<text x=${slot.center} y=${(area.top + baseline) / 2 + 4} text-anchor="middle"
                                   class="lintje-chart__as-of-note lintje-chart__data-label--halo">${NO_DATA}</text>`
                       : nothing
                   }`
      }
      const { top: y, height } = barSpan(value, yAt(value), zero)
      const below = value < 0
      const ahead = isForecast(i)
      const interval = intervalAt(i)
      const mark = selection.of(
        links?.[i],
        labels[i],
        `${labels[i]}${ahead ? ` ${forecastLabel.toLowerCase()}` : ''}: ${formatNumber(value)}`,
      )
      // An open bar keeps its edge inside its band, and stands on the zero line.
      const inset = ahead ? 0.75 : 0
      boxes.push({ x: slot.x, y, width: slot.width, height, mark })
      return svg`
        <g class="lintje-chart__bar-group ${below ? 'lintje-chart__bar-group--across' : ''} ${controller.hoverIndex === i ? 'is-hovered' : ''}"
           ${styleProps({ ...staggerStyle(i, labels.length), ...(below ? zeroStyle(zero) : {}) })}
           @mousemove=${(event: MouseEvent) => keys.point(event, i)}
           @mouseleave=${keys.leave}>
          <rect class="lintje-chart__bar lintje-chart__mark ${ahead ? 'lintje-chart__bar--forecast' : ''} ${mark.state}"
                x=${slot.x + inset} y=${below ? y : y + inset} width=${Math.max(0, slot.width - 2 * inset)}
                height=${Math.max(0, height - inset)} fill=${color}
                stroke=${ahead ? edge : nothing}
                data-mark-id=${mark.markId} role=${mark.role} tabindex=${mark.tabIndex}
                aria-pressed=${mark.pressed} aria-label=${mark.label}
                @click=${mark.click} @auxclick=${mark.click} @keydown=${mark.keydown} />
          ${
            interval
              ? svg`<path class="lintje-chart__interval" stroke=${edge}
                          d=${`M${slot.center},${interval.top}V${interval.bottom}M${slot.center - INTERVAL_CAP / 2},${interval.top}h${INTERVAL_CAP}M${slot.center - INTERVAL_CAP / 2},${interval.bottom}h${INTERVAL_CAP}`} />`
              : nothing
          }
          ${
            showLabels
              ? svg`<text x=${slot.center} y=${below ? Math.max(y + height, interval?.bottom ?? 0) + 15 : Math.min(y, interval?.top ?? y) - 5} text-anchor="middle"
                          class="lintje-chart__data-label">
                    ${formatDataLabel(value, slot.width)}
                  </text>`
              : nothing
          }
        </g>
      `
    }),
    trendRuns.length
      ? svg`<g class="lintje-chart__trend">
          ${trendRuns.map((run) =>
            run.length === 1
              ? svg`<circle cx=${run[0].x} cy=${run[0].y} r=${LONE_POINT_RADIUS}
                            fill="var(--color-chart-emphasis)" />`
              : svg`<polyline fill="none" stroke="var(--color-chart-emphasis)" stroke-width="1.5"
                              points=${run.map((point) => `${point.x},${point.y}`).join(' ')} />`,
          )}
        </g>`
      : nothing,
    from != null
      ? renderAsOfMarker({
          mode: 'forecast',
          area,
          x: boundaryX,
          label: forecastLabel,
          font: controller.font,
        })
      : nothing,
  ]

  return html`
    <div class="lintje-chart-wrap"
         ${ref(controller.attach)} ?data-in-view=${controller.inView} data-tooltip-anchor
         @keydown=${(event: KeyboardEvent) => controller.dismiss(event) || selection.escape(event)}>
      ${
        // One series stands alone and is no switch; the forecast, its margin, the trend and the
        // hatching are keys.
        legend.length > 0 ? renderLegend({ items: legend }) : nothing
      }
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
          // The drawing names where measuring stops, as the line chart does.
          description:
            from != null
              ? `${description} ${forecastDescription(labels, from, forecastLabel)}`
              : description,
          formatTick: axis.format,
          xLabels: thinNames(
            labels.map((label, i) => ({ label, x: band(i, labels.length, area).center })),
            controller,
          ),
          underlay:
            from != null
              ? svg`<rect class="lintje-chart__forecast-ground" x=${boundaryX} y=${area.top}
                        width=${Math.max(0, area.width - area.right - boundaryX)}
                        height=${Math.max(0, baseline - area.top)} />`
              : nothing,
          interactive: selection.interactive,
          keys,
        },
        nearestHit(area, boxes, marks),
      )}
      ${renderTooltip(controller)}
      ${renderPlotStatus(controller)}
    </div>
  `
}
