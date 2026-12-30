/**
 * Progress against a target, in one colour: the dashed goal line and the figure say whether it is
 * reached; the fill does not judge. The axis runs to 110 so a bar visibly crosses the
 * line, and further where a bar or the target would otherwise leave the drawing. The
 * goal is the legend's one switch; the bars have no key.
 */
import { html, svg, nothing, type TemplateResult } from 'lit'
import { ref } from 'lit/directives/ref.js'
import { styleProps } from '../../../../core/style-props'
import { formatPercent, textWidth } from '../../../../core/format'
import { rowLabelColumn } from '../shared/scale'
import { staggerStyle } from '../shared/stagger'
import { renderTooltip } from '../shared/tooltip'
import { chartColor, DEFAULT_SERIES_COLOR, insideLabelClass, labelInk } from '../shared/colors'
import { renderRowGap, rowBaseline, rowsHeight } from '../horizontal-bar-chart/horizontal-bar-chart'
import { NO_DATA_KEY, renderHatch, renderLegend, THRESHOLD_KEY } from '../shared/axes'
import type { ChartOptions, TooltipContent } from '../shared/controller'
import { plotKeys, renderPlotStatus } from '../shared/plot-keys'
import type { ChartSpec } from '../shared/types'

type TargetProgressSpec = Extract<ChartSpec, { kind: 'target-progress' }>

const NO_DATA = 'geen gegevens'

export function renderTargetProgressChart(
  spec: TargetProgressSpec,
  options: ChartOptions,
): TemplateResult {
  const { controller, description } = options
  const { rows, target = 100, targetLabel } = spec
  const id = controller.id

  const rowHeight = 26
  const barHeight = 16
  const height = rowsHeight(rows.length)
  controller.measure({ width: true, height })
  const width = controller.width
  const column = rowLabelColumn(
    rows.map((row) => row.label),
    width,
    { font: controller.font },
  )
  const { labelEnd, barStart } = column
  const plotWidth = Math.max(40, width - barStart - 70)
  // The room right of 110 takes a bar somewhat past it; one that would leave the drawing, or a
  // target there, scales the axis.
  const reach = Math.max(target, ...rows.map((row) => row.value ?? 0))
  const axisMax = Math.max(110, (reach * plotWidth) / Math.max(plotWidth, width - barStart - 1))
  const scale = (value: number) => (plotWidth * value) / axisMax
  const targetX = barStart + scale(target)
  const targetText = `${targetLabel ?? 'doel'} ${formatPercent(target)}`
  // Right of the line, or left of it where the drawing ends first.
  const targetRight = targetX + 6 + textWidth(targetText, controller.font) <= width
  // No room right of the bar: the label goes inside it.
  const labelInside = (value: number) => barStart + scale(value) + 46 > width
  const color = chartColor(spec.color) ?? DEFAULT_SERIES_COLOR
  const inside = insideLabelClass(labelInk(spec.color) ?? 'ink')
  const goalOff = controller.hiddenSeries.includes(THRESHOLD_KEY)
  const progressRow = (value: number | null) =>
    value == null
      ? { label: 'Voortgang', value: NO_DATA }
      : { label: 'Voortgang', value: formatPercent(value), color }
  const missing = rows.some((row) => row.value == null)
  const contentAt = (i: number): TooltipContent => ({
    title: rows[i].label,
    rows: [
      progressRow(rows[i].value),
      ...(goalOff
        ? []
        : [
            {
              label: targetLabel ?? 'Doel',
              value: formatPercent(target),
              color: 'var(--color-chart-emphasis)',
              marker: 'dashed' as const,
            },
          ]),
    ],
  })
  const keys = plotKeys(controller, rows.length, (i) => ({
    x: barStart + scale(rows[i].value ?? 0),
    y: i * rowHeight + 4,
    content: contentAt(i),
  }))

  return html`
    <div class="lintje-chart-wrap lintje-chart--rows" ${ref(controller.attach)} ?data-in-view=${controller.inView}
         data-tooltip-anchor @keydown=${(event: KeyboardEvent) => controller.dismiss(event)}>
      ${renderLegend({
        items: [
          {
            key: THRESHOLD_KEY,
            label: `${targetLabel ?? 'Doel'} ${formatPercent(target)}`,
            color: 'var(--color-chart-emphasis)',
            shape: 'dashed',
            hidden: goalOff,
          },
          ...(missing ? [NO_DATA_KEY] : []),
        ],
        onToggle: (key) => controller.toggleSeries(key),
      })}
      <figure class="lintje-chart">
      <svg viewBox="0 0 ${width} ${height}" class="lintje-chart__svg" role="img"
           aria-labelledby="${id}-desc" width=${width} height=${height} ${styleProps({ height: `${height}px` })}
           tabindex="0" @keydown=${keys.keydown} @focus=${keys.focus} @blur=${keys.blur}>
        <desc id="${id}-desc">${description}</desc>
        ${missing ? svg`<defs>${renderHatch(`hatch-${id}`)}</defs>` : nothing}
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
          const barWidth = scale(value)
          return svg`
            <g class="lintje-chart__bar-row ${controller.hoverIndex === i ? 'is-hovered' : ''}"
               @mousemove=${(event: MouseEvent) => keys.point(event, i)}
               @mouseleave=${keys.leave}>
              <rect x=${0} y=${y - 5} width=${width} height=${rowHeight} fill="transparent" />
              <text x=${labelEnd} y=${rowBaseline(y)} text-anchor="end" class="lintje-chart__axis-label">${column.fit(row.label)}</text>
              <rect class="lintje-chart__bar lintje-chart__bar--horizontal" ${styleProps(staggerStyle(i, rows.length))}
                    x=${barStart} y=${y} width=${Math.max(0, barWidth)} height=${barHeight} fill=${color} />
              ${
                labelInside(value)
                  ? svg`<text x=${barStart + barWidth - 6} y=${rowBaseline(y)} text-anchor="end"
                              class="lintje-chart__data-label ${inside}" font-weight="700">${formatPercent(value)}</text>`
                  : nothing
              }
            </g>
          `
        })}
        <line class="lintje-chart__row-base" x1=${barStart} x2=${barStart} y1=${0} y2=${rows.length * rowHeight + 2} />
        <g class="lintje-chart__series ${goalOff ? 'is-off' : ''}">
          <line class="lintje-chart__threshold" x1=${targetX} x2=${targetX} y1=${0} y2=${rows.length * rowHeight + 2} />
          <text x=${targetX + (targetRight ? 6 : -6)} y=${rows.length * rowHeight + 16} text-anchor=${targetRight ? 'start' : 'end'}
                class="lintje-chart__axis-label">${targetText}</text>
        </g>
        <!-- Over the line, so the halo cuts it where a label right of its bar crosses it. -->
        ${rows.map((row, i) =>
          row.value == null || labelInside(row.value)
            ? nothing
            : svg`<text x=${barStart + scale(row.value) + 6} y=${rowBaseline(i * rowHeight + 4)}
                        class="lintje-chart__data-label lintje-chart__data-label--halo" font-weight="700"
                        @mousemove=${(event: MouseEvent) => keys.point(event, i)}
                        @mouseleave=${keys.leave}>${formatPercent(row.value)}</text>`,
        )}
      </svg>
      </figure>
      ${renderTooltip(controller)}
      ${renderPlotStatus(controller)}
    </div>
  `
}
