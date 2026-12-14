/**
 * Stacked bars, sequential and normalized to 100 %: tints of one color, darkest at the bottom.
 * Past five parts in the ladder the smallest fold into "Overig" (`foldStack`). A missing value
 * breaks its part and every part above it, as in a stacked area (rule 15); normalized, the whole
 * column is hatched, since no share is known without the total. A value below zero stacks down from
 * the zero line; normalized it is no part of the whole and is left out.
 */
import { html, svg, nothing, type TemplateResult } from 'lit'
import { ref } from 'lit/directives/ref.js'
import { styleProps } from '../../../../core/style-props'
import {
  DEFAULT_PLOT_AREA,
  LABEL_ROOM_BELOW,
  axisColumn,
  band,
  valueScale,
  yPosition,
} from '../shared/scale'
import {
  formatNumber,
  formatPercent,
  formatDataLabel,
  dataLabelFits,
} from '../../../../core/format'
import { staggerStyle, zeroStyle } from '../shared/stagger'
import { chartColor, insideLabelClass, labelInk } from '../shared/colors'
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
import { tintSteps, tintsFor } from '../shared/tints'
import { drawsAsOther, foldStack, isOtherPart, namesOther } from '../shared/fold'
import type { ChartSpec } from '../shared/types'

const NO_DATA = 'geen gegevens'
const NO_SHARE = '—'

const warned = new WeakSet<object>()

type StackedBarSpec = Extract<ChartSpec, { kind: 'stacked-bar' }>

export function renderStackedBarChart(spec: StackedBarSpec, options: ChartOptions): TemplateResult {
  const { controller, description } = options
  const { labels, axisTitle, normalized = false, totalOnTop = true, small = false } = spec
  const id = controller.id

  if (
    import.meta.env?.DEV &&
    normalized &&
    !warned.has(spec) &&
    spec.series.some((row) => row.values.some((value) => value != null && value < 0))
  ) {
    warned.add(spec)
    console.warn(
      'lintje-chart (stacked-bar): een deel van een geheel is nooit negatief; op 100 % weggelaten',
    )
  }

  controller.measure({
    width: true,
    height: options.height ?? (small ? '--chart-h-small' : '--chart-h-main'),
    // In the modal the token is the body's inner height; the legend and axis title come off it.
    fit: Boolean(options.expanded) && !options.mobile,
  })

  // A part without a colour of its own takes the next rung of the ladder. "Overig" joins the
  // ladder as its last rung; where every part has a colour of its own there is none, and it is
  // gray.
  const parts = foldStack(spec.series, (row) => row.color == null)
  const ladder = parts.filter((row) => row.color == null && !namesOther(row)).length
  const joins = ladder > 0 && parts.some(drawsAsOther)
  const rungCount = ladder + (joins ? 1 : 0)
  let rungs = 0
  const series = parts.map((row, j) => {
    const other = drawsAsOther(row)
    return {
      ...row,
      links: isOtherPart(row) ? undefined : row.links,
      folded: isOtherPart(row) ? row.folded : [],
      j,
      rung: other ? (joins ? rungCount - 1 : -1) : row.color == null ? rungs++ : -1,
      color: other ? (joins ? undefined : chartColor('other')) : chartColor(row.color),
      hidden: controller.hiddenSeries.includes(row.label),
    }
  })
  const visible = series.filter((row) => !row.hidden)
  const selection = markSelection(
    options,
    visible.flatMap((row) => row.links ?? []),
  )
  // On 100 % a value below zero is no part of the whole.
  const part = (value: number) => (normalized ? Math.max(0, value) : value)
  // The axis and the shares hold the whole stack, so switching a part off leaves the frame. A
  // sum over a missing part is missing too, never the sum of the rest (rule 15).
  const sumOf = (rows: typeof series, i: number): number | null =>
    rows.some((row) => row.values[i] == null)
      ? null
      : rows.reduce((sum, row) => sum + part(row.values[i]!), 0)
  const totals = labels.map((_, i) => sumOf(series, i))
  const shown = labels.map((_, i) => sumOf(visible, i))
  // The axis reaches the known parts together, as the stacked area's does.
  const reachOf = (rows: typeof series, i: number) => ({
    up: rows.reduce((sum, row) => sum + Math.max(0, row.values[i] ?? 0), 0),
    down: rows.reduce((sum, row) => sum + Math.min(0, row.values[i] ?? 0), 0),
  })
  const reach = labels.flatMap((_, i) => Object.values(reachOf(series, i)))
  const share = (value: number, i: number) => (value / (totals[i] || 1)) * 100
  // A part switched off shrinks out and the parts above settle; its nodes stay, so switched
  // back on it grows in place rather than drawing in again.
  const weights = layerWeights(
    controller,
    series.map((row) => row.label).join('\u0000'),
    series.map((row) => (row.hidden ? 0 : 1)),
  )
  const motion = layerMotion(controller)
  const { min, max, ticks } = normalized
    ? { min: 0, max: 100, ticks: [0, 25, 50, 75, 100] }
    : valueScale(reach)
  const axis = axisColumn(ticks, controller.width, { font: controller.font })
  // A total stands at the end of its stack, so not where a stack goes up and down: it would
  // name a length nobody sees.
  const mixed = labels.some((_, i) => {
    const { up, down } = reachOf(series, i)
    return up > 0 && down < 0
  })
  const hasTotals = totalOnTop && !normalized && !mixed
  const labelRoom = min < 0 && hasTotals ? LABEL_ROOM_BELOW : 0
  const area = chartArea(options, {
    left: axis.width,
    bottom: DEFAULT_PLOT_AREA.bottom + labelRoom,
  })
  const baseline = area.height - area.bottom
  const yAt = (value: number) => yPosition(value, max, area, min)
  const { width: barWidth, bandWidth } = band(0, labels.length, area)
  // Totals only if each one fits its band with 4 px to spare.
  const showTotals =
    hasTotals &&
    shown.every(
      (total) => total == null || dataLabelFits(formatDataLabel(total, bandWidth), bandWidth - 4),
    )

  // The ladder spreads with the number of parts in it, as the pie spreads its parts; the
  // stacking order carries meaning, so the parts keep it.
  const tints = tintsFor(rungCount)
  const colorFor = (row: { color?: string; rung: number }) => row.color ?? tints[row.rung]

  // Without a colour of its own a series is a rung of the ladder, which names its ink.
  const steps = tintSteps(rungCount)
  const insideLabel = (j: number): string | null => {
    const named = parts[j].color
    if (named === 'remainder') return 'lintje-chart__data-label--inside-text'
    const { rung } = series[j]
    const ink = rung >= 0 ? labelInk(undefined, steps[rung]) : labelInk(named, 1)
    return ink ? insideLabelClass(ink) : null
  }

  // Normalized, a known part's share needs the whole stack known: without it, a dash.
  const valueText = (value: number | null, i: number) =>
    value == null
      ? NO_DATA
      : !normalized
        ? formatNumber(value)
        : totals[i] == null || value < 0
          ? NO_SHARE
          : formatPercent(share(value, i))
  const contentAt = (i: number): TooltipContent => ({
    title: labels[i],
    rows: visible.flatMap((row) => [
      { label: row.label, value: valueText(row.values[i], i), color: colorFor(row) },
      // The parts "Overig" holds, each named, indented under it.
      ...row.folded.map((part) => ({
        label: part.label,
        value: valueText(part.values[i], i),
        part: true,
      })),
    ]),
  })
  const keys = plotKeys(controller, labels.length, (i) => {
    const top = shown[i]
    return {
      x: band(i, labels.length, area).center,
      y:
        top == null || (normalized && totals[i] == null)
          ? area.top
          : yAt(normalized ? share(top, i) : reachOf(visible, i).up),
      content: contentAt(i),
    }
  })

  const legend: LegendItem[] = series.map((row) => ({
    label: row.label,
    color: colorFor(row),
    shape: 'square',
    hidden: row.hidden,
    fixed: series.length < 2,
  }))
  if (shown.some((sum, i) => sum == null || (normalized && totals[i] == null)))
    legend.push(NO_DATA_KEY)

  const boxes: MarkBox[] = []
  const marks: SvgSlot = labels.map((label, i) => {
    const group = band(i, labels.length, area)
    let up = 0
    let down = 0
    // Normalized without the total nothing is drawn; otherwise up to the first part shown that
    // is missing here, which breaks off with every part above it.
    let broken = normalized && totals[i] == null
    const segments = series.flatMap((row) => {
      const { j } = row
      const raw = row.values[i]
      if (weights[j] > 0 && raw == null) broken = true
      if (broken || raw == null || (normalized && raw < 0)) return []
      const value = normalized ? share(raw, i) : raw
      // Away from zero, each way from the part before it.
      const from = value < 0 ? down : up
      const to = from + value * weights[j]
      if (value < 0) down = to
      else up = to
      const y1 = yAt(Math.max(from, to))
      return [{ row, j, raw, value, y1, height: Math.max(0, yAt(Math.min(from, to)) - y1) }]
    })
    const top = yAt(up)
    const bottom = yAt(down)
    return svg`
      <g class="lintje-chart__bar-group ${min < 0 ? 'lintje-chart__bar-group--across' : ''} ${controller.hoverIndex === i ? 'is-hovered' : ''}"
         ${styleProps({ ...staggerStyle(i, labels.length), ...(min < 0 ? zeroStyle(yAt(0)) : {}) })}
         @mousemove=${(event: MouseEvent) => keys.point(event, i)}
         @mouseleave=${keys.leave}>
        <!-- The hit area under the whole column, so the tooltip also follows the empty
             space above the stack. It lies *under* the segments: on top it swallowed
             every click on a segment that drills. -->
        <rect x=${group.x} y=${area.top} width=${group.width} height=${baseline - area.top} fill="transparent" />
        <!-- The segments in one group, so the column lifts on hover as a whole. -->
        <g class="lintje-chart__bar">
          ${segments.map((segment) => {
            // A part switched off is no mark: not to the pointer, the keyboard or the reader.
            const mark = segment.row.hidden
              ? undefined
              : selection.of(
                  segment.row.links?.[i],
                  `${label} · ${segment.row.label}`,
                  `${label}, ${segment.row.label}: ${formatNumber(segment.raw)}`,
                )
            boxes.push({
              x: group.x,
              y: segment.y1,
              width: group.width,
              height: segment.height,
              mark,
            })
            return svg`
            <rect class="lintje-chart__mark lintje-chart__segment ${mark?.state ?? ''}"
                  x=${group.x} y=${segment.y1} width=${group.width} height=${segment.height}
                  fill=${colorFor(segment.row)}
                  data-mark-id=${mark?.markId ?? nothing} role=${mark?.role ?? nothing}
                  tabindex=${mark?.tabIndex ?? nothing} aria-pressed=${mark?.pressed ?? nothing}
                  aria-label=${mark?.label ?? nothing} aria-hidden=${mark ? nothing : 'true'}
                  @click=${mark?.click ?? nothing} @auxclick=${mark?.click ?? nothing} @keydown=${mark?.keydown ?? nothing} />
          `
          })}
        </g>
        ${
          broken
            ? svg`<rect class="lintje-chart__missing" x=${group.x} y=${area.top} width=${group.width}
                        height=${Math.max(0, top - area.top)} fill="url(#hatch-${id})" />
                  ${
                    // The part that is missing may go down as well.
                    min < 0
                      ? svg`<rect class="lintje-chart__missing" x=${group.x} y=${bottom} width=${group.width}
                                  height=${Math.max(0, baseline - bottom)} fill="url(#hatch-${id})" />`
                      : nothing
                  }`
            : nothing
        }
        <!-- Percentages inside the segments when they are >= 16 px tall and fit the width. Each
             keeps its node and fades, so a switch does not draw it in again. -->
        ${
          normalized
            ? segments.map(
                (segment) => svg`
                <g class="lintje-chart__series ${
                  !segment.row.hidden &&
                  insideLabel(segment.j) &&
                  segment.height >= 16 &&
                  dataLabelFits(formatPercent(segment.value), barWidth - 4)
                    ? ''
                    : 'is-off'
                }">
                  <text x=${group.center} y=${segment.y1 + segment.height / 2 + 4} text-anchor="middle"
                        class="lintje-chart__data-label ${insideLabel(segment.j) ?? ''}">${formatPercent(segment.value)}</text>
                </g>`,
              )
            : nothing
        }
        ${
          hasTotals && shown[i] != null
            ? svg`<g class="lintje-chart__series ${showTotals ? '' : 'is-off'}">
                <text x=${group.center} y=${shown[i]! < 0 ? bottom + 15 : top - 5} text-anchor="middle"
                      class="lintje-chart__data-label" font-weight="700">${formatDataLabel(shown[i]!, group.bandWidth)}</text>
              </g>`
            : nothing
        }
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
