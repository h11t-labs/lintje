/** Scale helpers for the hand-made SVG charts. Pure geometry. */

import {
  formatCompactNumber,
  formatNumber,
  textWidth,
  truncateToWidth,
  type TextFont,
} from '../../../../core/format'

export interface PlotArea {
  width: number
  height: number
  left: number
  right: number
  top: number
  bottom: number
}

/** The margins a chart starts from; `left` is the fallback when there is no measured axis column. */
export const DEFAULT_PLOT_AREA: PlotArea = {
  width: 900,
  height: 264,
  left: 52,
  right: 8,
  top: 16,
  bottom: 28,
}

export const AXIS_GAP = 8
export const AXIS_COLUMN_MAX = 96
export const AXIS_COLUMN_SHARE = 0.25
// Never narrower than this, so a centered first x label still shows.
const AXIS_COLUMN_MIN = 16

const ROW_LABEL_GAP = 10
export const ROW_LABEL_SHARE = 0.3
export const ROW_LABEL_MAX = 320

export interface RowLabelColumn {
  /** Where the labels end (`text-anchor="end"`). */
  labelEnd: number
  barStart: number
  /** A label as drawn: whole when it fits the column, otherwise shortened with an ellipsis. */
  fit: (label: string) => string
}

/**
 * The label column of a chart with a label per row: as wide as the widest label, capped at
 * `ROW_LABEL_SHARE` of the chart and `ROW_LABEL_MAX`.
 */
export function rowLabelColumn(
  labels: string[],
  chartWidth: number,
  { font = '' }: { font?: TextFont | string } = {},
): RowLabelColumn {
  const cap = Math.min(ROW_LABEL_MAX, Math.round(chartWidth * ROW_LABEL_SHARE))
  const widest = Math.ceil(Math.max(0, ...labels.map((label) => textWidth(label, font))))
  const labelEnd = Math.min(cap, widest)
  return {
    labelEnd,
    barStart: labelEnd + ROW_LABEL_GAP,
    fit: (label) => truncateToWidth(label, labelEnd, font),
  }
}

export interface AxisColumn {
  width: number
  /** How the ticks are written: in full, or compact when full does not fit the caps. */
  format: (tick: number) => string
}

/**
 * The column an axis takes: its widest tick label (measured) plus the gap, capped by
 * `AXIS_COLUMN_MAX` and `AXIS_COLUMN_SHARE`; past the caps the ticks go compact ("1,2 mln").
 */
export function axisColumn(
  ticks: number[],
  chartWidth: number,
  { minimum = AXIS_COLUMN_MIN, font = '' }: { minimum?: number; font?: TextFont | string } = {},
): AxisColumn {
  const cap = Math.min(AXIS_COLUMN_MAX, Math.round(chartWidth * AXIS_COLUMN_SHARE))
  const needed = (format: (tick: number) => string) =>
    Math.ceil(Math.max(0, ...ticks.map((tick) => textWidth(format(tick), font))) + AXIS_GAP)
  const decimals = tickDecimals(ticks)
  let format = (tick: number) => formatNumber(tick, decimals)
  let width = needed(format)
  if (width > cap) {
    format = (tick) => formatCompactNumber(tick, decimals)
    width = needed(format)
  }
  return { width: Math.min(cap, Math.max(minimum, width)), format }
}

export function plotWidth(v: PlotArea): number {
  return v.width - v.left - v.right
}
function plotHeight(v: PlotArea): number {
  return v.height - v.top - v.bottom
}

/** The decimals a value is written with, so a norm of 7.5 does not read 8. */
export function fractionDigits(value: number): number {
  if (Number.isInteger(value)) return 0
  // A very small number reads "8e-8": the exponent adds its places.
  const [figure, exponent = '0'] = String(value).split('e')
  // `Intl.NumberFormat` refuses more than a hundred.
  return Math.min(100, Math.max(0, (figure!.split('.')[1]?.length ?? 0) - Number(exponent)))
}

/** The decimals the ticks of an axis share, so a step of 2.5 does not read 3, 5, 8. */
export function tickDecimals(ticks: readonly number[]): number {
  return Math.max(0, ...ticks.map(fractionDigits))
}

/**
 * The decimals a chart writes its figures with: those of its most precise value, so 2.6 does not
 * read 3. A value with more than three is a computed one (a third) without a precision of its own:
 * at most two, and more only where every value is so small that two would leave no figure.
 */
export function figureDecimals(values: readonly (number | null | undefined)[]): number {
  const known = values.filter((value): value is number => value != null && Number.isFinite(value))
  const largest = Math.max(0, ...known.map(Math.abs))
  if (largest === 0) return 0
  const cap = Math.min(6, Math.max(2, 1 - Math.floor(Math.log10(largest))))
  return Math.max(
    0,
    ...known.map((value) => {
      // Nine places drop the float dust of a sum, at any size.
      const given = fractionDigits(Number(value.toFixed(9)))
      return given <= 3 ? given : fractionDigits(Number(value.toFixed(cap)))
    }),
  )
}

export interface AxisScale {
  /** 0, or below it when a value is. */
  min: number
  max: number
  ticks: number[]
}

/** Without the float dust a multiple of a step leaves behind. */
const tidy = (value: number): number => Number(value.toPrecision(12))

/**
 * Round ticks from 0 to past `max`; with a `min` below 0 they run on to past that one too. With
 * `whole` (counts) no tick falls between two whole numbers.
 */
export function axisScale(max: number, steps = 4, min = 0, whole = false): AxisScale {
  const low = Math.min(0, min)
  const high = Math.max(0, max)
  if (high === low) return { min: 0, max: 1, ticks: [0, 1] }
  const raw = (high - low) / steps
  const magnitude = Math.pow(10, Math.floor(Math.log10(raw)))
  const normalized = raw / magnitude
  const round =
    (normalized <= 1
      ? 1
      : normalized <= 2
        ? 2
        : normalized <= 2.5
          ? 2.5
          : normalized <= 5
            ? 5
            : 10) * magnitude
  const step = whole ? Math.max(1, Math.floor(round)) : round
  // Whole steps from 0, so one tick is exactly 0: the zero line.
  const last = Math.ceil(high / step)
  const ticks: number[] = []
  for (let n = Math.floor(low / step); n <= last; n++) ticks.push(tidy(n * step))
  return { min: low < 0 ? ticks[0] : 0, max: ticks[ticks.length - 1], ticks }
}

/** The scale of the values as drawn: from 0 up, and below 0 only when a value is. */
export function valueScale(values: number[], steps = 4): AxisScale {
  const low = Math.min(0, ...values)
  const high = Math.max(0, ...values)
  // Only an axis without any figure ends at 1: shares of 0.02 to 0.08 would lie flat under it.
  return axisScale(high || (low < 0 ? 0 : 1), steps, low, values.every(Number.isInteger))
}

/** More intervals than this and the ticks of a pair crowd each other. */
const PAIR_INTERVALS = 6

/**
 * The scales of two axes over one plot. With a value below zero on either, both take as many
 * steps below and above it, so one zero line serves both and their ticks stand level.
 */
export function pairedScales(a: number[], b: number[]): [AxisScale, AxisScale] {
  if (Math.min(0, ...a, ...b) === 0) return [valueScale(a), valueScale(b)]
  let pair: [AxisScale, AxisScale] = [valueScale(a), valueScale(b)]
  for (const steps of [4, 3, 2]) {
    const scales = [valueScale(a, steps), valueScale(b, steps)]
    const below = Math.max(...scales.map((s) => s.ticks.indexOf(0)))
    const above = Math.max(...scales.map((s) => s.ticks.length - 1 - s.ticks.indexOf(0)))
    pair = scales.map(({ ticks }) => {
      const step = ticks[1] - ticks[0]
      const all = Array.from({ length: below + above + 1 }, (_, i) => tidy((i - below) * step))
      return { min: all[0], max: all[all.length - 1], ticks: all }
    }) as [AxisScale, AxisScale]
    if (below + above <= PAIR_INTERVALS) break
  }
  return pair
}

export function yPosition(value: number, max: number, v: PlotArea, min = 0): number {
  return v.top + plotHeight(v) * (1 - (value - min) / (max - min))
}

/** Room under the plot for the figures of bars that reach below zero, above the x labels. */
export const LABEL_ROOM_BELOW = 16

/** Where a bar from zero starts and how tall it is, up or down. */
export function barSpan(value: number, y: number, zero: number): { top: number; height: number } {
  return { top: value < 0 ? zero : y, height: Math.max(0, value < 0 ? y - zero : zero - y) }
}

export function xPosition(index: number, count: number, v: PlotArea): number {
  if (count <= 1) return v.left + plotWidth(v) / 2
  return v.left + (plotWidth(v) * index) / (count - 1)
}

export function band(index: number, count: number, v: PlotArea, margin = 0.22) {
  const b = plotWidth(v) / count
  const w = b * (1 - margin)
  return {
    x: v.left + b * index + (b - w) / 2,
    width: w,
    center: v.left + b * index + b / 2,
    bandWidth: b,
  }
}
