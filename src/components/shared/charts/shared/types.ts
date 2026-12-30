/** The chart data contract, field for field as `src/types.ts` carries it. */
import type { DataColor } from '../../../../tokens/colors'
import type { SeriesShape } from './series-shapes'

/**
 * A chart color: a variable's name (the one list in `tokens/colors.ts`) maps to its token,
 * `other`, `remainder` and `emphasis` to their roles, and anything else passes through as CSS.
 */
export type ChartColor = DataColor | 'other' | 'remainder' | 'emphasis' | (string & {})

/**
 * What makes a mark clickable: the host's identity for it and the URL the host minted. A bare
 * number takes them from the chart's `links` array. Without a `href` the mark is not clickable.
 */
export interface ChartLink {
  id: string
  href?: string
}

export interface LineSeriesData {
  label: string
  /** null = no data, never 0 (rule 15). With a value below 0 the axis runs on below zero. */
  values: (number | null)[]
  color?: ChartColor
  comparison?: boolean
  area?: boolean
  /**
   * The margin around the forecast, one bound per label, `null` before `forecastFrom`. The
   * forecast values themselves are in `values`. A comparison has no forecast: this is ignored.
   */
  forecast?: ChartForecast
}

/**
 * The margin of a forecast: a lower and an upper bound per label, `null` where there is none.
 * A point with one bound only has no margin; the tooltip names that bound.
 */
export interface ChartForecast {
  low?: (number | null)[]
  high?: (number | null)[]
}

/**
 * Something that happened at a category. The chart numbers its events 1, 2, … from left to
 * right, in the host's order within one category; one whose `index` is not in `labels` is left
 * out and takes no number.
 */
export interface ChartEvent {
  /** Index into `labels`: the category it happened at. */
  index: number
  /** What happened, in a few words; listed under the chart and shown in the tooltip. */
  label: string
}

export interface BarSeriesData {
  label: string
  /**
   * null = no data, never 0 (rule 15): its slot is hatched, a stack breaks there. A value below 0
   * hangs from the zero line; in a stack such values stack down, and `normalized` leaves them out.
   */
  values: (number | null)[]
  color?: ChartColor
  /** One entry per value: the drilldown of that bar or segment, or null. */
  links?: (ChartLink | null)[]
}

export interface GroupedBarSeriesData extends BarSeriesData {
  /** The comparison, such as last week: always grey, whatever its `color`. */
  comparison?: boolean
}

/** One point of a scatter plot: a named record, clickable with a `href` like a table row. */
export interface ScatterPoint {
  label: string
  /** null = no data, never 0 (rule 15): the point is not drawn and stays in the table. */
  x: number | null
  y: number | null
  /** The identity a click carries; without it the series' label and its own: `Loket · Utrecht`. */
  id?: string
  href?: string
}

/**
 * A series of a scatter plot: a colour and the shape that colour has on a map (rule 13).
 * Without a colour the series take the data colours in their order.
 */
export interface ScatterSeriesData {
  label: string
  color?: ChartColor
  points: ScatterPoint[]
}

export type ChartSpec =
  | {
      kind: 'line'
      labels: string[]
      series: LineSeriesData[]
      axisTitle?: string
      unit?: string
      /** Index of the last complete point; after it the data is incomplete. */
      asOfIndex?: number
      asOfLabel?: string
      pendingHours?: number
      fixedMax?: number
      small?: boolean
      /** Events: a numbered square above their category, listed with their text under the chart. */
      events?: ChartEvent[]
      /**
       * The index in `labels` of the first forecast point: before it everything is measured.
       * Dotted from the last measured point on, with its margin. With it `asOfIndex`, `asOfLabel`
       * and `pendingHours` do not apply. At 0 or less, or past the labels, there is no forecast.
       * The drawing's description ends with where measuring stops: "Gemeten tot en met 2025,
       * daarna raming."
       */
      forecastFrom?: number
      /** The word in the legend and above the forecast. Default "Raming". */
      forecastLabel?: string
      /** The margin's name in the legend, as given ("Marge 80 %"). Default "Marge". */
      intervalLabel?: string
    }
  | {
      kind: 'bar'
      labels: string[]
      /** null = no data, never 0 (rule 15). A value below 0 hangs from the zero line. */
      values: (number | null)[]
      color?: ChartColor
      axisTitle?: string
      /** Trend line over the bars. */
      trend?: (number | null)[]
      dataLabels?: boolean
      small?: boolean
      /** One entry per value: the drilldown of that bar, or null. */
      links?: (ChartLink | null)[]
      /**
       * The index in `labels` of the first forecast bar: it and those after it are open. At 0 or
       * less, or past the labels, there is no forecast. The drawing's description ends with where
       * measuring stops, as on a line.
       */
      forecastFrom?: number
      /** The margin of the forecast bars, `null` before `forecastFrom`. */
      forecast?: ChartForecast
      /** The word in the legend and above the forecast. Default "Raming". */
      forecastLabel?: string
      /** The margin's name in the legend, as given ("Marge 80 %"). Default "Marge". */
      intervalLabel?: string
    }
  | {
      kind: 'horizontal-bar'
      /**
       * A `value` of null = no data, never 0 (rule 15): its row is hatched. One below 0 goes left
       * from the zero line.
       */
      rows: { label: string; value: number | null; id?: string; href?: string }[]
      threshold?: number
      thresholdLabel?: string
      unit?: string
      color?: ChartColor
      aboveThresholdColor?: ChartColor
    }
  | {
      kind: 'target-progress'
      /** A `value` of null = no data, never 0 (rule 15): its row is hatched. */
      rows: { label: string; value: number | null }[]
      target?: number
      /**
       * The name of the goal, before its percentage beside the line and in the legend, and in the
       * tooltip and the CSV; default "doel". A word, as `targetLabel` of a KPI's gauge.
       */
      targetLabel?: string
      /** The variable's colour; every bar takes it, whatever the goal. Default sky blue. */
      color?: ChartColor
    }
  | {
      kind: 'grouped-bar'
      labels: string[]
      series: GroupedBarSeriesData[]
      axisTitle?: string
      small?: boolean
    }
  | {
      kind: 'stacked-bar'
      labels: string[]
      series: BarSeriesData[]
      axisTitle?: string
      normalized?: boolean
      /** The total at the end of each stack; none when a stack goes both up and down. */
      totalOnTop?: boolean
      small?: boolean
    }
  | {
      kind: 'stacked-area'
      labels: string[]
      /**
       * The parts of one variable, the first at the bottom. A `null` in any part breaks the whole
       * stack at that point: no area bridges it and the period is hatched (rule 15).
       */
      series: { label: string; values: (number | null)[] }[]
      /** The variable the stack divides: its parts take this colour's tints. Default sky blue. */
      color?: ChartColor
      axisTitle?: string
      unit?: string
      small?: boolean
    }
  | {
      kind: 'pie'
      /**
       * A `value` of null = no data, never 0 (rule 15): it is no slice and is listed as
       * "geen gegevens". A negative value is no part of a whole and is left out.
       */
      segments: {
        label: string
        value: number | null
        color?: ChartColor
        remainder?: boolean
        id?: string
        href?: string
      }[]
      /** The variable the pie divides: its parts take this colour's tints. Default sky blue. */
      color?: ChartColor
      donut?: boolean
      centerValue?: string
      centerLabel?: string
      /** The legend as a table with counts and shares; `false` puts the shared legend above the pie. */
      legendTable?: boolean
      /** Header of the legend table's first column: what the segments are. */
      labelHeader?: string
      /** The pie's size in px; default 200, or 180 with `small`. */
      size?: number
      /**
       * The small form, as every kind names it: a smaller default size (180 px, the height of
       * `--chart-h-small`). `size` goes before it.
       */
      small?: boolean
    }
  | {
      kind: 'dual-axis'
      labels: string[]
      left: { label: string; values: (number | null)[]; color?: ChartColor; unit?: string }
      right: { label: string; values: (number | null)[]; color?: ChartColor; unit?: string }
      threshold?: number
      thresholdLabel?: string
      pendingHours?: number
      small?: boolean
    }
  | {
      kind: 'scatter'
      series: ScatterSeriesData[]
      /** The vertical axis: its title above the chart, in the tooltip and as a table column. */
      axisTitle: string
      unit?: string
      /** The horizontal axis: its title under its labels, right-aligned. */
      xTitle: string
      xUnit?: string
      /** A horizontal norm on the vertical axis, dashed in the emphasis colour. */
      threshold?: number
      thresholdLabel?: string
      /** The labels of the points that show their name; all of them, or none when one does not fit. */
      namedPoints?: string[]
      /** @deprecated The old name of `namedPoints`; it sets that until 1.0.0. */
      dataLabels?: string[]
      small?: boolean
    }
  | {
      kind: 'heatmap'
      columnLabels: string[]
      rowLabels: string[]
      /** null = no measurement, never 0 (rule 15); the cell stays empty. */
      values: (number | null)[][]
      unit?: string
      /** Without a pointer tooltip; always so below 768 px. */
      compact?: boolean
      /** The small form, as every kind names it: the same as `compact`. */
      small?: boolean
      /** The four ascending bounds between the classes; without them they move with the data. */
      bounds?: number[]
      /** One entry per cell, row for row: that cell's drilldown, or null. */
      links?: (ChartLink | null)[][]
      /**
       * The compact representation below 768 px (rule 9): its own labels, values and `links`.
       * Without it a grid wider than tall is drawn on its side there.
       */
      mobile?: {
        columnLabels: string[]
        rowLabels: string[]
        values: (number | null)[][]
        links?: (ChartLink | null)[][]
      }
    }
  | {
      kind: 'histogram'
      /**
       * The classes in ascending order, each starting where the one before ends. `to: null` is
       * an open last class ("30+"); `count: null` is no data, never 0 (rule 15).
       */
      bins: { from: number; to: number | null; count: number | null }[]
      /** What the classes count, in the legend and the tooltip. Default "Aantal". */
      label?: string
      color?: ChartColor
      /** How the classes fill. Default `solid`. */
      fill?: HistogramFill
      /**
       * A step along the top of the classes that drops to the axis at both ends. Default `none`;
       * with `fill: 'none'` too it is `solid`, as there is nothing else to draw.
       */
      line?: HistogramLine
      /**
       * A second distribution over the same classes, drawn over the first. Without `color` a
       * comparison, such as last year, grey; with a `color` a second variable, such as another
       * region, in that colour, which differs from the bars'. One count per bin; `null` is no
       * data, never 0 (rule 15).
       */
      comparison?: HistogramComparison
      /** Above the y-axis, e.g. "aanvragen per twee dagen". */
      axisTitle?: string
      /** Under the x labels, right-aligned, e.g. "doorlooptijd in dagen". */
      xTitle?: string
      /** The unit of the x-axis, e.g. "dagen": in the tooltip and beside the lines. */
      unit?: string
      /** A solid emphasis line at this x value. */
      median?: number
      /** The text beside the median line; default "mediaan" with its value and unit. */
      medianLabel?: string
      /** A dashed emphasis line at this x value. */
      threshold?: number
      /** The text beside the threshold line; default "norm" with its value and unit. */
      thresholdLabel?: string
      small?: boolean
    }
  | {
      kind: 'radar'
      /** The axes' names, five to eight, clockwise from the top. All share one scale. */
      axes: string[]
      /** The layers: at most three variables and one comparison. */
      series: RadarSeriesData[]
      /** The outer ring. The scale starts at 0 in the centre: the area carries the value. */
      max: number
      /** The distance between the rings; without it five rings. */
      step?: number
      unit?: string
      /** A norm on every axis: a dashed polygon in the emphasis colour. */
      threshold?: number
      thresholdLabel?: string
      /**
       * Which layer fills. `emphasis` (the default): one layer always does, of more only the
       * one the reader points at in the legend, as overlapping areas mix into a colour no
       * variable has. `always` fills every layer, `never` none.
       */
      area?: 'emphasis' | 'always' | 'never'
      /** The value under each axis name; with one layer only (all or nothing). Default true. */
      dataLabels?: boolean
      small?: boolean
    }
  | {
      kind: 'dumbbell'
      /** The rows in the host's order; the chart never sorts them. */
      rows: DumbbellRow[]
      /** The earlier moment ('2024'): a grey ring, in the legend, the tooltip and the table. */
      fromLabel: string
      /** The later moment ('2026'): a dot in `color`. */
      toLabel: string
      /** The later moment's colour; without it the default chart colour. */
      color?: ChartColor
      /**
       * The ends of the axis. A dumbbell carries a position, not a length, so the axis may be
       * shortened; without them it runs from 0 to a round value above the data and the norm.
       * A value outside stands on the edge with an off-axis mark and never stretches the axis.
       */
      min?: number
      max?: number
      unit?: string
      /** A vertical norm, dashed in the emphasis colour. */
      threshold?: number
      thresholdLabel?: string
    }
  | {
      kind: 'treemap'
      /** The parts of the whole, in any order: the chart sorts them, the largest top left. */
      parts: TreemapPart[]
      /** The variable the whole divides: its parts take this colour's tints. Default sky blue. */
      color?: ChartColor
      /** What the value is, in the tooltip, the table and the CSV, e.g. "Uitgaven". Default "Waarde". */
      label?: string
      /** The unit in the total line, the tooltip, the table and the CSV, e.g. "mld euro". */
      unit?: string
      /** Name and amount in the areas, as far as they fit. Off: no label at all. Default true. */
      dataLabels?: boolean
      /** Header of the table's first column: what the parts are. Default "Deel". */
      labelHeader?: string
      small?: boolean
    }
  | {
      kind: 'sankey'
      /** The steps of the process, left to right: two to four, with up to six nodes each. */
      steps: SankeyStep[]
      flows: SankeyFlow[]
      /** What flows, in the legend, the tooltip and the table, such as "Aanvragen". Default "Aantal". */
      label?: string
      /** The variable that flows: one colour for nodes and bands. Default sky blue. */
      color?: ChartColor
      unit?: string
      /** The share beside the count in the labels. Default true. */
      share?: boolean
      /** The least height is `--chart-h-small`; the busiest step still makes it taller. */
      small?: boolean
    }

/**
 * A node of a sankey: one category of one step. Its `id` is unique over all steps; with a
 * `href` it is clickable, like a slice of a pie.
 */
export interface SankeyNode {
  id: string
  label: string
  href?: string
  /**
   * Its own count, which goes before the sum of its flows. Needed in the first step when a flow
   * out of it is missing: the part no known flow takes is then drawn as one hatched stub.
   */
  value?: number
}

/** A step of a sankey: its name above the column and its nodes, top to bottom. */
export interface SankeyStep {
  label: string
  nodes: SankeyNode[]
}

/**
 * A flow of a sankey between nodes of two consecutive steps; one that skips a step or names an
 * unknown node is left out, also from the table. `value: null` is no data, never 0 (rule 15).
 */
export interface SankeyFlow {
  from: string
  to: string
  value: number | null
  /** The identity a click carries; without it `from→to`. */
  id?: string
  href?: string
}

/**
 * One row of a dumbbell chart: one measure at two moments. `null` is no data, never 0 (rule
 * 15); with a `href` the row is clickable, as a row of horizontal bars is.
 */
export interface DumbbellRow {
  label: string
  from: number | null
  to: number | null
  id?: string
  href?: string
}

/**
 * How a set of a histogram fills its classes. `translucent` always has a line, `solid` unless
 * the host chose `none`: a translucent area alone does not reach 3:1, the line carries it.
 */
export type HistogramFill = 'solid' | 'translucent' | 'none'
/** A set's step along the top of its classes. */
export type HistogramLine = 'solid' | 'dashed' | 'none'

export interface HistogramComparison {
  label: string
  counts: (number | null)[]
  color?: ChartColor
  /** Default `none`: the step alone. */
  fill?: HistogramFill
  /**
   * Default `dashed` without `color`, `solid` with one. With `fill: 'none'` it is never `none`:
   * then it is that default.
   */
  line?: HistogramLine
}

/**
 * A layer of a radar chart: one value per axis, `null` for no data (rule 15). Without a colour
 * the layers take the data colours in their order; a comparison is grey and dashed.
 */
export interface RadarSeriesData {
  label: string
  values: (number | null)[]
  color?: ChartColor
  comparison?: boolean
}

/**
 * A part of a treemap's whole. A part with `parts` is their sum: its own `value` is ignored, and
 * it is missing when all of them are. A click anywhere in it chooses the part, with its `href`.
 */
export interface TreemapPart {
  label: string
  /** null = no data, never 0 (rule 15): no area, "Geen gegevens" in the legend. */
  value?: number | null
  id?: string
  href?: string
  /** Its sub-parts, one level deep: they share its tint and are never a choice of their own. */
  parts?: TreemapSubPart[]
}

/** A sub-part of a treemap's part: no parts and no `href` of its own. */
export interface TreemapSubPart {
  label: string
  /** null = no data, never 0 (rule 15). */
  value: number | null
  id?: string
}

export type ChartKind = ChartSpec['kind']

/**
 * What a map draws. `polygons` are areas that carry their own outline (`MapValue.polygon`);
 * `route` is points in the host's order, each joined to the next by a line; `plots` stacks
 * several drawings, from `MapSpec.plots`.
 */
export type MapVariant =
  | 'flows'
  | 'points'
  | 'route'
  | 'choropleth'
  | 'polygons'
  | 'plots'
  | 'scope-picker'

/** A map point's data colour, by name: one of the data colours, each with its own shape. */
/**
 * What a point's `series` names: a data colour by name, which brings that colour's shape — or
 * any key of the map's `seriesStyles`, which says what colour and shape it draws with. The
 * union keeps the colour names as suggestions beside the free key.
 */
export type MapSeriesKey = DataColor | (string & {})

/** A series' colour: a data colour, or `neutral` — the comparison grey, for a map whose series differ by shape alone. */
export type MapSeriesColor = DataColor | 'neutral'

/**
 * How a series draws, named by its key in `seriesStyles`. Without an entry a series is a data
 * colour by name with that colour's own shape (rule 13); with one, each part left out keeps
 * that default — and a key that is no colour name draws the default colour and a circle.
 */
export interface MapSeriesStyle {
  color?: MapSeriesColor
  shape?: SeriesShape
}

/** One row of a map: an area, a point, a stop of a route or the origin of a flow. */
export interface MapValue {
  /** Key: ISO code for choropleth, place id for points and flows. */
  id: string
  label: string
  /** null = no data, never 0 (rule 15). A route's stops carry no figure: not read there. */
  value: number | null
  /** Second measure for the selection panel, e.g. the number of files. */
  detail?: string
  lon?: number
  lat?: number
  /**
   * The series this mark belongs to: a data colour by name, and with it that colour's shape
   * (rule 13), or a key styled in `seriesStyles`. No series, no legend.
   */
  series?: MapSeriesKey
  /**
   * The outline of an area that is not in the map's own geometry: a ring of `[lon, lat]` pairs,
   * the first point not repeated. Drawn by `polygons`; a ring of fewer than three points draws
   * nothing.
   */
  polygon?: [number, number][]
  /** A URL the host minted, carried into `lintje-mark-select`. */
  href?: string
  /**
   * For a route: the stretch from the stop before to this one is not measured but assumed, such
   * as a way that is not known. It draws dotted, as an estimate does in a chart, and the legend,
   * the tooltip and the CSV name it with `estimateLabel`.
   */
  estimated?: boolean
}

/**
 * An area drawn on the map to choose what lies in it: a lasso, a ring of `[lon, lat]` pairs with
 * the first point not repeated, or a circle around a `[lon, lat]` centre.
 */
export type MapArea =
  | { kind: 'lasso'; ring: [number, number][] }
  | { kind: 'circle'; centre: [number, number]; radiusKm: number }

/** A tool that draws an area on the map. */
export type MapTool = 'lasso' | 'circle' | 'rect'

/**
 * The parts of a map a host switches on or off. Without a value each keeps its default: every
 * part on, except the drawing tools, which choose for a host that filters on an area. With two
 * or more tools on, one button opens a menu of them.
 */
export interface MapControls {
  /** The + and − buttons, a double click and a pinch. Default on. */
  zoom?: boolean
  /** Zooming on the wheel with Ctrl or ⌘ held. Default on. */
  wheel?: boolean
  /** Panning with the mouse. Default on; on a phone a finger always scrolls the page. */
  drag?: boolean
  /** The reset: the whole area in view and nothing chosen. Default on. */
  reset?: boolean
  /** Choosing with a drawn lasso; sends `lintje-area-select`. Default off. */
  lasso?: boolean
  /** Choosing with a drawn circle; sends `lintje-area-select`. Default off. */
  circle?: boolean
  /** Choosing with a drawn rectangle, sent as a lasso of four corners. Default off. */
  rect?: boolean
  /** A scale bar in km bottom right. Default on. */
  scale?: boolean
  /**
   * The overview bottom right once not the whole area is in view: its outline and a frame for
   * what is, to click or drag. Only where it has room, never on a phone, and never on a map the
   * reader can neither zoom nor pan. Default on.
   */
  overview?: boolean
  /** The legend above the map: a line per layer with its key and its series. Default on. */
  legend?: boolean
}

/** The basemap the map draws on, a WMS service the host configures. */
export interface WmsBasemap {
  kind: 'wms'
  url: string
  /** Comma separated. */
  layers: string
  /** Default `image/png`. */
  format?: string
  /** Default `1.3.0`, so the request asks for `CRS=EPSG:3857`. */
  version?: string
  /** Default `false`: a basemap is the bottom layer and has nothing to show through. */
  transparent?: boolean
  /** Shown bottom right; the service's terms usually require it. Required. */
  attribution: string
}

/**
 * How a layer's points are sized. Without it a point's radius grows from 3 to 18 px with the
 * square root of its figure's share of the layer's largest, and keeps that size at every zoom.
 */
export interface MapPointSize {
  /** The smallest radius in px; default 3. */
  min?: number
  /** The largest radius in px; default 18. */
  max?: number
  /**
   * `value` (default): the radius follows the figure. `none`: every point draws at `min` — for a
   * layer whose figure is a count of one, or no size at all, so a national view is not a field
   * of points all at the largest size.
   */
  by?: 'value' | 'none'
  /**
   * The radius follows the zoom — twice as large one level in, half a level out, between 2 and
   * 28 px — so a point reads as fixed to the ground. Default off: a point keeps its pixel size.
   */
  zoom?: boolean
}

/** What one layer of a stacked map draws: a map's variant, without the scope picker. */
export type MapPlotVariant = 'polygons' | 'points' | 'route' | 'flows' | 'choropleth'

/**
 * One layer of a stacked map. The first layer draws at the bottom and the last on top, except a
 * choropleth, which colours the land itself and so always lies under the rest. The ids are
 * unique across the layers: the map keeps one selection.
 */
export interface MapPlotData {
  variant: MapPlotVariant
  values: MapValue[]
  /** The layer's name in the legend and the CSV; without it the word for its variant. */
  label?: string
  /** The unit of this layer's figures; without it the map's `unit`. */
  unit?: string
  /** For `flows`: where this layer's arcs go; without it the map's `destination`. */
  destination?: { lon: number; lat: number; label: string }
  /**
   * What each series in this layer means, over the map's own `seriesLabels`. A colour may serve
   * several layers; each layer's line in the legend names and switches its own.
   */
  seriesLabels?: Partial<Record<MapSeriesKey, string>>
  /** How this layer's series draw, over the map's own `seriesStyles`. */
  seriesStyles?: Partial<Record<MapSeriesKey, MapSeriesStyle>>
  /** How this layer's points are sized; without it the map's own `size`. */
  size?: MapPointSize
  /** For `route`: what an assumed stretch means; without it the map's `estimateLabel`. */
  estimateLabel?: string
  /** For `route`: `false` leaves out the arrowheads; without it the map's `arrows`. */
  arrows?: boolean
}

/** The map's data, as `MapData` in `src/types.ts` carries it, without the tile fields. */
export interface MapSpec {
  variant: MapVariant
  /**
   * The built-in geometry, without fetching: the countries of the world (default), the
   * Netherlands as one area, or its twelve provinces, each named by its ISO 3166-2 code (`NL-UT`).
   */
  geo?: 'world' | 'netherlands' | 'provinces'
  /** The marks of a one-variant map; empty with `variant: 'plots'`. */
  values: MapValue[]
  /** With `variant: 'plots'`: the layers, bottom first. */
  plots?: MapPlotData[]
  destination?: { lon: number; lat: number; label: string }
  unit?: string
  description: string
  /** Map height in px; default 400, 280 below 768 px. */
  height?: number
  selectedId?: string | null
  layers?: { value: string; label: string }[]
  /** The `value` of the layer shown; a choice is kept until the host's next `data` changes it. */
  layer?: string
  /** What each series means, keyed by its series key; each used series gets a legend line. */
  seriesLabels?: Partial<Record<MapSeriesKey, string>>
  /**
   * How a series draws, keyed as `seriesLabels` is — for series that differ by shape alone, in
   * one neutral colour, when the colour would carry a meaning that is not there. Without an
   * entry a series keeps the colour of its name and that colour's shape.
   */
  seriesStyles?: Partial<Record<MapSeriesKey, MapSeriesStyle>>
  /** The label of the link in the selection panel; default "Zet als bereik". */
  selectLabel?: string
  /** The URL that undoes the selection, for a page that keeps it in the URL. */
  clearHref?: string
  /** Tiles under the map: Leaflet draws the basemap, the map draws its data over it. */
  basemap?: WmsBasemap
  /**
   * The basemap in dark mode, a second one for a service with a dark style at another address or
   * as another layer. Only the browser knows the mode, so both travel and the map chooses.
   * Without it dark draws `basemap`; without `basemap` it is ignored.
   */
  basemapDark?: WmsBasemap
  /** Which parts of the map show and answer; each left out keeps its default. */
  controls?: MapControls
  /** The area the host keeps, from its URL: adopted when it changes, as `selectedId` is. */
  selectedArea?: MapArea | null
  /** How the points are sized, for every layer that does not say so itself. */
  size?: MapPointSize
  /**
   * What the map opens on and the reset returns to: the whole `geo` (default), or `data`, the
   * marks, down to street level for marks within one town. Zooming out still reaches the whole
   * `geo`, zooming in goes three doublings past the opening view.
   */
  fit?: 'geo' | 'data'
  /** For a route: what an assumed stretch (`MapValue.estimated`) means. Default "Verloop aangenomen". */
  estimateLabel?: string
  /** For a route: `false` leaves out the arrowhead halfway each stretch that shows its direction. Default `true`. */
  arrows?: boolean
}
