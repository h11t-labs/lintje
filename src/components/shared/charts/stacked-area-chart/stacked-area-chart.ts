/**
 * Stacked areas: the parts of one variable in its tints, the first at the bottom and darkest. A
 * missing value breaks its part and every part above it; the parts below stay, and the rest of
 * the column is hatched (rule 15). A part switched off shrinks out and the parts above settle. A
 * value below zero stacks down from the zero line.
 */
import { html, svg, nothing, type TemplateResult } from 'lit'
import { ref } from 'lit/directives/ref.js'
import {
  axisColumn,
  figureDecimals,
  plotWidth,
  valueScale,
  xPosition,
  yPosition,
} from '../shared/scale'
import { formatNumber, textWidth } from '../../../../core/format'
import {
  NO_DATA_KEY,
  renderChartFrame,
  renderLegend,
  type LegendItem,
  type SvgSlot,
} from '../shared/axes'
import { renderTooltip } from '../shared/tooltip'
import { chartArea, type ChartOptions, type TooltipContent } from '../shared/controller'
import { layerMotion, layerWeights } from '../shared/layer-motion'
import { plotKeys, renderPlotStatus } from '../shared/plot-keys'
import { tintsFor } from '../shared/tints'
import { drawsAsOther, foldStack, isOtherPart } from '../shared/fold'
import type { ChartSpec } from '../shared/types'

type StackedAreaSpec = Extract<ChartSpec, { kind: 'stacked-area' }>

const NO_DATA = 'geen gegevens'

export function renderStackedAreaChart(
  spec: StackedAreaSpec,
  options: ChartOptions,
): TemplateResult {
  const { controller, description } = options
  const { labels, axisTitle, unit, small = false } = spec
  const id = controller.id
  const count = labels.length

  controller.measure({
    width: true,
    height: options.height ?? (small ? '--chart-h-small' : '--chart-h-main'),
    // In the modal the token is the body's inner height; the legend and axis title come off it.
    fit: Boolean(options.expanded) && !options.mobile,
  })

  // The colours belong to the parts, not to what is shown: switching one off moves no colour.
  // Past five parts the smallest fold into "Overig" on top, so no two share a tint; "Overig"
  // spreads over the ladder with the parts and takes its last rung.
  const parts = foldStack(spec.series, () => true)
  const others = parts.filter(drawsAsOther).length
  const tints = tintsFor(parts.length - others + (others ? 1 : 0), spec.color)
  let rung = 0
  const series = parts.map((row) => ({
    ...row,
    folded: isOtherPart(row) ? row.folded : [],
    color: drawsAsOther(row) ? tints[tints.length - 1] : tints[rung++],
    hidden: controller.hiddenSeries.includes(row.label),
  }))
  const visible = series.filter((row) => !row.hidden)

  const key = series.map((row) => row.label).join('\u0000')
  const weights = layerWeights(
    controller,
    key,
    series.map((row) => (row.hidden ? 0 : 1)),
  )
  const moving = weights.some((weight, j) => weight !== (series[j].hidden ? 0 : 1))
  const motion = layerMotion(controller)

  // The points drawn: every label, and between two the places where a part passes zero, so no part
  // changes direction along a segment.
  const samples = labels.flatMap((_, i) => {
    const crossings = series.flatMap(({ values }) => {
      const [from, to] = [values[i], values[i + 1]]
      return from != null && to != null && from * to < 0 ? [from / (from - to)] : []
    })
    const along = [...new Set(crossings)].sort((a, b) => a - b)
    return [0, ...along].map((t) => ({
      at: i + t,
      values: series.map(({ values }) => {
        const [from, to] = [values[i], values[i + 1]]
        if (t === 0) return from
        if (from == null || to == null) return null
        return from * to < 0 && from / (from - to) === t ? 0 : from + (to - from) * t
      }),
    }))
  })
  const sampleOf = labels.map((_, i) => samples.findIndex(({ at }) => at === i))

  // The stack per point, up and down from zero: a part is drawn from the end of the one before it,
  // up to the first part shown that is missing there; that part and every one after it break off.
  const drawn = series.map(() => samples.map(() => false))
  const layers = () => ({
    from: series.map(() => samples.map(() => 0)),
    to: series.map(() => samples.map(() => 0)),
  })
  const up = layers()
  const down = layers()
  const broken = samples.map(() => false)
  samples.forEach(({ values }, k) => {
    let above = 0
    let below = 0
    series.forEach((_, j) => {
      if (weights[j] === 0) return
      const value = values[j]
      if (broken[k] || value == null) {
        broken[k] = true
        return
      }
      drawn[j][k] = true
      up.from[j][k] = above
      down.from[j][k] = below
      above += Math.max(0, value) * weights[j]
      below += Math.min(0, value) * weights[j]
      up.to[j][k] = above
      down.to[j][k] = below
    })
  })
  const anyShown = weights.some((weight) => weight > 0)

  // The axis holds whatever the legend shows: it reaches the most any choice of parts can draw at
  // a point, its known values together, so the whole stays the frame.
  const reach = labels.flatMap((_, i) => {
    const known = series.map((row) => row.values[i]).filter((value) => value != null)
    const sum = (part: (value: number) => number) => known.reduce((all, v) => all + part(v), 0)
    return [sum((value) => Math.max(0, value)), sum((value) => Math.min(0, value))]
  })
  const { min, max, ticks } = valueScale(reach)
  // The first x label is centered on the plot's left edge; the column keeps room for half of it.
  const decimals = figureDecimals(spec.series.flatMap((row) => row.values))
  const axis = axisColumn(ticks, controller.width, {
    font: controller.font,
    minimum: Math.ceil(textWidth(labels[0] ?? '', controller.font) / 2),
  })
  const area = chartArea(options, { left: axis.width })
  const floor = area.height - area.bottom
  const x = (i: number) => xPosition(i, count, area)
  const xAt = (k: number) => x(samples[k].at)
  const y = (value: number) => yPosition(value, max, area, min)

  const runsOf = (on: (i: number) => boolean): number[][] => {
    const runs: number[][] = []
    samples.forEach((_, i) => {
      if (!on(i)) return
      const last = runs[runs.length - 1]
      if (last && last[last.length - 1] === i - 1) last.push(i)
      else runs.push([i])
    })
    return runs
  }

  // The tooltip and the keys read the end state: the parts shown, and a total only where all of
  // them are known (rule 15). `level` is where the stack ends above zero.
  const finalTops = labels.map((_, i) => {
    let level = 0
    let total = 0
    for (const row of visible) {
      const value = row.values[i]
      if (value == null) return { level, total, complete: false }
      level += Math.max(0, value)
      total += value
    }
    return { level, total, complete: visible.length > 0 }
  })

  const legend: LegendItem[] = series.map((row) => ({
    label: row.label,
    color: row.color,
    shape: 'square',
    hidden: row.hidden,
    fixed: series.length < 2,
  }))

  const step = Math.max(1, Math.ceil(count / 8))
  const xLabels = labels
    .map((label, i) => ({ label, x: x(i), i }))
    .filter((label) => label.i % step === 0)

  // Read top to bottom, as drawn, then the total of the drawn stack; with a part switched off it
  // says so, since the table's total counts every part.
  const totalLabel = visible.length < series.length ? 'Totaal getoond' : 'Totaal'
  function contentAt(i: number): TooltipContent {
    return {
      title: labels[i],
      rows: [
        ...[...visible].reverse().flatMap((row) => [
          {
            label: row.label,
            value: row.values[i] == null ? NO_DATA : formatNumber(row.values[i]!, decimals),
            color: row.color,
          },
          // The parts "Overig" holds, each named, indented under it.
          ...row.folded.map((part) => ({
            label: part.label,
            value: part.values[i] == null ? NO_DATA : formatNumber(part.values[i]!, decimals),
            part: true,
          })),
        ]),
        ...(visible.length > 0
          ? [
              {
                label: totalLabel,
                value: finalTops[i].complete ? formatNumber(finalTops[i].total, decimals) : NO_DATA,
                divider: true,
              },
            ]
          : []),
      ],
    }
  }
  const keys = plotKeys(controller, count, (i) => ({
    x: x(i),
    y: finalTops[i].level > 0 || min < 0 ? y(finalTops[i].level) : area.top,
    content: contentAt(i),
  }))

  // Past a segment the stack lacks a part: from the last part drawn at both ends to the edge, and
  // where the axis runs below zero that way too, since the part could go either way.
  const segmentEnds = (k: number) => {
    const ends = { up: [0, 0], down: [0, 0] }
    series.forEach((_, j) => {
      if (!drawn[j][k] || !drawn[j][k + 1]) return
      ends.up = [up.to[j][k], up.to[j][k + 1]]
      ends.down = [down.to[j][k], down.to[j][k + 1]]
    })
    return ends
  }
  const gaps = anyShown ? runsOf((k) => broken[k]) : []
  const hatches = gaps.map((gap) => {
    const first = Math.max(0, gap[0] - 1)
    const last = Math.min(samples.length - 1, gap[gap.length - 1] + 1)
    const segments = Array.from({ length: last - first }, (_, s) => first + s).map((k) => {
      const ends = segmentEnds(k)
      return { k, up: ends.up.map(y), down: ends.down.map(y) }
    })
    const from = xAt(first)
    const width = xAt(last) - from
    const ceiling = Math.min(floor, ...segments.flatMap((s) => s.up))
    const fits = textWidth(NO_DATA, controller.font) + 8 <= width && ceiling - area.top >= 20
    return { segments, from, width, ceiling, fits }
  })
  if (hatches.length > 0) legend.push(NO_DATA_KEY)

  const edge = (values: number[], run: number[]) => run.map((k) => `${xAt(k)},${y(values[k])}`)
  // Each way a layer of its own; without a value below zero only the one up.
  const ways = min < 0 ? [up, down] : [up]
  /** Whether a part stands on another at a point, or on one that starts or ends there. */
  const apart = (from: number[], k: number) => Boolean(from[k - 1] || from[k] || from[k + 1])
  /** Where a part ends at a point: away from zero. */
  const endOf = (j: number, k: number) => (samples[k].values[j]! < 0 ? down.to[j][k] : up.to[j][k])

  const marks: SvgSlot = [
    hatches.map(
      (hatch) => svg`
        ${hatch.segments.map(
          (s) => svg`<polygon fill="url(#hatch-${id})"
            points=${`${xAt(s.k)},${area.top} ${xAt(s.k + 1)},${area.top} ${xAt(s.k + 1)},${s.up[1]} ${xAt(s.k)},${s.up[0]}`} />
            ${
              min < 0
                ? svg`<polygon fill="url(#hatch-${id})"
                        points=${`${xAt(s.k)},${s.down[0]} ${xAt(s.k + 1)},${s.down[1]} ${xAt(s.k + 1)},${floor} ${xAt(s.k)},${floor}`} />`
                : nothing
            }`,
        )}
        ${
          hatch.fits
            ? svg`<text x=${hatch.from + hatch.width / 2} y=${(area.top + hatch.ceiling) / 2 + 4}
                      text-anchor="middle"
                      class="lintje-chart__as-of-note lintje-chart__data-label--halo">${NO_DATA}</text>`
            : nothing
        }
      `,
    ),

    // One group per part, also while it is off, so a switch keeps every node it can.
    svg`<g class="lintje-chart__reveal" ${ref(motion.attach)}>
      ${series.map((row, j) => {
        const runs = runsOf((i) => drawn[j][i])
        return svg`<g>
          ${runs.map((run) =>
            run.length === 1
              ? // A lone point between two gaps has no area: its top is a point.
                svg`<circle cx=${xAt(run[0])} cy=${y(endOf(j, run[0]))} r="2.5" fill=${row.color} />`
              : ways.map(
                  ({ from, to }) => svg`<polygon fill=${row.color}
                      points=${[...edge(to[j], run), ...edge(from[j], run).reverse()].join(' ')} />`,
                ),
          )}
        </g>`
      })}
      <!-- Between two parts a 1 px line in the surface: along each part's near edge, not on zero. -->
      ${ways.map(({ from }) =>
        series.map((_, j) =>
          runsOf((k) => drawn[j][k] && apart(from[j], k))
            .filter((run) => run.length > 1)
            .map(
              (run) =>
                svg`<polyline class="lintje-chart__segment" fill="none" points=${edge(from[j], run).join(' ')} />`,
            ),
        ),
      )}
    </g>`,

    // Areas on both sides cover the frame's zero line, so it is drawn over them.
    min < 0
      ? svg`<line x1=${area.left} x2=${area.width - area.right} y1=${y(0)} y2=${y(0)}
                  stroke="var(--color-chart-zero)" stroke-width="1.5" />`
      : nothing,

    // While the parts move the hover points wait for the end state.
    controller.hoverIndex != null && !moving
      ? series.map((row, j) =>
          drawn[j][sampleOf[controller.hoverIndex!]]
            ? svg`<circle class="lintje-chart__hover-point" r="4" fill=${row.color}
                          cx=${x(controller.hoverIndex!)} cy=${y(endOf(j, sampleOf[controller.hoverIndex!]))} />`
            : nothing,
        )
      : nothing,

    labels.map((_, i) => {
      const bandWidth = plotWidth(area) / Math.max(1, count - 1)
      return svg`
        <rect x=${x(i) - bandWidth / 2} y=${area.top} width=${bandWidth}
              height=${floor - area.top}
              fill="transparent"
              @mousemove=${(event: MouseEvent) => keys.point(event, i)}
              @mouseleave=${keys.leave} />
      `
    }),
  ]

  return html`
    <div class="lintje-chart-wrap"
         ${ref(controller.attach)} ?data-in-view=${controller.inView} data-tooltip-anchor
         @keydown=${(event: KeyboardEvent) => controller.dismiss(event)}>
      ${renderLegend({ items: legend, onToggle: (key) => controller.toggleSeries(key) })}
      ${renderChartFrame(
        {
          font: controller.font,
          id,
          ticks,
          max,
          min,
          area,
          formatTick: axis.format,
          axisTitle: axisTitle ?? unit,
          xLabels,
          description,
          keys,
        },
        marks,
      )}
      ${renderTooltip(controller)}
      ${renderPlotStatus(controller)}
    </div>
  `
}
