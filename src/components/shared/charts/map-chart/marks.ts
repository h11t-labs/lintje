/**
 * The data on the map, drawn by the design system itself into Leaflet's svg: the land, then every
 * drawing in the host's order, the first at the bottom. Geometry is projected once, at the zoom
 * the surface took as its reference; a pan or a zoom moves the group that holds it, so a mark
 * with a pixel size (a point, the destination of the flows) is a `__symbol` the surface places
 * and scales back by itself. Every event a mark answers stops at the mark: the map's own click
 * clears the selection, and its double click zooms.
 */
import { svg, nothing, type SVGTemplateResult } from 'lit'
import { repeat } from 'lit/directives/repeat.js'
import { styleProps } from '../../../../core/style-props'
import { isNewTabClick } from '../../../../core/links'
import { formatNumber } from '../../../../core/format'
import { staggerStyle } from '../shared/stagger'
import { DEFAULT_SERIES_COLOR, lineCasing } from '../shared/colors'
import { renderHatch } from '../shared/axes'
import { seriesShapePath } from '../shared/series-shapes'
import { seriesStyle } from './series-style'
import type { ChartController, TooltipContent } from '../shared/controller'
import { figureless, routeStep, routeStops, withUnit, type MapDrawing } from './drawings'
import { isRect } from './area'
import type { MapArea, MapPointSize, MapSeriesKey, MapValue } from '../shared/types'

/** Longitude and latitude to the surface's reference pixels. */
export type Project = (lon: number, lat: number) => [number, number]

/** A shape of the map's own geometry, as a path in reference pixels. */
export interface LandShape {
  id: string
  name: string
  d: string
}

export const CLASSES = [
  'var(--color-chart-seq-1)',
  'var(--color-chart-seq-2)',
  'var(--color-chart-seq-3)',
  'var(--color-chart-seq-4)',
  'var(--color-chart-seq-5)',
]

/** The class of a figure: five equal steps from the layer's `low` to its `max`. */
export function classFor(value: number, { low, max }: Pick<MapDrawing, 'low' | 'max'>): number {
  if (max <= low) return 0
  // A figure on a bound falls in the class that starts there, whatever the division leaves off.
  return Math.max(0, Math.min(4, Math.floor(((value - low) / (max - low)) * 5 + 1e-9)))
}

/** A figure's share of the largest, for a size or a width: below zero there is nothing smaller. */
const shareOf = (value: number, max: number): number => (max > 0 ? Math.max(0, value / max) : 0)

/** What every mark draws with. */
export interface MarksContext {
  /** The controller's id, which names the hatch pattern. */
  id: string
  active: string | null
  /** The marks a drawn area chose: outlined as a chosen mark is, the flows beside them muted. */
  chosen: Set<string>
  controller: ChartController
  select: (value: MapValue, newTab?: boolean) => void
  project: Project
  /** On a basemap the tiles are the land: only the areas with a row are drawn. */
  tiled: boolean
  /** The series the legend switched off, as `seriesKey(drawing, series)`: not drawn. */
  hidden: Set<string>
  /** The layers the legend switched off, by their place in the stack: drawn `is-off`, so they can go with a motion. */
  hiddenLayers: Set<string>
}

const hasRing = (value: MapValue): boolean => (value.polygon?.length ?? 0) > 2

/** The radius a point may follow the zoom between, in px (`MapPointSize.zoom`). */
export const ZOOM_RADIUS = { min: 2, max: 28 }

/** The radius of a point without a figure and of the scope picker's points, in px (rule 15). */
export const FIXED_RADIUS = 6

/**
 * The radius of a point with a figure: between `size.min` and `size.max` (3 and 18 px) by the
 * square root of its share of the layer's largest — or `size.min` for every point when the
 * figure is no size (`by: 'none'`). A figure below zero draws the smallest, as 0 does.
 */
export function pointRadius(value: number, max: number, size?: MapPointSize): number {
  const low = size?.min ?? 3
  const high = size?.max ?? 18
  if (size?.by === 'none') return low
  return low + Math.sqrt(shareOf(value, max)) * (high - low)
}

/** A series of one layer, as the legend switches it: a colour may serve several layers. */
export const seriesKey = (drawing: MapDrawing, series: MapSeriesKey): string =>
  `${drawing.key}:${series}`

/** The layers and marks the legend has on: what a drawn area may choose from. */
export const shownDrawings = (
  drawings: MapDrawing[],
  hiddenLayers: string[],
  hiddenSeries: string[],
): MapDrawing[] =>
  drawings
    .filter((drawing) => !hiddenLayers.includes(drawing.key))
    .map((drawing) => ({
      ...drawing,
      values: drawing.values.filter(
        (value) => !value.series || !hiddenSeries.includes(seriesKey(drawing, value.series)),
      ),
    }))

/** Chosen by a click or inside a drawn area. */
const isChosen = (context: MarksContext, id: string): boolean =>
  context.active === id || context.chosen.has(id)

/** The classes of a mark's root: chosen, and off while its layer or series is switched off. */
const markState = (context: MarksContext, id: string, off: boolean): string =>
  `${isChosen(context, id) ? 'is-selected' : ''} ${off ? 'is-off' : ''}`

/** A click or a double click on a mark is the mark's, not the map's. */
function stop(event: Event): void {
  event.stopPropagation()
}

/**
 * A click on a mark, bound to `click` and `auxclick`. A modifier or middle click on a mark with an
 * `href` opens it in a new tab, as on a link; without one, the middle button does nothing.
 */
function onPick(select: MarksContext['select'], value: MapValue) {
  return (event: MouseEvent) => {
    stop(event)
    if (value.href && isNewTabClick(event)) {
      event.preventDefault()
      select(value, true)
    } else if (event.type === 'click') select(value)
  }
}

/** Enter or space chooses a mark, as a click does. */
function onChoose(select: (value: MapValue) => void, value: MapValue) {
  return (event: KeyboardEvent) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      select(value)
    }
  }
}

/** What a mark's tooltip says: the same under the pointer and on the keyboard's focus. */
export function markTip(drawing: MapDrawing, value: MapValue): TooltipContent {
  if (drawing.variant === 'flows') {
    const route = `${value.label} → ${drawing.destination?.label ?? ''}`
    return {
      title: `${route}${value.detail ? ` · ${value.detail}` : ''}`,
      rows: [
        {
          label: drawing.unit,
          value:
            value.value == null ? 'geen gegevens' : formatNumber(value.value, drawing.decimals),
          color: DEFAULT_SERIES_COLOR,
        },
      ],
    }
  }
  if (drawing.variant === 'polygons' || drawing.variant === 'choropleth') {
    const missing = value.value == null
    return {
      title: `${value.label}${value.detail ? ` · ${value.detail}` : ''}`,
      rows: [
        {
          label: drawing.unit,
          value: missing ? 'geen gegevens' : formatNumber(value.value!, drawing.decimals),
          color: missing ? 'var(--color-chart-hatch)' : CLASSES[classFor(value.value!, drawing)],
        },
      ],
    }
  }
  const { color } = seriesStyle(drawing, value.series)
  const seriesName = (value.series && drawing.seriesLabels?.[value.series]) || undefined
  if (figureless(drawing)) {
    const { step, count, previous } = routeStep(drawing, value)
    return {
      kicker: `Punt ${formatNumber(step)} van ${formatNumber(count)}`,
      title: seriesName ? `${value.label} · ${seriesName}` : value.label,
      rows:
        value.estimated && previous
          ? [{ label: `Vanaf ${previous.label}`, value: drawing.estimateLabel, marker: 'dotted' }]
          : [],
    }
  }
  return {
    title: seriesName ? `${value.label} · ${seriesName}` : value.label,
    rows: [
      {
        label: drawing.unit,
        value: value.value == null ? 'geen gegevens' : formatNumber(value.value, drawing.decimals),
        color: color ?? DEFAULT_SERIES_COLOR,
      },
    ],
  }
}

/** The pointer's tooltip on a mark; none while a tool is on, as the map is then a sheet to draw on. */
function tipUnder(
  controller: ChartController,
  event: MouseEvent,
  drawing: MapDrawing,
  value: MapValue,
): void {
  if (controller.mapTool) return
  controller.showTooltip(event, markTip(drawing, value))
}

/** Draw-in stagger in x-order, west to east. */
function westToEast(marks: MapValue[]) {
  const order = new Map([...marks].sort((a, b) => a.lon! - b.lon!).map((mark, n) => [mark.id, n]))
  return (mark: MapValue) => staggerStyle(order.get(mark.id) ?? 0, marks.length)
}

const at = (x: number, y: number): string => `${x.toFixed(2)} ${y.toFixed(2)}`

/**
 * The land: the shapes of the map's own geometry, plain. On a basemap the tiles are the land. A
 * shape without a row stays plain land: hatching it would label every country outside the scope
 * "geen gegevens".
 */
function renderLand(land: LandShape[], context: MarksContext): SVGTemplateResult[] {
  if (context.tiled) return []
  return land.map(
    (shape) =>
      svg`<path d=${shape.d} class="lintje-map-chart__land" fill="var(--color-map-land)" />`,
  )
}

/** A ring of `[lon, lat]` as a closed path in reference pixels. */
function pathOf(ring: [number, number][], project: Project): string {
  return (
    ring
      .map(([lon, lat], n) => {
        const [x, y] = project(lon, lat)
        return `${n ? 'L' : 'M'}${at(x, y)}`
      })
      .join('') + 'Z'
  )
}

/**
 * The areas with a row, in the classes: a choropleth's are the shapes of the geometry, a
 * polygon's carry their own outline; one drawing for both. An area without a figure is hatched,
 * never coloured as zero (rule 15). Built like a point: a ring behind the shape for the focus,
 * and without a figure the surface with the hatch over it, so the ring never shows through it.
 */
function renderAreas(drawing: MapDrawing, context: MarksContext, land: LandShape[], off: boolean) {
  const { id, controller, select, project } = context
  const shapes = new Map(land.map((shape) => [shape.id, shape.d]))
  const outline = (value: MapValue): string | undefined =>
    drawing.variant === 'choropleth'
      ? shapes.get(value.id)
      : hasRing(value)
        ? pathOf(value.polygon!, project)
        : undefined
  const drawn = drawing.values.filter((value) => outline(value))
  // Keyed by id: a mark keeps its element when another goes, so it does not draw in again.
  return repeat(
    drawn,
    (value) => value.id,
    (value) => {
      const d = outline(value)!
      const missing = value.value == null
      const fill = missing ? 'var(--color-chart-hatch)' : CLASSES[classFor(value.value!, drawing)]
      const figure = missing
        ? 'geen gegevens'
        : withUnit(formatNumber(value.value!, drawing.decimals), drawing.unit)
      return svg`
      <g class="lintje-map-chart__polygon is-clickable ${markState(context, value.id, off)}"
         data-mark-id=${value.id}
         role="button" tabindex=${off ? -1 : 0} aria-hidden=${off ? 'true' : nothing}
         aria-pressed=${String(isChosen(context, value.id))}
         aria-label=${`${value.label}: ${figure}${value.detail ? `, ${value.detail}` : ''}`}
         @click=${onPick(select, value)}
         @auxclick=${onPick(select, value)}
         @dblclick=${stop}
         @mousemove=${(event: MouseEvent) => tipUnder(controller, event, drawing, value)}
         @mouseleave=${() => controller.pointerLeft()}
         @keydown=${onChoose(select, value)}>
        <path d=${d} class="lintje-map-chart__polygon-ring" />
        <path d=${d}
              class="lintje-map-chart__polygon-shape ${missing ? 'lintje-map-chart__polygon-shape--empty' : 'lintje-map-chart__polygon-shape--data'}"
              fill=${missing ? nothing : fill} />
        ${missing ? svg`<path d=${d} class="lintje-map-chart__polygon-hatch" fill="url(#map-hatch-${id})" />` : nothing}
      </g>
    `
    },
  )
}

/** Flows: line width = count. The bow of the arc is a share of its length, in pixels. */
function renderFlows(
  drawing: MapDrawing,
  context: MarksContext,
  off: boolean,
): SVGTemplateResult | typeof nothing {
  const { controller, select, project } = context
  const destination = drawing.destination
  if (!destination) return nothing
  const drawn = drawing.values.filter((value) => value.lon != null && value.value != null)
  const stagger = westToEast(drawn)
  const [bx, by] = project(destination.lon, destination.lat)
  return svg`
    <g class="lintje-map-chart__flows">
      ${repeat(
        drawn,
        (value) => value.id,
        (value) => {
          const [ax, ay] = project(value.lon!, value.lat!)
          const mx = (ax + bx) / 2
          const my = (ay + by) / 2 - Math.hypot(bx - ax, by - ay) * 0.18
          const thickness = 1 + shareOf(value.value!, drawing.max) * 7
          const route = `${value.label} → ${destination.label}`
          const d = `M${at(ax, ay)}Q${at(mx, my)} ${at(bx, by)}`
          // Built like a point: a ring and a gap in the surface under the line, for the focus,
          // and a wide transparent line over it that takes the pointer.
          return svg`
        <g ${styleProps({ ...stagger(value), '--lintje-flow-width': `${thickness}px` })}
          class="lintje-map-chart__flow is-clickable ${markState(context, value.id, off)}"
          data-mark-id=${value.id}
          role="button" tabindex=${off ? -1 : 0} aria-hidden=${off ? 'true' : nothing}
          aria-pressed=${String(isChosen(context, value.id))}
          aria-label=${`${route}: ${withUnit(formatNumber(value.value!, drawing.decimals), drawing.unit)}${value.detail ? `, ${value.detail}` : ''}`}
          @keydown=${onChoose(select, value)}
          @click=${onPick(select, value)}
          @auxclick=${onPick(select, value)}
          @dblclick=${stop}
          @mousemove=${(event: MouseEvent) => tipUnder(controller, event, drawing, value)}
          @mouseleave=${() => controller.pointerLeft()}>
          <path d=${d} class="lintje-map-chart__flow-ring" />
          <path d=${d} class="lintje-map-chart__flow-gap" />
          <path d=${d} pathLength="1" class="lintje-map-chart__flow-line" />
          <!-- A thin flow is a target of the 24 px of a finger along its line; nothing is drawn. -->
          <path d=${d} class="lintje-map-chart__flow-hit" />
        </g>
      `
        },
      )}
      <g class="lintje-map-chart__symbol" data-at=${at(bx, by)}>
        <circle r="5" class="lintje-map-chart__destination" />
      </g>
    </g>
  `
}

/** What a stop of a route says to a screen reader: its place, and how the way to it is known. */
function routeWords(drawing: MapDrawing, value: MapValue): string {
  const { step, count, previous } = routeStep(drawing, value)
  const place = `punt ${formatNumber(step)} van ${formatNumber(count)}`
  return value.estimated && previous
    ? `${place}, vanaf ${previous.label}: ${drawing.estimateLabel}`
    : place
}

/**
 * The line of a route: a stretch from each stop to the next, under the stops, with an arrowhead
 * halfway that says which way it runs. An assumed stretch is dotted, as an estimate is in a
 * chart. The line is no mark: its stops carry what it says, to the pointer, the keyboard and a
 * screen reader.
 */
function renderRouteLine(drawing: MapDrawing, off: boolean, project: Project) {
  const stops = routeStops(drawing)
  const legs = stops.slice(1).map((stop, n) => {
    const [ax, ay] = project(stops[n].lon!, stops[n].lat!)
    const [bx, by] = project(stop.lon!, stop.lat!)
    return {
      id: stop.id,
      d: `M${at(ax, ay)}L${at(bx, by)}`,
      estimated: Boolean(stop.estimated),
      // The arrow is a symbol: placed halfway and kept at its pixel size, turned along the leg.
      middle: at((ax + bx) / 2, (ay + by) / 2),
      angle: ((Math.atan2(by - ay, bx - ax) * 180) / Math.PI).toFixed(1),
      // Drawn in between its two stops, which come in along the route.
      stagger: { '--lintje-stagger': String((n + 0.5) / (stops.length - 1)) },
    }
  })
  return svg`
    <g class="lintje-map-chart__route ${off ? 'is-off' : ''}" aria-hidden="true">
      ${repeat(
        legs,
        (leg) => leg.id,
        (leg) => {
          const kind = leg.estimated ? 'is-estimated' : ''
          return svg`<g ${styleProps(leg.stagger)} class="lintje-map-chart__route-stretch">
            <path d=${leg.d} class="lintje-map-chart__route-casing ${kind}" />
            <path d=${leg.d} class="lintje-map-chart__route-leg ${kind}" />
            ${
              drawing.arrows
                ? svg`<g class="lintje-map-chart__symbol" data-at=${leg.middle}>
                    <path d="M9 0L-8 -8L-4 0L-8 8Z" transform="rotate(${leg.angle})"
                          class="lintje-map-chart__route-arrow" />
                  </g>`
                : nothing
            }
          </g>`
        },
      )}
    </g>
  `
}

/** Points with size, and the scope picker (same drawing, different behavior). */
function renderPoints(drawing: MapDrawing, context: MarksContext, off: boolean) {
  const { id, controller, select, project, hidden } = context
  const placed = drawing.values.filter((value) => value.lon != null)
  // Off with its layer, or with its series.
  const gone = (value: MapValue): boolean =>
    off || Boolean(value.series && hidden.has(seriesKey(drawing, value.series)))
  // A route comes in along its order, as its line does; other points west to east.
  const stagger = figureless(drawing)
    ? (value: MapValue) => staggerStyle(placed.indexOf(value), placed.length)
    : westToEast(placed)
  return repeat(
    placed,
    (value) => value.id,
    (value) => {
      const [x, y] = project(value.lon!, value.lat!)
      // A point without a figure takes the picker's fixed size (rule 15), unless its layer sizes
      // no point by its figure: then it is as small as the rest.
      // A route's stop has no figure to size it or to miss: it is a point of the fixed size.
      const none = figureless(drawing)
      const missing = !none && value.value == null
      const sized =
        drawing.variant === 'points' && (value.value != null || drawing.size?.by === 'none')
      const radius = sized ? pointRadius(value.value ?? 0, drawing.max, drawing.size) : FIXED_RADIUS
      // A series gives the point a colour and a shape (rule 13): its data colour's own pair, or
      // what its style says.
      const { color: colour, shape } = seriesStyle(drawing, value.series)
      const seriesName = (value.series && drawing.seriesLabels?.[value.series]) || undefined
      const figure = none
        ? routeWords(drawing, value)
        : value.value == null
          ? 'geen gegevens'
          : withUnit(formatNumber(value.value, drawing.decimals), drawing.unit)
      const d = seriesShapePath(shape, radius)
      return svg`
      <g ${styleProps(stagger(value))}
         class="lintje-map-chart__point lintje-map-chart__symbol ${markState(context, value.id, gone(value))}"
         data-at=${at(x, y)}
         data-mark-id=${value.id}
         data-r=${radius}
         data-zoom=${drawing.variant === 'points' && drawing.size?.zoom ? '' : nothing}
         role="button" tabindex=${gone(value) ? -1 : 0} aria-hidden=${gone(value) ? 'true' : nothing}
         aria-pressed=${String(isChosen(context, value.id))}
         aria-label=${none ? `${value.label}${seriesName ? `, ${seriesName}` : ''}: ${figure}` : `${value.label}: ${figure}${seriesName ? `, ${seriesName}` : ''}`}
         @click=${onPick(select, value)}
         @auxclick=${onPick(select, value)}
         @dblclick=${stop}
         @mousemove=${(event: MouseEvent) => tipUnder(controller, event, drawing, value)}
         @mouseleave=${() => controller.pointerLeft()}
         @keydown=${onChoose(select, value)}>
        <!-- The figure grows in: its own group, as the animation's transform would replace the
             placement of the point. The focus ring is behind the shape, shown on focus only. -->
        <g class="lintje-map-chart__point-figure">
          <path d=${d} class="lintje-map-chart__point-ring" />
          <path d=${d}
                class="lintje-map-chart__point-shape ${missing ? 'lintje-map-chart__point-shape--empty' : colour ? 'lintje-map-chart__point-shape--series' : ''}"
                ${styleProps({ '--lintje-series': colour, '--lintje-series-edge': lineCasing(colour) })} />
          ${
            missing
              ? svg`<path d=${d} class="lintje-map-chart__point-hatch" fill="url(#map-hatch-${id})" />`
              : nothing
          }
        </g>
      </g>
    `
    },
  )
}

/**
 * The circle on the earth around a centre, as a ring of `[lon, lat]`: on a Mercator map it is a
 * little taller than wide away from the equator, and its edge passes through every point at the
 * radius, the pointer that drew it included.
 */
function circleRing([lon, lat]: [number, number], km: number, steps = 72): [number, number][] {
  const rad = Math.PI / 180
  const d = km / 6371
  const lat1 = lat * rad
  const lon1 = lon * rad
  const ring: [number, number][] = []
  for (let i = 0; i < steps; i++) {
    const bearing = (i / steps) * 2 * Math.PI
    const lat2 = Math.asin(
      Math.sin(lat1) * Math.cos(d) + Math.cos(lat1) * Math.sin(d) * Math.cos(bearing),
    )
    const lon2 =
      lon1 +
      Math.atan2(
        Math.sin(bearing) * Math.sin(d) * Math.cos(lat1),
        Math.cos(d) - Math.sin(lat1) * Math.sin(lat2),
      )
    // Past the date line the ring runs on, rather than jump across the whole map.
    let next = lon2 / rad
    const previous = ring.at(-1)?.[0]
    if (previous != null) while (next - previous > 180) next -= 360
    if (previous != null) while (previous - next > 180) next += 360
    ring.push([next, lat2 / rad])
  }
  return ring
}

/** A drawn area, in the reference pixels; a circle with its middle. `draft` is the area while it is drawn. */
export function renderRegion(
  area: MapArea | null,
  project: Project,
  draft = false,
): SVGTemplateResult | typeof nothing {
  if (!area) return nothing
  const classes = `lintje-map-chart__region ${draft ? 'lintje-map-chart__region--draft' : ''}`
  if (area.kind === 'circle') {
    const [cx, cy] = project(...area.centre)
    const d =
      area.radiusKm > 0
        ? circleRing(area.centre, area.radiusKm)
            .map(([lon, lat], n) => {
              const [x, y] = project(lon, lat)
              return `${n ? 'L' : 'M'}${at(x, y)}`
            })
            .join('') + 'Z'
        : ''
    return svg`
      ${d ? svg`<path class=${classes} d=${d} />` : nothing}
      <g class="lintje-map-chart__symbol" data-at=${at(cx, cy)}>
        <circle class="lintje-map-chart__region-centre" r="4" />
      </g>
    `
  }
  if (area.ring.length < 2) return nothing
  const d =
    area.ring
      .map(([lon, lat], n) => {
        const [x, y] = project(lon, lat)
        return `${n ? 'L' : 'M'}${at(x, y)}`
      })
      // A lasso being drawn runs open to the pointer; a rectangle is a box from its first corner.
      .join('') + (draft && !isRect(area.ring) ? '' : 'Z')
  return svg`<path class=${classes} d=${d} />`
}

/** The whole drawing: the hatch, the land, then the drawings in order, each as one of three kinds. */
export function renderData(
  land: LandShape[],
  drawings: MapDrawing[],
  context: MarksContext,
  area: MapArea | null = null,
): SVGTemplateResult {
  return svg`
    <defs>
      ${renderHatch(`map-hatch-${context.id}`, 'lintje-map-chart__hatch')}
    </defs>
    ${renderLand(land, context)}
    ${repeat(
      drawings,
      (drawing) => drawing.key,
      (drawing) => {
        const off = context.hiddenLayers.has(drawing.key)
        return drawing.variant === 'polygons' || drawing.variant === 'choropleth'
          ? renderAreas(drawing, context, land, off)
          : drawing.variant === 'flows'
            ? renderFlows(drawing, context, off)
            : drawing.variant === 'route'
              ? svg`${renderRouteLine(drawing, off, context.project)}${renderPoints(drawing, context, off)}`
              : renderPoints(drawing, context, off)
      },
    )}
    ${renderRegion(area, context.project)}
  `
}
