/**
 * A histogram: counts in classes that touch, on an x-axis that runs on, so the labels stand on
 * the class bounds. A median is a solid emphasis line, a threshold a dashed one. A second set is
 * drawn over the first, so the classes keep touching: grey as a comparison, in its colour as a
 * second variable. Each set fills and outlines its classes as the host chose.
 */
import { html, svg, nothing, type TemplateResult } from 'lit'
import { ref } from 'lit/directives/ref.js'
import { styleProps } from '../../../../core/style-props'
import { axisColumn, axisScale, yPosition, type PlotArea } from '../shared/scale'
import { formatNumber, formatPercent, textWidth, type TextFont } from '../../../../core/format'
import { staggerStyle } from '../shared/stagger'
import { DEFAULT_SERIES_COLOR, chartColor, lineCasing } from '../shared/colors'
import {
  NO_DATA_KEY,
  renderChartFrame,
  renderLegend,
  thinLabels,
  MEDIAN_KEY,
  THRESHOLD_KEY,
  type LegendItem,
  type SvgSlot,
} from '../shared/axes'
import { renderTooltip } from '../shared/tooltip'
import { chartArea, type ChartOptions, type TooltipContent } from '../shared/controller'
import { plotKeys, renderPlotStatus } from '../shared/plot-keys'
import type { ChartSpec, HistogramFill, HistogramLine } from '../shared/types'

type HistogramSpec = Extract<ChartSpec, { kind: 'histogram' }>

/** The room under the x labels for the x title. */
const X_TITLE_HEIGHT = 16
/** A bound every few classes reads as a scale; one under every class as a list. */
const MIN_LABEL_SPACING = 56
const LINE_LABEL_GAP = 8
/** A second line label that would touch the first drops one line. */
const LINE_LABEL_ROW = 18
/** The comparison's legend key: its label could equal the counts' label. */
const COMPARISON_KEY = 'histogram:comparison'
const COMPARISON_COLOR = 'var(--color-chart-secondary)'

const DASHES = '5 4'

export interface SetForm {
  fill: HistogramFill
  line: HistogramLine
}

/**
 * How a set draws: `line` or else `defaultLine`. A translucent fill always has a solid line, as
 * the area alone does not reach 3:1; a set without fill nor line takes `lineless`.
 */
export function setForm(
  fill: HistogramFill,
  line: HistogramLine | undefined,
  defaultLine: HistogramLine,
  lineless: Exclude<HistogramLine, 'none'>,
): SetForm {
  const chosen = line ?? defaultLine
  if (chosen !== 'none' || fill === 'solid') return { fill, line: chosen }
  return { fill, line: fill === 'translucent' ? 'solid' : lineless }
}

/** The legend's shape and the tooltip's marker of a set: its fill, or else its line. */
function keyOf(form: SetForm): {
  shape: 'square' | 'translucent' | 'line' | 'dashed'
  marker?: 'translucent' | 'line' | 'dashed'
} {
  if (form.fill === 'solid') return { shape: 'square' }
  const marker =
    form.fill === 'translucent' ? 'translucent' : form.line === 'dashed' ? 'dashed' : 'line'
  return { shape: marker, marker }
}

/** How the description names a set's form. */
function formWords(form: SetForm): string {
  if (form.fill === 'solid') return 'staven'
  if (form.fill === 'translucent') return 'doorzichtig vlak'
  return form.line === 'dashed' ? 'gestreepte traplijn' : 'doorgetrokken traplijn'
}

/** The sentence that names the second set and its form: "De gestreepte traplijn is …". */
function stepDescription(form: SetForm, set: { label: string; color?: string }): string {
  const what = `${set.color == null ? 'de vergelijking: ' : ''}${set.label}`
  if (form.fill === 'solid') return `De staven ervoor zijn ${what}.`
  if (form.fill === 'translucent') return `Het doorzichtige vlak is ${what}.`
  return `De ${formWords(form)} is ${what}.`
}

/** A bound as written: whole numbers whole, anything else with one decimal. */
function bound(value: number): string {
  return formatNumber(value, Number.isInteger(value) ? 0 : 1)
}

/** A class as the tooltip and the table name it: "8 tot 10 dagen", "30 dagen of meer". */
export function binLabel(bin: { from: number; to: number | null }, unit?: string): string {
  const unitText = unit ? ` ${unit}` : ''
  return bin.to == null
    ? `${bound(bin.from)}${unitText} of meer`
    : `${bound(bin.from)} tot ${bound(bin.to)}${unitText}`
}

export interface LineLabel {
  x: number
  text: string
  /** Bold, as the median's label is, and measured so. */
  bold?: boolean
}

/**
 * Where the labels of the median and the threshold stand: right of their line, or left of it
 * where they would leave the drawing, and the right one a line lower when the two would touch.
 */
export function placeLineLabels(
  labels: LineLabel[],
  area: PlotArea,
  font: TextFont | string = '',
): { x: number; y: number; anchor: 'start' | 'end' }[] {
  // The svg overflows, so a label may run into the right margin, as the last x label does.
  const end = area.width
  const boxes = labels.map((label) => {
    const width = textWidth(label.text, font, label.bold ? 700 : 400)
    const right = label.x + 6 + width <= end
    return {
      x: right ? label.x + 6 : label.x - 6,
      anchor: right ? ('start' as const) : ('end' as const),
      left: right ? label.x + 6 : label.x - 6 - width,
      right: right ? label.x + 6 + width : label.x - 6,
    }
  })
  const rightmost = boxes.length === 2 ? (labels[1].x >= labels[0].x ? 1 : 0) : -1
  const touch =
    boxes.length === 2 &&
    boxes[0].left < boxes[1].right + LINE_LABEL_GAP &&
    boxes[1].left < boxes[0].right + LINE_LABEL_GAP
  return boxes.map((box, i) => ({
    x: box.x,
    y: area.top + 12 + (touch && i === rightmost ? LINE_LABEL_ROW : 0),
    anchor: box.anchor,
  }))
}

export function renderHistogramChart(spec: HistogramSpec, options: ChartOptions): TemplateResult {
  const { controller, description } = options
  const { bins, axisTitle, xTitle, unit, median, threshold, small = false } = spec
  const label = spec.label ?? 'Aantal'
  const color = chartColor(spec.color) ?? DEFAULT_SERIES_COLOR
  const id = controller.id
  const withUnit = (value: string) => (unit ? `${value} ${unit}` : value)

  controller.measure({
    width: true,
    height: options.height ?? (small ? '--chart-h-small' : '--chart-h-main'),
    // In the modal the token is the body's inner height; the legend and axis title come off it.
    fit: Boolean(options.expanded) && !options.mobile,
  })

  const comparison = spec.comparison
  // Without a colour the second set is a comparison; with one, a second variable.
  const stepColor = chartColor(comparison?.color) ?? COMPARISON_COLOR
  const stepLine = comparison?.color == null ? 'dashed' : 'solid'
  const barForm = setForm(spec.fill ?? 'solid', spec.line, 'none', 'solid')
  const stepForm = setForm(comparison?.fill ?? 'none', comparison?.line, stepLine, stepLine)
  const barKey = keyOf(barForm)
  const stepKey = keyOf(stepForm)
  const compared = bins.map((_, i) => comparison?.counts[i] ?? null)
  const known = (values: (number | null)[]) =>
    values.filter((count): count is number => count != null)
  // With a class missing the total is unknown, and so is every share of it.
  const totalOf = (values: (number | null)[]) =>
    known(values).length === values.length
      ? values.reduce<number>((sum, count) => sum + count!, 0)
      : null
  const counts = bins.map((bin) => bin.count)
  const total = totalOf(counts)
  const comparisonTotal = comparison ? totalOf(compared) : null
  // Both sets share the axis, which stays when either is switched off.
  const { max, ticks } = axisScale(Math.max(...known(counts), ...known(compared), 1))
  const axis = axisColumn(ticks, controller.width, { font: controller.font })
  const defaults = chartArea(options)
  const area = chartArea(options, {
    left: axis.width,
    bottom: defaults.bottom + (xTitle ? X_TITLE_HEIGHT : 0),
  })
  const baseline = area.height - area.bottom
  const plotRight = area.width - area.right

  // An open last class is as wide as the one before it.
  const first = bins[0]?.from ?? 0
  const last = bins[bins.length - 1]
  const openWidth = bins.length > 1 ? bins[bins.length - 1].from - bins[bins.length - 2].from : 1
  const upper = last ? (last.to ?? last.from + openWidth) : 1
  const xOf = (value: number) =>
    area.left +
    ((value - first) / Math.max(upper - first, Number.EPSILON)) * (plotRight - area.left)
  const slots = bins.map((bin) => {
    const x = xOf(bin.from)
    const width = xOf(bin.to ?? upper) - x
    return { x, width, center: x + width / 2 }
  })

  const off = (key: string) => controller.hiddenSeries.includes(key)
  const countsOff = off(label)
  const comparisonOff = off(COMPARISON_KEY)
  // A set's rows: its count and its share of its own total, with the set's swatch on both.
  const setRows = (
    name: string,
    count: number | null,
    setTotal: number | null,
    swatch: { color: string; marker?: 'translucent' | 'dashed' | 'line' },
  ) => [
    { label: name, value: count == null ? 'geen gegevens' : formatNumber(count), ...swatch },
    ...(count != null && setTotal != null && setTotal > 0
      ? [{ label: 'Aandeel', value: formatPercent((count / setTotal) * 100, 1), ...swatch }]
      : []),
  ]
  const contentAt = (i: number): TooltipContent => ({
    title: binLabel(bins[i], unit),
    rows: [
      ...(countsOff ? [] : setRows(label, bins[i].count, total, { color, marker: barKey.marker })),
      ...(comparison && !comparisonOff
        ? setRows(comparison.label, compared[i], comparisonTotal, {
            color: stepColor,
            marker: stepKey.marker,
          })
        : []),
    ],
  })
  // The keyboard's point stands on the higher of the sets that are shown.
  const keys = plotKeys(controller, bins.length, (i) => {
    const tops = known([countsOff ? null : bins[i].count, comparisonOff ? null : compared[i]])
    return {
      x: slots[i].center,
      y: tops.length ? yPosition(Math.max(...tops), max, area) : area.top,
      content: contentAt(i),
    }
  })

  // The labels stand on the bounds, thinned to what fits; an open class is named under its
  // middle, and the bound it starts on stays unlabelled.
  const open = last?.to == null && bins.length > 0
  const bounds = [
    ...bins.slice(0, open ? -1 : undefined).map((bin) => bin.from),
    ...(open ? [] : last ? [last.to!] : []),
  ].map((value) => ({ label: bound(value), x: xOf(value) }))
  const openLabel = open
    ? { label: `${bound(last.from)}+`, x: slots[slots.length - 1].center }
    : null
  const pitch =
    bounds.length > 1 ? (bounds[bounds.length - 1].x - bounds[0].x) / (bounds.length - 1) : 1
  const stride = Math.max(1, Math.ceil(MIN_LABEL_SPACING / pitch))
  let shown = thinLabels(
    bounds.filter((_, i) => i % stride === 0),
    controller.font,
  )
  const touches = (a: { label: string; x: number }, b: { label: string; x: number }) =>
    Math.abs(b.x - a.x) <
    (textWidth(a.label, controller.font) + textWidth(b.label, controller.font)) / 2 + LINE_LABEL_GAP
  // The end of the scale is always named: the closing bound, or the open class.
  const closing = open ? openLabel : bounds[bounds.length - 1]
  if (closing && !shown.includes(closing)) {
    if (shown.length && touches(shown[shown.length - 1], closing)) shown = shown.slice(0, -1)
    if (!open) shown = [...shown, closing]
  }

  // A line stands only on the closed part of the scale: the open class has none to stand on.
  const closedEnd = open ? last.from : upper
  const onScale = (value: number | undefined): value is number =>
    value != null && value >= first && value <= closedEnd
  const lines = [
    ...(onScale(median)
      ? [
          {
            key: MEDIAN_KEY,
            x: xOf(median),
            text: spec.medianLabel ?? withUnit(`mediaan ${bound(median)}`),
            bold: true,
            dashed: false,
          },
        ]
      : []),
    ...(onScale(threshold)
      ? [
          {
            key: THRESHOLD_KEY,
            x: xOf(threshold),
            text: spec.thresholdLabel ?? withUnit(`norm ${bound(threshold)}`),
            bold: false,
            dashed: true,
          },
        ]
      : []),
  ]
  const lineLabels = placeLineLabels(lines, area, controller.font)

  const capitalised = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)
  // The counts are a switch only while something else would stay.
  const legend: LegendItem[] = [
    {
      label,
      color,
      shape: barKey.shape,
      fixed: lines.length === 0 && !comparison,
      hidden: countsOff,
    },
    ...(comparison
      ? [
          {
            label: comparison.label,
            color: stepColor,
            shape: stepKey.shape,
            key: COMPARISON_KEY,
            hidden: comparisonOff,
          },
        ]
      : []),
    ...(onScale(median)
      ? [
          {
            label: capitalised(spec.medianLabel ?? 'Mediaan'),
            color: 'var(--color-chart-emphasis)',
            shape: 'line' as const,
            key: MEDIAN_KEY,
            hidden: off(MEDIAN_KEY),
          },
        ]
      : []),
    ...(onScale(threshold)
      ? [
          {
            label: capitalised(spec.thresholdLabel ?? withUnit(`Norm ${bound(threshold)}`)),
            color: 'var(--color-chart-emphasis)',
            shape: 'dashed' as const,
            key: THRESHOLD_KEY,
            hidden: off(THRESHOLD_KEY),
          },
        ]
      : []),
    ...(bins.some((bin) => bin.count == null) ? [NO_DATA_KEY] : []),
  ]

  // A class of a set: its fill, translucent or solid; solid classes are parted by the line in
  // the surface. A lift is the same copy over its neighbours.
  const classRect = (
    i: number,
    count: number,
    fill: HistogramFill,
    fillColor: string,
    lift = '',
  ): SvgSlot => {
    const y = yPosition(count, max, area)
    const kind = fill === 'solid' ? 'lintje-chart__segment' : 'lintje-chart__bar--translucent'
    return svg`<rect class="lintje-chart__bar ${kind} ${lift}"
                     x=${slots[i].x} y=${y} width=${slots[i].width}
                     height=${Math.max(0, baseline - y)} fill=${fillColor} />`
  }
  const bar = (i: number): SvgSlot => {
    const slot = slots[i]
    const count = bins[i].count
    // A missing count is no bar of height 0: its class is hatched over the plot's height (rule 15).
    if (count == null) {
      return svg`<rect class="lintje-chart__missing" x=${slot.x} y=${area.top} width=${slot.width}
                       height=${Math.max(0, baseline - area.top)} fill="url(#hatch-${id})" />`
    }
    if (barForm.fill === 'none') return nothing
    return svg`
      <g class="lintje-chart__bar-group" ${styleProps(staggerStyle(i, bins.length))}>
        ${classRect(i, count, barForm.fill, color)}
      </g>
    `
  }
  const stepFill = (i: number): SvgSlot => {
    const count = compared[i]
    if (count == null || stepForm.fill === 'none') return nothing
    return svg`<g class="lintje-chart__bar-group" ${styleProps(staggerStyle(i, bins.length))}>
      ${classRect(i, count, stepForm.fill, stepColor)}
    </g>`
  }

  // A set's step: the top of each class it has, with a riser to the next one. A missing class
  // breaks it (rule 15); the bars' step drops to the axis at the ends of each run, so it
  // closes around them.
  const stepRuns = (values: (number | null)[], closed: boolean): string[] => {
    const runs: { x: number; y: number }[][] = []
    let run: { x: number; y: number }[] = []
    values.forEach((count, i) => {
      if (count == null) {
        if (run.length) runs.push(run)
        run = []
        return
      }
      const y = yPosition(count, max, area)
      run.push({ x: slots[i].x, y }, { x: slots[i].x + slots[i].width, y })
    })
    if (run.length) runs.push(run)
    return runs.map((points) =>
      (closed
        ? [
            { x: points[0].x, y: baseline },
            ...points,
            { x: points[points.length - 1].x, y: baseline },
          ]
        : points
      )
        .map((point) => `${point.x},${point.y}`)
        .join(' '),
    )
  }
  // A step reads on a fill too: on a light colour's dark edge, or else on the surface. A dashed
  // casing is dashed too: in dark an edge is the colour itself and would close the gaps.
  const step = (runs: string[], lineColor: string, line: HistogramLine): SvgSlot => {
    if (line === 'none') return nothing
    const dashes = line === 'dashed' ? DASHES : nothing
    return svg`<g class="lintje-chart__reveal">
      ${runs.map(
        (points) => svg`
          <polyline class="lintje-chart__line lintje-chart__line--casing" points=${points}
                    stroke=${lineCasing(lineColor) ?? 'var(--color-bg-surface)'} stroke-dasharray=${dashes} />
          <polyline class="lintje-chart__line" points=${points} stroke=${lineColor}
                    stroke-dasharray=${dashes} />`,
      )}
    </g>`
  }

  // The classes touch, so a neighbour drawn later would cover a lifted class. The lift is a
  // copy on top of them all in the bars' form, without fill their outline as wide as the line.
  // The classes keep their order and their nodes, since moving a node replays its draw-in.
  const hovered = controller.hoverIndex
  const lifted = hovered != null ? bins[hovered]?.count : null
  const lift = (): SvgSlot => {
    if (hovered == null || lifted == null || countsOff) return nothing
    if (barForm.fill !== 'none') {
      return classRect(hovered, lifted, barForm.fill, color, 'lintje-chart__bar--lifted')
    }
    const y = yPosition(lifted, max, area)
    return svg`<rect class="lintje-chart__bar lintje-chart__bar--lifted lintje-chart__line"
                     x=${slots[hovered].x} y=${y} width=${slots[hovered].width}
                     height=${Math.max(0, baseline - y)} stroke=${color}
                     stroke-dasharray=${barForm.line === 'dashed' ? DASHES : nothing} />`
  }

  // The fills first, the second set's over the bars, then the lines, so no fill hides a step.
  const marks: SvgSlot = [
    svg`<g class="lintje-chart__series ${countsOff ? 'is-off' : ''}">${bins.map((_, i) => bar(i))}</g>`,
    comparison && stepForm.fill !== 'none'
      ? svg`<g class="lintje-chart__series ${comparisonOff ? 'is-off' : ''}">${bins.map((_, i) => stepFill(i))}</g>`
      : nothing,
    barForm.line !== 'none'
      ? svg`<g class="lintje-chart__series ${countsOff ? 'is-off' : ''}">
          ${step(stepRuns(counts, true), color, barForm.line)}
        </g>`
      : nothing,
    lift(),
    comparison
      ? svg`<g class="lintje-chart__series ${comparisonOff ? 'is-off' : ''}">
          ${step(stepRuns(compared, false), stepColor, stepForm.line)}
        </g>`
      : nothing,
    shown.map(
      (tick) => svg`
        <line x1=${tick.x} x2=${tick.x} y1=${baseline} y2=${baseline + 4}
              stroke="var(--color-chart-zero)" stroke-width="1" />
        <text x=${tick.x} y=${baseline + 20} text-anchor="middle" class="lintje-chart__axis-label">${tick.label}</text>
      `,
    ),
    openLabel
      ? svg`<text x=${openLabel.x} y=${baseline + 20} text-anchor="middle" class="lintje-chart__axis-label">${openLabel.label}</text>`
      : nothing,
    lines.map((line, i) => {
      const place = lineLabels[i]
      // A line and its label come in together, after the bars, as a data label does.
      return svg`
        <g class="lintje-chart__series ${off(line.key) ? 'is-off' : ''}">
          <g class="lintje-chart__reference">
            ${
              line.dashed
                ? svg`<line class="lintje-chart__threshold" x1=${line.x} x2=${line.x} y1=${area.top} y2=${baseline} />`
                : svg`<line x1=${line.x} x2=${line.x} y1=${area.top} y2=${baseline}
                            stroke="var(--color-chart-emphasis)" stroke-width="1.5" />`
            }
            <text x=${place.x} y=${place.y} text-anchor=${place.anchor}
                  class=${
                    line.bold
                      ? 'lintje-chart__data-label lintje-chart__data-label--halo'
                      : 'lintje-chart__axis-label lintje-chart__axis-label--halo'
                  }>${line.text}</text>
          </g>
        </g>
      `
    }),
    // The hit areas lie on top, so hover comes from hoverIndex rather than :hover.
    slots.map(
      (slot, i) => svg`
        <rect x=${slot.x} y=${area.top} width=${slot.width} height=${Math.max(0, baseline - area.top)}
              fill="transparent"
              @mousemove=${(event: MouseEvent) => keys.point(event, i)}
              @mouseleave=${keys.leave} />
      `,
    ),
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
          area,
          axisTitle,
          xTitle,
          description: [
            description,
            barForm.fill !== 'solid' ? `${label} staat als ${formWords(barForm)}.` : '',
            comparison ? stepDescription(stepForm, comparison) : '',
          ]
            .filter(Boolean)
            .join(' '),
          formatTick: axis.format,
          keys,
        },
        marks,
      )}
      ${renderTooltip(controller)}
      ${renderPlotStatus(controller)}
    </div>
  `
}
