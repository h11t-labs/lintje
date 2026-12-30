/**
 * The forecast of a line or bar chart: where it starts and how its margin reads. The chart
 * element's table reads the same start, so drawing and table agree on what is a forecast.
 */
import { formatNumber, textWidth, type TextFont } from '../../../../core/format'
import type { TooltipRow } from './controller'
import { valueScale, type AxisScale, type PlotArea } from './scale'
import type { ChartForecast } from './types'

export const FORECAST_LABEL = 'Raming'
export const INTERVAL_LABEL = 'Marge'

/** A row above the plot for "Gemeten" and the forecast's word, over the boundary. */
export const FORECAST_ROOM = 16
/** Between the boundary and each of its words. */
export const BOUNDARY_GAP = 6

/**
 * Whether the forecast's word fits right of the boundary at `x`, within the plot. When it does
 * not, it takes a row of its own above "Gemeten", so it never stands over the line or that word.
 */
export function forecastWordFits(
  x: number,
  area: Pick<PlotArea, 'width' | 'right'>,
  label: string,
  font?: TextFont | string,
): boolean {
  return x + BOUNDARY_GAP + textWidth(label, font, 700) <= area.width - area.right
}

/** The room above the plot for the boundary's words: one row, or two for a word of its own. */
export function forecastRoom(fits: boolean): number {
  return fits ? FORECAST_ROOM : 2 * FORECAST_ROOM
}

/** What the drawing's description adds, as it names its events: where measuring stops. */
export function forecastDescription(labels: string[], from: number, label: string): string {
  return `Gemeten tot en met ${labels[from - 1]}, daarna ${label.toLowerCase()}.`
}

/** The first forecast index, or `null` when `forecastFrom` names no point after the first. */
export function forecastStart(from: number | undefined, count: number): number | null {
  return from != null && Number.isInteger(from) && from > 0 && from < count ? from : null
}

/** The bounds at a point; a missing one is `null`. */
export function boundsAt(
  forecast: ChartForecast | undefined,
  index: number,
): { low: number | null; high: number | null } {
  return { low: forecast?.low?.[index] ?? null, high: forecast?.high?.[index] ?? null }
}

/** Whether the margin shows anywhere: a forecast point with both bounds. */
export function hasInterval(
  forecast: ChartForecast | undefined,
  from: number,
  count: number,
): boolean {
  for (let i = from; i < count; i++) {
    const { low, high } = boundsAt(forecast, i)
    if (low != null && high != null) return true
  }
  return false
}

/**
 * The tooltip's line under a forecast value: low – high, the one bound there is, or no margin.
 */
export function intervalRow(forecast: ChartForecast, index: number, decimals = 0): TooltipRow {
  const { low, high } = boundsAt(forecast, index)
  if (low != null && high != null) {
    return {
      label: 'laag – hoog',
      value: `${formatNumber(low, decimals)} – ${formatNumber(high, decimals)}`,
      note: true,
    }
  }
  if (low != null) return { label: 'ondergrens', value: formatNumber(low, decimals), note: true }
  if (high != null) return { label: 'bovengrens', value: formatNumber(high, decimals), note: true }
  return { label: 'laag – hoog', value: 'geen marge', note: true }
}

/**
 * The scale of values with their margin. A margin alone never opens the axis below zero: it stops
 * on the zero line, as most counts cannot be less.
 */
export function forecastScale(values: number[], interval: number[]): AxisScale {
  const below = values.some((value) => value < 0)
  return valueScale([
    ...values,
    ...(below ? interval : interval.map((value) => Math.max(0, value))),
  ])
}

/** Every bound of the margin, for the scale. */
export function intervalValues(forecast: ChartForecast | undefined): number[] {
  return [...(forecast?.low ?? []), ...(forecast?.high ?? [])].filter(
    (value): value is number => value != null,
  )
}
