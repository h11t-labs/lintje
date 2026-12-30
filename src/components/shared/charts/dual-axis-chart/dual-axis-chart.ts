/**
 * Two y-axes, each a line in the color of its series; their labels are in the axis grey of every
 * chart, since yellow is never text. Below zero they share one zero line.
 */
import { html, svg, nothing, type TemplateResult } from 'lit'
import { ref } from 'lit/directives/ref.js'
import { styleProps } from '../../../../core/style-props'
import {
  AXIS_GAP,
  axisColumn,
  band,
  barSpan,
  figureDecimals,
  fractionDigits,
  pairedScales,
  yPosition,
} from '../shared/scale'
import { formatNumber } from '../../../../core/format'
import { staggerStyle, zeroStyle } from '../shared/stagger'
import { DEFAULT_SERIES_COLOR, chartColor, lineCasing } from '../shared/colors'
import {
  drawingRole,
  NO_DATA_KEY,
  renderHatch,
  renderLegend,
  thinNames,
  THRESHOLD_KEY,
  type LegendItem,
} from '../shared/axes'
import { LONE_POINT_RADIUS, knownRuns } from '../shared/runs'
import { renderTooltip } from '../shared/tooltip'
import { chartArea, type ChartOptions, type TooltipContent } from '../shared/controller'
import { plotKeys, renderPlotStatus } from '../shared/plot-keys'
import type { ChartSpec } from '../shared/types'

type DualAxisSpec = Extract<ChartSpec, { kind: 'dual-axis' }>

export function renderDualAxisChart(spec: DualAxisSpec, options: ChartOptions): TemplateResult {
  const { controller, description } = options
  const { labels, threshold, thresholdLabel, small = false, pendingHours = 0 } = spec
  const left = { ...spec.left, color: chartColor(spec.left.color) }
  const right = { ...spec.right, color: chartColor(spec.right.color) }
  const id = controller.id

  controller.measure({
    width: true,
    height: options.height ?? (small ? '--chart-h-small' : '--chart-h-main'),
    // In the modal the token is the body's inner height; the legend and axis title come off it.
    fit: Boolean(options.expanded) && !options.mobile,
  })

  const leftColor = left.color ?? DEFAULT_SERIES_COLOR
  const rightColor = right.color ?? 'var(--color-chart-dark-yellow)'

  const known = (values: (number | null)[]) => values.filter((value) => value != null)
  const [l, r] = pairedScales(known(left.values), [...known(right.values), threshold ?? 0])
  const leftDecimals = figureDecimals(left.values)
  const rightDecimals = figureDecimals(right.values)
  const leftAxis = axisColumn(l.ticks, controller.width, { font: controller.font })
  const rightAxis = axisColumn(r.ticks, controller.width, { font: controller.font })
  const area = chartArea(options, { left: leftAxis.width, right: rightAxis.width })
  const baseline = area.height - area.bottom
  const leftY = (value: number) => yPosition(value, l.max, area, l.min)
  const rightY = (value: number) => yPosition(value, r.max, area, r.min)
  const zero = leftY(0)

  // Keyed by side, since both series may carry the same label. Switched off, a series leaves its
  // axis standing, so the other one keeps its scale.
  const leftHidden = controller.hiddenSeries.includes('left')
  const rightHidden = controller.hiddenSeries.includes('right')
  const thresholdOff = controller.hiddenSeries.includes(THRESHOLD_KEY)
  const off = (hidden: boolean) => `lintje-chart__series ${hidden ? 'is-off' : ''}`
  const withUnit = (value: number | null, decimals: number, unit?: string) =>
    value == null ? 'geen gegevens' : `${formatNumber(value, decimals)}${unit ? ` ${unit}` : ''}`
  // The norm with its own decimals, in Dutch, with the unit of the axis it stands on.
  const normText =
    threshold == null
      ? ''
      : `${formatNumber(threshold, fractionDigits(threshold))}${right.unit ? ` ${right.unit}` : ''}`
  const legend: LegendItem[] = [
    {
      key: 'left',
      label: `${left.label} (linkeras)`,
      color: leftColor,
      shape: 'square',
      hidden: leftHidden,
    },
    {
      key: 'right',
      label: `${right.label} (rechteras)`,
      color: rightColor,
      shape: 'line',
      hidden: rightHidden,
    },
    ...(threshold != null
      ? [
          {
            key: THRESHOLD_KEY,
            label: thresholdLabel ?? `Norm ${normText}`,
            color: 'var(--color-chart-emphasis)',
            shape: 'dashed' as const,
            hidden: thresholdOff,
          },
        ]
      : []),
    ...(pendingHours > 0 || left.values.some((value) => value == null) ? [NO_DATA_KEY] : []),
  ]

  // Measured, as every framed kind thins them: a label never runs into the next.
  const xLabels = thinNames(
    labels.map((label, i) => ({ label, x: band(i, labels.length, area).center })),
    controller,
  )
  const hoverIndex = controller.hoverIndex
  const thresholdY = threshold == null ? null : rightY(threshold)
  const rightCasing = lineCasing(rightColor)
  // A missing value breaks the line (rule 15): one polyline per run of known values.
  const rightRuns = knownRuns(right.values, (value, i) => ({
    x: band(i, labels.length, area).center,
    y: rightY(value),
  }))
  const contentAt = (i: number): TooltipContent => ({
    title: labels[i],
    rows: [
      ...(leftHidden
        ? []
        : [
            {
              label: left.label,
              value: withUnit(left.values[i], leftDecimals, left.unit),
              color: leftColor,
            },
          ]),
      ...(rightHidden
        ? []
        : [
            {
              label: right.label,
              value: withUnit(right.values[i], rightDecimals, right.unit),
              color: rightColor,
              // The swatch has the legend's form: the right series is a line.
              marker: 'line' as const,
            },
          ]),
      ...(threshold == null || thresholdOff
        ? []
        : [
            {
              label: thresholdLabel ?? 'Norm',
              value: normText,
              color: 'var(--color-chart-emphasis)',
              marker: 'dashed' as const,
            },
          ]),
    ],
  })
  const keys = plotKeys(controller, labels.length, (i) => ({
    x: band(i, labels.length, area).center,
    y: Math.min(
      leftHidden || left.values[i] == null ? baseline : leftY(left.values[i]!),
      rightHidden || right.values[i] == null ? baseline : rightY(right.values[i]!),
    ),
    content: contentAt(i),
  }))

  return html`
    <div class="lintje-chart-wrap"
         ${ref(controller.attach)} ?data-in-view=${controller.inView} data-tooltip-anchor
         @keydown=${(event: KeyboardEvent) => controller.dismiss(event)}>
      ${renderLegend({ items: legend, onToggle: (key) => controller.toggleSeries(key) })}
      <figure class="lintje-chart">
        <svg viewBox="0 0 ${area.width} ${area.height}" class="lintje-chart__svg" role=${drawingRole(false)}
             aria-labelledby="${id}-desc" width=${area.width} height=${area.height}
             tabindex="0" @keydown=${keys.keydown} @focus=${keys.focus} @blur=${keys.blur}>
          <desc id="${id}-desc">${description}</desc>
          <defs>
            ${renderHatch(`hatch-${id}`)}
          </defs>
          <!-- Incomplete hours at the end: hatched, never drawn as zero. -->
          ${
            pendingHours > 0
              ? (() => {
                  const first = band(labels.length - pendingHours, labels.length, area)
                  return svg`<rect x=${first.x - (first.bandWidth - first.width) / 2} y=${area.top}
                             width=${area.width - area.right - first.x + (first.bandWidth - first.width) / 2}
                             height=${baseline - area.top} fill="url(#hatch-${id})" />`
                })()
              : nothing
          }

          ${l.ticks.map((tick) => {
            const y = leftY(tick)
            const isZero = tick === 0
            return svg`
              <g>
                <line x1=${area.left} x2=${area.width - area.right} y1=${y} y2=${y}
                      stroke=${isZero ? 'var(--color-chart-zero)' : 'var(--color-chart-grid)'}
                      stroke-width=${isZero ? 1.5 : 1} />
                <text x=${area.left - AXIS_GAP} y=${y + 4} text-anchor="end" class="lintje-chart__axis-label">
                  ${leftAxis.format(tick)}
                </text>
              </g>
            `
          })}
          ${r.ticks.map(
            (tick) => svg`
            <text x=${area.width - area.right + AXIS_GAP} y=${rightY(tick) + 4}
                  class="lintje-chart__axis-label">${rightAxis.format(tick)}</text>
          `,
          )}

          <!-- 2 px axis lines in the color of their series -->
          <line x1=${area.left} x2=${area.left} y1=${area.top} y2=${baseline} stroke=${leftColor} stroke-width="2" />
          <line x1=${area.width - area.right} x2=${area.width - area.right} y1=${area.top} y2=${baseline}
                stroke=${rightColor} stroke-width="2" />

          <!-- Bars grow in one after another; the hit areas below sit on top, so hover comes
               from hoverIndex rather than :hover. -->
          <g class=${off(leftHidden)}>
          ${left.values.map((value, i) => {
            const slot = band(i, labels.length, area)
            // An empty slot is hatched, not a bar of height 0 (rule 15).
            if (value == null) {
              return svg`<rect class="lintje-chart__missing" x=${slot.x} y=${area.top} width=${slot.width}
                               height=${Math.max(0, baseline - area.top)} fill="url(#hatch-${id})" />`
            }
            const { top, height } = barSpan(value, leftY(value), zero)
            return svg`
              <g class="lintje-chart__bar-group ${l.min < 0 ? 'lintje-chart__bar-group--across' : ''} ${hoverIndex === i ? 'is-hovered' : ''}"
                 ${styleProps({ ...staggerStyle(i, labels.length), ...(l.min < 0 ? zeroStyle(zero) : {}) })}>
                <rect class="lintje-chart__bar" x=${slot.x} y=${top} width=${slot.width}
                      height=${height} fill=${leftColor} />
              </g>
            `
          })}
          </g>

          ${
            thresholdY != null
              ? svg`<g class=${off(thresholdOff)}>
                  <g class="lintje-chart__reference">
                    <line class="lintje-chart__threshold" x1=${area.left} x2=${area.width - area.right}
                          y1=${thresholdY} y2=${thresholdY} />
                  </g>
                </g>`
              : nothing
          }

          <g class=${off(rightHidden)}>
          <g class="lintje-chart__reveal">
            ${rightRuns.map((run) => {
              const points = run.map(({ x, y }) => `${x},${y}`).join(' ')
              return svg`
                  ${
                    rightCasing && run.length > 1
                      ? svg`<polyline class="lintje-chart__line lintje-chart__line--casing"
                                    stroke=${rightCasing} points=${points} />`
                      : nothing
                  }
                  ${
                    run.length === 1
                      ? svg`<circle cx=${run[0].x} cy=${run[0].y} r=${LONE_POINT_RADIUS} fill=${rightColor} />`
                      : svg`<polyline class="lintje-chart__line" stroke=${rightColor} points=${points} />`
                  }
                `
            })}
          </g>
          </g>

          <!-- The norm's words over the right series, so their halo cuts the line. -->
          ${
            thresholdY != null
              ? svg`<g class=${off(thresholdOff)}>
                  <g class="lintje-chart__reference">
                    <text x=${area.left + 6} y=${thresholdY - 6}
                          class="lintje-chart__axis-label lintje-chart__axis-label--halo">
                      ${thresholdLabel ?? `norm ${normText}`}
                    </text>
                  </g>
                </g>`
              : nothing
          }

          ${xLabels.map(
            ({ label, x }) => svg`
            <text x=${x} y=${area.height - 8} text-anchor="middle" class="lintje-chart__axis-label">${label}</text>
          `,
          )}

          <!-- Hover point on the right-axis line; no point for a missing value. -->
          ${
            hoverIndex != null && !rightHidden && right.values[hoverIndex] != null
              ? svg`<circle class="lintje-chart__hover-point" r="4" fill=${rightColor}
                          cx=${band(hoverIndex, labels.length, area).center}
                          cy=${rightY(right.values[hoverIndex]!)} />
                    ${
                      lineCasing(rightColor)
                        ? svg`<circle class="lintje-chart__hover-casing" r="4" stroke=${lineCasing(rightColor)}
                                      cx=${band(hoverIndex, labels.length, area).center}
                                      cy=${rightY(right.values[hoverIndex]!)} />`
                        : nothing
                    }`
              : nothing
          }
          ${labels.map((_, i) => {
            const slot = band(i, labels.length, area)
            return svg`
              <rect x=${slot.center - slot.bandWidth / 2} y=${area.top} width=${slot.bandWidth} height=${baseline - area.top}
                    fill="transparent"
                    @mousemove=${(event: MouseEvent) => keys.point(event, i)}
                    @mouseleave=${keys.leave} />
            `
          })}
        </svg>
      </figure>
      ${renderTooltip(controller)}
      ${renderPlotStatus(controller)}
    </div>
  `
}
