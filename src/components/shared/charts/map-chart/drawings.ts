/**
 * A map as a stack of drawings: its `plots`, or its own variant and values as a stack of one. The
 * svg map, the basemap and the tile's CSV read the same list, so a figure always speaks the unit
 * and the series names of its own layer.
 */
import type {
  MapPointSize,
  MapSeriesKey,
  MapSeriesStyle,
  MapSpec,
  MapValue,
  MapVariant,
} from '../shared/types'
import { figureDecimals } from '../shared/scale'

export type DrawingVariant = Exclude<MapVariant, 'plots'>

export interface MapDrawing {
  variant: DrawingVariant
  values: MapValue[]
  /** The layer's place in the stack, from the bottom. */
  index: number
  /** What the legend's switches know the layer by, so they follow it when another layer goes. */
  key: string
  /** The layer's name in the legend and the CSV: its `label`, or the word for its variant. */
  name: string
  unit: string
  /** The largest figure, never below 0: what the classes, widths and sizes scale to. */
  max: number
  /** Where the classes start: 0, or the smallest figure when one lies below it. */
  low: number
  /** The smallest figure a mark carries, for the legend's range; `max` without any. */
  min: number
  /** The decimals the layer's figures share. */
  decimals: number
  destination?: { lon: number; lat: number; label: string }
  seriesLabels?: Partial<Record<MapSeriesKey, string>>
  seriesStyles?: Partial<Record<MapSeriesKey, MapSeriesStyle>>
  /** How this layer's points are sized; `pointRadius` reads it. */
  size?: MapPointSize
  /** What an assumed stretch of a route means. */
  estimateLabel: string
  /** A route draws an arrowhead halfway each stretch. */
  arrows: boolean
}

/** The word for an assumed stretch of a route, when the host gives none. */
export const ESTIMATE_LABEL = 'Verloop aangenomen'

const NAMES: Record<DrawingVariant, string> = {
  polygons: 'Vlakken',
  points: 'Punten',
  route: 'Route',
  flows: 'Stromen',
  choropleth: 'Gebieden',
  'scope-picker': 'Punten',
}

/** A route's stops carry no figure: what the legend, the tooltip and the CSV read as none. */
export const figureless = (drawing: Pick<MapDrawing, 'variant'>): boolean =>
  drawing.variant === 'route'

function rangeOf(values: MapValue[]): Pick<MapDrawing, 'max' | 'low' | 'min' | 'decimals'> {
  const figures = values.flatMap((value) => (value.value == null ? [] : [value.value]))
  const low = Math.min(0, ...figures)
  const max = Math.max(0, ...figures) || (low < 0 ? 0 : 1)
  return {
    max,
    low,
    min: figures.length ? Math.min(...figures) : max,
    decimals: figureDecimals(figures),
  }
}

/** The drawings in the order they draw, bottom first; `unit` is the map's own. */
export function mapDrawings(data: MapSpec, unit: string): MapDrawing[] {
  if (data.variant !== 'plots') {
    const values = data.values ?? []
    return [
      {
        variant: data.variant,
        values,
        index: 0,
        key: NAMES[data.variant],
        name: NAMES[data.variant],
        unit,
        ...rangeOf(values),
        destination: data.destination,
        seriesLabels: data.seriesLabels,
        seriesStyles: data.seriesStyles,
        size: data.size,
        estimateLabel: data.estimateLabel ?? ESTIMATE_LABEL,
        arrows: data.arrows ?? true,
      },
    ]
  }
  const seen = new Map<string, number>()
  return (data.plots ?? []).map((plot, index) => {
    const values = plot.values ?? []
    const name = plot.label ?? NAMES[plot.variant]
    const nth = (seen.get(name) ?? 0) + 1
    seen.set(name, nth)
    return {
      variant: plot.variant,
      values,
      index,
      key: nth > 1 ? `${name}\u0000${nth}` : name,
      name,
      unit: plot.unit ?? unit,
      ...rangeOf(values),
      destination: plot.destination ?? data.destination,
      seriesLabels: plot.seriesLabels
        ? { ...data.seriesLabels, ...plot.seriesLabels }
        : data.seriesLabels,
      seriesStyles: plot.seriesStyles
        ? { ...data.seriesStyles, ...plot.seriesStyles }
        : data.seriesStyles,
      size: plot.size ?? data.size,
      estimateLabel: plot.estimateLabel ?? data.estimateLabel ?? ESTIMATE_LABEL,
      arrows: plot.arrows ?? data.arrows ?? true,
    }
  })
}

/** The stops of a route that have a place, in the host's order: what the line joins. */
export function routeStops(drawing: MapDrawing): MapValue[] {
  return drawing.values.filter((value) => value.lon != null && value.lat != null)
}

/** A stop's place on its route, and the stop before it, for its label and its tooltip. */
export function routeStep(
  drawing: MapDrawing,
  value: MapValue,
): { step: number; count: number; previous?: MapValue } {
  const stops = routeStops(drawing)
  const n = stops.findIndex((stop) => stop.id === value.id)
  return { step: n + 1, count: stops.length, previous: n > 0 ? stops[n - 1] : undefined }
}

/** A stop reached along an assumed stretch: one with a stop before it, on the map. */
export function assumed(drawing: MapDrawing, value: MapValue): boolean {
  return (
    figureless(drawing) && Boolean(value.estimated) && Boolean(routeStep(drawing, value).previous)
  )
}

/** A figure and its unit, without a dangling space when the unit is empty. */
export function withUnit(figure: string, unit: string): string {
  return unit ? `${figure} ${unit}` : figure
}
