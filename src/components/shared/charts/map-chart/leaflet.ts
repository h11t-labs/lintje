/**
 * The map's surface: Leaflet carries the map — the projection, the panes, dragging, zooming and
 * the tiles of a basemap — and the design system draws the data itself, into Leaflet's svg
 * renderer (`marks.ts`). One instance hangs on the `ChartController`; `sync()` runs on every
 * render. Geometry is unprojected (`*.lonlat.json`) and projected here once, at the zoom the
 * map opens on; a pan or a zoom moves the drawing's group, not its paths.
 */
import * as L from 'leaflet'
import { nothing as nothingTemplate, render } from 'lit'
import { screenScale, type ChartController } from '../shared/controller'
import type { Mode } from '../../../../core/element'
import { prefersReducedMotion } from '../../../../core/motion'
import { ownsEscape, standsIn } from '../../../../core/focus'
import { clearance, hidden, keyboardFocus, overlayBoxes, REVEAL_MARGIN, type Box } from './reveal'
import { mapDrawings, type MapDrawing } from './drawings'
import {
  FIXED_RADIUS,
  markTip,
  renderData,
  renderRegion,
  type LandShape,
  type Project,
  ZOOM_RADIUS,
  shownDrawings,
} from './marks'
import { DoubleTap } from './double-tap'
import { distanceKm, flatRing, idsInArea, rectRing } from './area'
import { GEOS, type FeatureCollection } from './geo'
import type { MapArea, MapSpec, MapTool, MapValue, WmsBasemap } from '../shared/types'
import { answerEscape, isFreshEscape } from '../../../../core/escape'
import {
  frameStyle,
  OverviewDrag,
  overviewMap,
  overviewSize,
  wholeInView,
  type OverviewBox,
  type OverviewPoint,
} from '../../overview'

// Leaflet's own prefix puts a flag in front of the credit; the attribution stays neutral.
const LEAFLET_PREFIX =
  '<a href="https://leafletjs.com" title="A JavaScript library for interactive maps">Leaflet</a>'

/** The whole area, 8 px off the edge. */
const HOME_PADDING: L.PointTuple = [8, 8]
/**
 * The share of the width the column of buttons may take for the whole area to open beside it: an
 * eighth holds from a tablet up, and on a phone the column takes a quarter.
 */
const AREA_COVER_SHARE = 1 / 8
/** How far in a map goes from its home: three doublings, eight times. */
const MAX_DOUBLINGS = 3
/** Opening on the marks: room for a point's size at the edge. */
const DATA_PADDING: L.PointTuple = [32, 32]
/** Opening on the marks goes no deeper than street level: one point, or two at one place. */
const MAX_FIT_ZOOM = 16
/** Half the box a revealed point is kept in view by, in px: its largest radius and some air. */
const POINT_REACH = 22
/** Below any zoom a map in a tile needs: a floor that never holds a fit back. */
const PRINT_FLOOR = -4
const SVG_NS = 'http://www.w3.org/2000/svg'
/**
 * How far a circle reaches before it takes in a pole, in km: past it Mercator cannot draw it as
 * one ring, so it grows no further.
 */
function poleReach([, lat]: [number, number]): number {
  return Math.max(1, (90 - Math.abs(lat)) * 111.2 - 100)
}

/** A press that moves less is a click: with a tool on, a click sets a point. */
const DRAG_SLACK = 4

/** A lasso point closer than this to the first closes the ring, in px. */
const CLOSE_PX = 10

/** The element with the focus, through every shadow root; an svg mark too. */
function focusedElement(): Element | null {
  let element: Element | null = document.activeElement
  try {
    while (element?.shadowRoot?.activeElement) element = element.shadowRoot.activeElement
  } catch {
    // happy-dom's `ShadowRoot.activeElement` throws while a focus event is being dispatched.
  }
  return element
}

/**
 * A symbol's place in the group, as CSS: a transform property, not the attribute, so that a zoom
 * animation can transition it. `data-at` holds the reference pixels the marks were drawn at.
 */
function symbolTransform(symbol: SVGGElement, scale: number): string {
  const [x, y] = (symbol.dataset.at ?? '0 0').split(' ')
  return `translate(${x}px, ${y}px) scale(${scale})`
}

/**
 * How far a symbol scales back against the group's `scale`: all the way, so it keeps its pixel
 * size — or, for a point that follows the zoom (`data-zoom`, `MapPointSize.zoom`), only past the
 * radius the zoom would give it outside 2–28 px, so it grows and shrinks with the ground until
 * it would vanish or swamp the map.
 */
function symbolScale(symbol: SVGGElement, scale: number): number {
  if (symbol.dataset.zoom == null) return 1 / scale
  const radius = Number(symbol.dataset.r) || FIXED_RADIUS
  const wanted = Math.min(ZOOM_RADIUS.max, Math.max(ZOOM_RADIUS.min, radius * scale))
  return wanted / (radius * scale)
}

/** Leaflet's zoom animation: `cubic-bezier(0, 0, 0.25, 1)`, sampled at a share `t` of its time. */
function leafletEase(t: number): number {
  // The curve's x for a parameter u, and the u that lands on t, by bisection.
  const x = (u: number) => 3 * 0.25 * (1 - u) * u * u + u * u * u
  const y = (u: number) => 3 * (1 - u) * u * u + u * u * u
  let low = 0
  let high = 1
  for (let i = 0; i < 24; i++) {
    const mid = (low + high) / 2
    if (x(mid) < t) low = mid
    else high = mid
  }
  return y((low + high) / 2)
}

/**
 * The easing that keeps a symbol's size while the svg around it scales by `ratio` along
 * Leaflet's curve: the product of the two must stay one, so the symbol's progress `g` follows
 * `r·e / (1 + (r − 1)·e)` for the svg's progress `e`.
 */
function reciprocalEasing(ratio: number): string {
  const steps = 16
  const points: string[] = []
  for (let i = 0; i <= steps; i++) {
    const e = leafletEase(i / steps)
    points.push(((ratio * e) / (1 + (ratio - 1) * e)).toFixed(4))
  }
  return `linear(${points.join(', ')})`
}

export interface LeafletSyncOptions {
  unit: string
  active: string | null
  /** The series the legend switched off, as `seriesKey()` names them. */
  hidden: string[]
  /** The layers of a stack switched off, by their place in it. */
  hiddenLayers: string[]
  /** The area that chose marks, and the marks it chose. */
  area: MapArea | null
  chosen: string[]
  /** The drawing tool that is on, and what a finished area goes to. */
  tool: MapTool | null
  drawn: (area: MapArea) => void
  /** A new area begins: the one standing steps aside, until the new one is done or undone. */
  drawStart: () => void
  /** The new area was undone or chose nothing: the one that stood comes back. */
  drawCancel: () => void
  /** Escape with no area being drawn: the tool goes off. */
  stopTool: () => void
  /** Panning with the mouse, and zooming by double click and pinch; the host may switch them off. */
  drag: boolean
  zoom: boolean
  /** The scale bar shows: a move redraws the map so it follows. */
  scale: boolean
  /** The overview may show: a move redraws the map so it follows. */
  overview?: boolean
  select: (value: MapValue, newTab?: boolean) => void
  clear: () => void
  /** Below 768 px, where a one-finger drag belongs to the page (rule 9). */
  mobile: boolean
  /** The element's mode: in dark the map draws `basemapDark` when there is one. */
  mode: Mode
  /** A mark the host just chose: panned to the middle when not clear in view, once drawn. */
  reveal?: string | null
}

/** The part of Leaflet 1.9's private zoom animation that `destroy()` ends. */
interface AnimatedZoom {
  _animatingZoom?: boolean
  _onZoomTransitionEnd(): void
}

/** The places of every mark, for a map that opens on its data; `null` without any. */
function dataBounds(drawings: MapDrawing[]): L.LatLngBounds | null {
  const places: L.LatLngTuple[] = []
  for (const drawing of drawings) {
    if (drawing.destination) places.push([drawing.destination.lat, drawing.destination.lon])
    for (const value of drawing.values) {
      if (value.lon != null && value.lat != null) places.push([value.lat, value.lon])
      for (const [lon, lat] of value.polygon ?? []) places.push([lat, lon])
    }
  }
  return places.length ? L.latLngBounds(places) : null
}

/** A box on the screen in the map's own px, which Leaflet pans in. */
function localBox(container: HTMLElement): (rect: DOMRect | Box) => Box {
  const origin = container.getBoundingClientRect()
  const scale = screenScale(container)
  return (rect) => ({
    left: (rect.left - origin.left) / scale,
    right: (rect.right - origin.left) / scale,
    top: (rect.top - origin.top) / scale,
    bottom: (rect.bottom - origin.top) / scale,
  })
}

function boundsOf(collection: FeatureCollection): L.LatLngBounds {
  const [west, south, east, north] = collection.bbox ?? [-180, -85, 180, 85]
  return L.latLngBounds([south, west], [north, east])
}

/** The shapes of the geometry as paths in reference pixels. */
function landOf(collection: FeatureCollection, project: Project): LandShape[] {
  return collection.features.map((feature) => ({
    id: feature.properties.id,
    name: feature.properties.name,
    d: feature.geometry.coordinates
      .flatMap((polygon) => polygon)
      .map(
        (ring) =>
          ring
            .map(([lon, lat], n) => {
              const [x, y] = project(lon, lat)
              return `${n ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`
            })
            .join('') + 'Z',
      )
      .join(''),
  }))
}

export class LeafletSurface {
  readonly #controller: ChartController
  #container: HTMLElement | null = null
  #map: L.Map | null = null
  #tiles: L.TileLayer | null = null
  #attribution: L.Control.Attribution | null = null
  /** The design system's own group in Leaflet's svg, holding the whole drawing. */
  #group: SVGGElement | null = null
  /**
   * Copies of the marks that stand out, over the drawing: the chosen areas, the one under the
   * pointer and the focused mark, so nothing drawn after them covers their outline or ring.
   */
  #focusGroup: SVGGElement | null = null
  /** The area under the pointer. */
  #hovered: Element | null = null
  /** The area being drawn, over the drawing, placed as it is. */
  #draftGroup: SVGGElement | null = null
  #draft: {
    area: MapArea
    /** A rectangle's first corner; its ring follows the pointer from there. */
    corner: [number, number] | null
    /** Where the press began, in client pixels, while the pointer is down. */
    press: { x: number; y: number } | null
    dragged: boolean
    /** Begun with Enter: the area runs on to the middle of the view as the map moves. */
    keyboard: boolean
  } | null = null
  readonly #doubleTap = new DoubleTap()
  /** The last press on the map was a finger's. */
  #touch = false
  /** The tooltip stands for the keyboard's focus on a mark, and goes when the focus does. */
  #focusTip = false
  #resize: ResizeObserver | null = null
  /** The view on screen while the page is on paper, to return to afterwards. */
  #screenView: { centre: L.LatLng; zoom: number } | null = null
  #basemapKey = ''
  /** The geometry and the opening view it was framed for: a new one frames the map anew. */
  #frameKey = ''
  /** The whole geometry: the view goes out no further, and its middle stays over it. */
  #area: L.LatLngBounds | null = null
  /** What the map opens on and the reset returns to: the area, or the marks (`fit: 'data'`). */
  #home: L.LatLngBounds | null = null
  /** The mark the host chose, waiting for the map to draw before it is brought into view. */
  #pendingReveal: string | null = null
  #framed = false
  /** The zoom the drawing is projected at; the group's transform takes it to the current one. */
  #referenceZoom = 0
  #land: LandShape[] = []
  #options: LeafletSyncOptions = {
    unit: '',
    active: null,
    hidden: [],
    hiddenLayers: [],
    area: null,
    chosen: [],
    tool: null,
    drawn: () => {},
    drawStart: () => {},
    drawCancel: () => {},
    stopTool: () => {},
    drag: true,
    zoom: true,
    scale: false,
    select: () => {},
    clear: () => {},
    mobile: false,
    mode: 'light',
  }
  #data: MapSpec | null = null
  /** The overview's frame held by a pointer, across renders. */
  readonly overviewDrag = new OverviewDrag()

  constructor(controller: ChartController) {
    this.#controller = controller
  }

  /** The Leaflet map, once the container has a size; a test looks at it. */
  get map(): L.Map | null {
    return this.#map
  }

  /**
   * `ref` callback for the container. The map is built by the `ResizeObserver`, not here: Lit
   * commits a `ref` while the node is in its template fragment (0 × 0), and Leaflet would write
   * `position: relative` over the stylesheet.
   */
  readonly attach = (element: Element | undefined): void => {
    if (element === this.#container) return
    this.destroy()
    if (!(element instanceof HTMLElement)) return
    this.#container = element
    // Leaflet measures only when told to, so a box change needs the observer too.
    this.#resize = new ResizeObserver(() => this.#onResize())
    this.#resize.observe(element)
    // A box that has its size already (a test without layout) does not wait for the observer.
    this.#onResize()
  }

  /** Applying synchronously is deliberate: a selection must land in the frame of its panel. */
  sync(data: MapSpec, options: LeafletSyncOptions): void {
    this.#data = data
    this.#options = options
    if (options.reveal) this.#pendingReveal = options.reveal
    if (this.#container && this.#map) this.#apply(data)
    else this.#onResize()
  }

  #onResize(): void {
    const container = this.#container
    if (!container || !container.clientWidth || !container.clientHeight) return
    if (this.#map) {
      // The paper's box can be measured before the media change reaches `print`: the view to
      // keep is still the screen's.
      if (this.#framed && !this.#screenView && matchMedia('print').matches) return this.print(true)
      this.#map.invalidateSize({ animate: false })
      this.#limits()
      // Whether the overview has room depends on the size.
      if (this.#options.overview) this.#controller.requestUpdate()
      return
    }
    if (this.#data) this.#apply(this.#data)
  }

  zoomIn(): void {
    this.#map?.zoomIn()
  }

  zoomOut(): void {
    this.#map?.zoomOut()
  }

  /** A wheel with its key: so many doublings around the pointer, fractional. */
  zoomBy(event: MouseEvent, doublings: number): void {
    const map = this.#map
    if (!map) return
    const zoom = Math.max(map.getMinZoom(), Math.min(map.getMaxZoom(), map.getZoom() + doublings))
    map.setZoomAround(map.mouseEventToContainerPoint(event), zoom, { animate: false })
  }

  /**
   * The scale bar: a round distance in metres (1, 2 or 5 times a power of ten), at most `room`
   * px wide, measured across the middle of the view, where Mercator's scale holds for what the
   * reader looks at.
   */
  scaleBar(room = 96): { width: number; metres: number } | null {
    const map = this.#map
    if (!map || !this.#framed) return null
    const y = map.getSize().y / 2
    const metres = map.distance(
      map.containerPointToLatLng([0, y]),
      map.containerPointToLatLng([room, y]),
    )
    if (!(metres > 0)) return null
    const step = 10 ** Math.floor(Math.log10(metres))
    const lead = metres / step
    const round = (lead >= 5 ? 5 : lead >= 2 ? 2 : 1) * step
    return { width: Math.round((room * round) / metres), metres: round }
  }

  /**
   * The overview's world, in the reference px the land is drawn in: the whole area, what is in
   * view and the land's paths, with the map's size and whether the whole area is in view.
   */
  overview(): {
    box: OverviewBox
    seen: OverviewBox
    land: string[]
    size: { width: number; height: number }
    whole: boolean
  } | null {
    const map = this.#map
    const area = this.#area
    if (!map || !area || !this.#framed) return null
    const size = map.getSize()
    const world = (corner: L.LatLng): L.Point => map.project(corner, this.#referenceZoom)
    const between = (a: L.Point, b: L.Point): OverviewBox => ({
      x: a.x,
      y: a.y,
      width: b.x - a.x,
      height: b.y - a.y,
    })
    const onScreen = between(
      map.latLngToContainerPoint(area.getNorthWest()),
      map.latLngToContainerPoint(area.getSouthEast()),
    )
    return {
      box: between(world(area.getNorthWest()), world(area.getSouthEast())),
      seen: between(
        world(map.containerPointToLatLng([0, 0])),
        world(map.containerPointToLatLng([size.x, size.y])),
      ),
      land: this.#land.map((shape) => shape.d),
      size: { width: size.x, height: size.y },
      // Zoomed all the way out the frame tells nothing, also where the area stands off centre.
      whole:
        map.getZoom() <= map.getMinZoom() + 0.01 ||
        wholeInView({ x: 0, y: 0, width: size.x, height: size.y }, onScreen),
    }
  }

  /** Centres the view on a point of the overview's world, at once. */
  goTo(centre: OverviewPoint): void {
    const map = this.#map
    if (!map || !this.#framed) return
    map.setView(map.unproject(L.point(centre.x, centre.y), this.#referenceZoom), map.getZoom(), {
      animate: false,
    })
  }

  /** The overview's frame follows a move between renders; the render at its end does the rest. */
  #followOverview(): void {
    const overview = this.#container?.parentElement?.querySelector<HTMLElement>('.lintje-overview')
    const frame = overview?.querySelector<HTMLElement>('.lintje-overview__frame')
    const world = frame ? this.overview() : null
    if (!frame || !world) return
    const size = overviewSize(world.box)
    const style = frameStyle(overviewMap(world.box, size), world.seen, size)
    for (const [name, value] of Object.entries(style)) frame.style.setProperty(name, value)
  }

  /**
   * On paper the box has another size, and Leaflet would keep the screen's pixels and cut the
   * rest off: the area the reader saw fills the paper's box instead, and returns afterwards.
   */
  print(printing: boolean): void {
    const map = this.#map
    if (!map || !this.#framed) return
    if (printing) {
      if (this.#screenView) return
      const seen = map.getBounds()
      this.#screenView = { centre: map.getCenter(), zoom: map.getZoom() }
      this.#resized(map)
      map.fitBounds(seen, { animate: false })
      return
    }
    const view = this.#screenView
    this.#screenView = null
    this.#resized(map)
    if (view) map.setView(view.centre, view.zoom, { animate: false })
  }

  /** A box of another size: Leaflet clamps the new limits to the old floor, so that goes first. */
  #resized(map: L.Map): void {
    map.invalidateSize({ animate: false })
    map.setMinZoom(PRINT_FLOOR)
    this.#limits()
  }

  home(): void {
    this.#controller.leafletView = null
    if (this.#map && this.#home) this.#map.fitBounds(this.#home, this.#homeFit())
  }

  /**
   * How the home is fitted: the whole area close to the edge beside the column of buttons, marks
   * with room and not too deep.
   */
  #homeFit(): L.FitBoundsOptions {
    if (this.#home === this.#area) {
      const [left, top, right, bottom] = this.#areaPadding()
      return { paddingTopLeft: [left, top], paddingBottomRight: [right, bottom] }
    }
    const [left, top, right, bottom] = this.#dataPadding()
    return {
      paddingTopLeft: [left, top],
      paddingBottomRight: [right, bottom],
      maxZoom: MAX_FIT_ZOOM,
    }
  }

  /**
   * Room around the marks, left, top, right and bottom: on the right the column of buttons
   * stands over the map, so the marks open beside it, not under it.
   */
  #dataPadding(): [number, number, number, number] {
    const [x, y] = DATA_PADDING
    return [x, y, Math.max(x, this.#buttonsCover()), y]
  }

  /**
   * The whole area close to the edge, beside the column of buttons on the right. On a narrow map
   * the column is too large a share to give up: the area keeps its zoom there, as the base map
   * and the shapes need it. Room the fit leaves over centres the area, as without the column, so
   * it moves no further toward the panel bottom left than the column asks.
   */
  #areaPadding(): [number, number, number, number] {
    const [x, y] = HOME_PADDING
    const map = this.#map
    const area = this.#area
    const cover = this.#buttonsCover()
    if (!map || !area || cover <= x || cover > map.getSize().x * AREA_COVER_SHARE) {
      return [x, y, x, y]
    }
    const zoom = map.getBoundsZoom(area, false, L.point(x + cover, 2 * y))
    const span = map.project(area.getNorthEast(), zoom).x - map.project(area.getSouthWest(), zoom).x
    const room = map.getSize().x - span
    return room / 2 >= cover ? [room / 2, y, room / 2, y] : [room - cover, y, cover, y]
  }

  /** How far the column of buttons reaches in from the map's right edge, with a margin. */
  #buttonsCover(): number {
    const container = this.#container
    const buttons = container?.parentElement?.querySelector('.lintje-map-chart__zoom')
    if (!container || !this.#map || !buttons) return 0
    const box = localBox(container)(buttons.getBoundingClientRect())
    const width = this.#map.getSize().x
    return box.right > box.left ? width - box.left + REVEAL_MARGIN : 0
  }

  destroy(): void {
    document.removeEventListener('keydown', this.#onEscape, true)
    this.#resize?.disconnect()
    this.#resize = null
    // Leaflet ends a zoom animation on a timer that `remove()` leaves standing, and that timer
    // reads the removed panes. Ended here, the view is the one zoomed to and the timer does nothing.
    const zooming = this.#map as unknown as AnimatedZoom | null
    if (zooming?._animatingZoom) zooming._onZoomTransitionEnd()
    this.#map?.remove()
    this.#map = null
    this.#tiles = null
    this.#attribution = null
    this.#group = null
    this.#focusGroup = null
    this.#hovered = null
    this.#draftGroup = null
    this.#draft = null
    this.#basemapKey = ''
    this.#frameKey = ''
    this.#pendingReveal = null
    this.#land = []
    this.#framed = false
    this.#container = null
  }

  #apply(data: MapSpec): void {
    const map = this.#ensureMap()
    // Leaflet's drag calls `preventDefault` on every touchmove, which would swallow the
    // page's scroll on a phone. Pinch, double tap and the tile's buttons still zoom.
    // A tool takes the pointer: dragging draws, and a double click closes a lasso.
    const drawing = this.#options.tool != null
    const { drag, zoom } = this.#options
    if (this.#options.mobile || drawing || !drag) map.dragging.disable()
    else map.dragging.enable()
    this.#syncDoubleClick(map)
    if (zoom) map.touchZoom.enable()
    else map.touchZoom.disable()
    this.#container?.classList.toggle('is-drawing', drawing)
    if (!drawing && this.#draft) this.#cancelDraft()
    // Drawing keeps the focus where it was, so Escape is heard on the document while a tool is on.
    if (drawing) document.addEventListener('keydown', this.#onEscape, true)
    else document.removeEventListener('keydown', this.#onEscape, true)
    this.#ensureFrame(map, data)
    const basemap = this.#basemapFor(data)
    if (basemap) this.#ensureTiles(map, basemap)
    else this.#dropTiles(map)
    this.#draw(map, data)
    const reveal = this.#pendingReveal
    this.#pendingReveal = null
    // A frame on: the selection panel the choice opens is drawn by then, and may cover the mark.
    if (reveal) requestAnimationFrame(() => this.#bringIntoView(reveal))
  }

  #ensureMap(): L.Map {
    if (this.#map) return this.#map
    const container = this.#container as HTMLElement
    const map = L.map(container, {
      zoomControl: false,
      // Leaflet's own wheel zoom is off: the map's area handles the wheel, with its key, so a
      // page scrolling past the map is not caught by it.
      scrollWheelZoom: false,
      // Fractional zoom, so `fitBounds` fills the tile instead of snapping to a whole zoom.
      zoomSnap: 0,
      // The credit is a condition of a basemap's tiles; without them there is nothing to credit.
      attributionControl: false,
      // The view stays over the map, as far as the zoom allows.
      maxBoundsViscosity: 1,
    })
    map.on('moveend zoomend viewreset', () => {
      this.#place()
      this.#remember()
      // The scale bar and the overview are the map's own markup: they follow a move with a render.
      if (this.#options.scale || this.#options.overview) this.#controller.requestUpdate()
    })
    map.on('zoomend', () => this.#bound())
    map.on('move', () => {
      if (this.#draft?.keyboard) this.#follow(this.#centre())
      this.#followOverview()
    })
    map.on('zoomanim', (event) => this.#glide((event as L.ZoomAnimEvent).zoom))
    // A click on a mark stops at the mark (`marks.ts`), or one gesture would select and clear.
    map.on('click', () => this.#options.clear())
    // A tool on: the pointer draws. Taken in the capture phase, before a mark or Leaflet sees it.
    container.addEventListener('pointerdown', (event) => this.#press(event), true)
    container.addEventListener('pointermove', (event) => this.#move(event), true)
    container.addEventListener('pointerup', (event) => this.#release(event), true)
    container.addEventListener('click', (event) => this.#swallow(event), true)
    container.addEventListener('dblclick', (event) => this.#closeLasso(event), true)
    container.addEventListener('keydown', (event) => this.#key(event))
    // A finger's double tap is counted here; Leaflet's double click is left to a mouse or pen.
    container.addEventListener('pointerdown', (event) => this.#tapDown(event), true)
    container.addEventListener('pointerup', (event) => this.#tapUp(event), true)
    container.addEventListener('pointercancel', (event) => this.#doubleTap.cancel(event), true)
    // A press the browser takes back (a scroll, a second finger) undoes what it began (2.5.2).
    container.addEventListener(
      'pointercancel',
      () => {
        if (this.#draft?.press) this.#cancelDraft()
      },
      true,
    )
    // The renderer's svg holds the drawing; Leaflet positions it in layer points and scales it
    // along with a zoom animation. It exists once the map has a view.
    L.svg({ padding: 0.5 }).addTo(map)
    this.#map = map
    return map
  }

  /** The design system's own group in the renderer's svg, once. */
  #ensureGroup(map: L.Map): SVGGElement | null {
    if (this.#group) return this.#group
    const svg = map.getPane('overlayPane')?.querySelector('svg')
    if (!svg) return null
    const group = document.createElementNS(SVG_NS, 'g')
    group.setAttribute('class', 'lintje-map-chart__data')
    group.addEventListener('focusin', (event) => {
      const mark = event.target as Element
      const moving = this.#reveal(mark)
      this.#lift()
      if (moving) this.#map?.once('moveend', () => this.#tipAt(mark))
      else this.#tipAt(mark)
    })
    group.addEventListener('focusout', () => {
      this.#lift(false)
      if (!this.#focusTip) return
      this.#focusTip = false
      this.#controller.hideTooltip()
    })
    group.addEventListener('pointerover', (event) => {
      this.#hovered = (event.target as Element).closest('.lintje-map-chart__polygon')
      this.#lift()
    })
    group.addEventListener('pointerout', () => {
      this.#hovered = null
      this.#lift()
    })
    group.addEventListener('keydown', (event) => {
      // A choice opens the selection panel, which may stand over the chosen mark.
      if (event.key !== 'Enter' && event.key !== ' ') return
      const mark = event.target as Element
      requestAnimationFrame(() => this.#reveal(mark))
    })
    svg.append(group)
    this.#group = group
    const focus = document.createElementNS(SVG_NS, 'g')
    focus.setAttribute('class', 'lintje-map-chart__focus')
    focus.setAttribute('aria-hidden', 'true')
    svg.append(focus)
    this.#focusGroup = focus
    const draft = document.createElementNS(SVG_NS, 'g')
    draft.setAttribute('class', 'lintje-map-chart__draft')
    svg.append(draft)
    this.#draftGroup = draft
    return group
  }

  /**
   * The keyboard's mark shows the tooltip a pointer would, at the middle of what shows of it,
   * once a reveal has panned it into view.
   */
  #tipAt(mark: Element): void {
    const data = this.#data
    const id = mark.getAttribute('data-mark-id')
    const anchor = this.#container?.closest('[data-tooltip-anchor]')
    if (!data || !id || !anchor || focusedElement() !== mark || !keyboardFocus(mark)) return
    const drawing = mapDrawings(data, this.#options.unit).find((each) =>
      each.values.some((value) => value.id === id),
    )
    const value = drawing?.values.find((each) => each.id === id)
    if (!drawing || !value) return
    const area = anchor.getBoundingClientRect()
    const rect = mark.getBoundingClientRect()
    const left = Math.max(rect.left, area.left)
    const right = Math.min(rect.right, area.right)
    const top = Math.max(rect.top, area.top)
    const bottom = Math.min(rect.bottom, area.bottom)
    this.#focusTip = true
    const scale = screenScale(anchor)
    this.#controller.showTooltipAt(
      ((left + right) / 2 - area.left) / scale,
      ((top + bottom) / 2 - area.top) / scale,
      markTip(drawing, value),
      undefined,
      (bottom - top) / 2 / scale,
    )
  }

  /**
   * The geometry and the home: the bounds the view keeps to, what it opens on, and a fresh
   * projection at the zoom it opens on, so a mark at street level is placed as finely as one in
   * a country. Opening on the data, other marks frame the map anew.
   */
  #ensureFrame(map: L.Map, data: MapSpec): void {
    const geo = data.geo ?? 'world'
    const marks = data.fit === 'data' ? dataBounds(mapDrawings(data, this.#options.unit)) : null
    const key = `${geo}|${marks?.toBBoxString() ?? ''}`
    if (key === this.#frameKey) return
    this.#frameKey = key
    this.#area = boundsOf(GEOS[geo] ?? GEOS.world)
    this.#home = marks ?? this.#area
    this.#framed = false
    this.#frame()
    this.#referenceZoom = map.getZoom()
    this.#land = landOf(GEOS[geo] ?? GEOS.world, this.#project)
  }

  /** The opening view, once per geometry; the container has a size, or `fitBounds` zooms deepest. */
  #frame(): void {
    const map = this.#map
    if (this.#framed || !map || !this.#home) return
    this.#framed = true
    // A view kept from another frame has nowhere to go. Read before the limits, whose clamp of
    // the zoom is remembered as a view of this frame.
    const kept =
      this.#controller.leafletView?.frame === this.#frameKey ? this.#controller.leafletView : null
    this.#limits()
    if (kept) map.setView([kept.lat, kept.lon], kept.zoom, { animate: false })
    else map.fitBounds(this.#home, { ...this.#homeFit(), animate: false })
    this.#bound()
  }

  /** The zoom the home opens at: room on each side, as `fitBounds` leaves it. */
  #fitZoom(map: L.Map, home: L.LatLngBounds): number {
    const [left, top, right, bottom] = this.#dataPadding()
    return map.getBoundsZoom(home, false, L.point(left + right, top + bottom))
  }

  /** Out no further than the whole area, in three doublings past the home. */
  #limits(): void {
    const map = this.#map
    if (!map || !this.#area || !this.#home) return
    // `getBoundsZoom` keeps to the limits that stand: they go first, or a new home is measured
    // against the ceiling of the last.
    map.setMaxZoom(MAX_FIT_ZOOM + MAX_DOUBLINGS)
    map.setMinZoom(PRINT_FLOOR)
    const whole = map.getBoundsZoom(this.#area, false, L.point(HOME_PADDING))
    const [left, top, right, bottom] = this.#areaPadding()
    const areaHome = map.getBoundsZoom(this.#area, false, L.point(left + right, top + bottom))
    // One floor for both fits: a map that opens on its marks zooms out as far as one on its area.
    const min = Math.min(whole, areaHome)
    const home =
      this.#home === this.#area ? areaHome : Math.min(MAX_FIT_ZOOM, this.#fitZoom(map, this.#home))
    const max = Math.max(min, home) + MAX_DOUBLINGS
    // A limit that cuts the zoom sets it with a glide, a frame later: past the new view.
    const zoom = map.getZoom()
    if (zoom < min || zoom > max)
      map.setZoom(Math.min(max, Math.max(min, zoom)), { animate: false })
    map.setMinZoom(min)
    map.setMaxZoom(max)
    this.#bound()
  }

  /**
   * The view's middle stays over the area: its bounds grown by half the view on every side, at
   * this zoom. The area's own bounds would leave a wide tile almost no room to pan sideways.
   */
  #bound(): void {
    const map = this.#map
    if (!map || !this.#area) return
    const zoom = map.getZoom()
    if (!Number.isFinite(zoom)) return
    const half = map.getSize().divideBy(2)
    const northWest = map.project(this.#area.getNorthWest(), zoom).subtract(half)
    const southEast = map.project(this.#area.getSouthEast(), zoom).add(half)
    map.setMaxBounds(L.latLngBounds(map.unproject(northWest, zoom), map.unproject(southEast, zoom)))
  }

  #remember(): void {
    const map = this.#map
    if (!map || !this.#framed) return
    const centre = map.getCenter()
    this.#controller.leafletView = {
      lat: centre.lat,
      lon: centre.lng,
      zoom: map.getZoom(),
      frame: this.#frameKey,
    }
  }

  readonly #project: Project = (lon, lat) => {
    const point = (this.#map as L.Map).project([lat, lon], this.#referenceZoom)
    return [point.x, point.y]
  }

  /** The basemap the mode asks for: in dark `basemapDark`, when there is one beside `basemap`. */
  #basemapFor(data: MapSpec): WmsBasemap | undefined {
    if (!data.basemap) return undefined
    return this.#options.mode === 'dark' ? (data.basemapDark ?? data.basemap) : data.basemap
  }

  #ensureTiles(map: L.Map, basemap: WmsBasemap): void {
    // The key is the whole basemap, so a switch of mode without a dark one keeps the same tiles.
    const key = [
      basemap.url,
      basemap.layers,
      basemap.format,
      basemap.version,
      basemap.transparent,
      basemap.attribution,
    ].join('|')
    if (this.#tiles && key === this.#basemapKey) return
    if (this.#tiles) map.removeLayer(this.#tiles)
    this.#basemapKey = key
    this.#attribution ??= L.control.attribution({ prefix: LEAFLET_PREFIX }).addTo(map)
    this.#tiles = L.tileLayer.wms(basemap.url, {
      layers: basemap.layers,
      format: basemap.format ?? 'image/png',
      // 1.3.0 asks for `CRS=EPSG:3857`, not the 1.1.1 `SRS=`.
      version: basemap.version ?? '1.3.0',
      transparent: basemap.transparent ?? false,
      attribution: basemap.attribution,
      // One world, not a row of them: the repeat reads as data.
      noWrap: true,
      // A WMS draws at any scale: its tiles go as deep as the map does, past Leaflet's 18.
      maxZoom: MAX_FIT_ZOOM + MAX_DOUBLINGS,
    })
    this.#tiles.addTo(map)
  }

  #dropTiles(map: L.Map): void {
    if (this.#tiles) map.removeLayer(this.#tiles)
    this.#tiles = null
    this.#basemapKey = ''
    this.#attribution?.remove()
    this.#attribution = null
  }

  /** The drawings the legend has not switched off. */
  #visibleDrawings(data: MapSpec): MapDrawing[] {
    const { unit, hiddenLayers, hidden: hiddenSeries } = this.#options
    return shownDrawings(mapDrawings(data, unit), hiddenLayers, hiddenSeries)
  }

  /** The drawing, over again on every sync; Lit touches only what changed. */
  #draw(map: L.Map, data: MapSpec): void {
    const group = this.#ensureGroup(map)
    if (!group) return
    render(
      renderData(
        this.#land,
        mapDrawings(data, this.#options.unit),
        {
          id: this.#controller.id,
          active: this.#options.active,
          controller: this.#controller,
          select: this.#options.select,
          project: this.#project,
          tiled: Boolean(this.#basemapFor(data)),
          hidden: new Set(this.#options.hidden),
          hiddenLayers: new Set(this.#options.hiddenLayers),
          chosen: new Set(this.#options.chosen),
        },
        this.#options.area,
      ),
      group,
    )
    // An area chose: what it did not choose steps back, as while it was drawn. Something is
    // chosen, a mark or an area: the flows not chosen step back.
    group.classList.toggle('is-area', this.#options.area != null)
    group.classList.toggle(
      'is-selection',
      this.#options.area != null || this.#options.active != null,
    )
    this.#lift()
    this.#place(map)
  }

  /**
   * The marks that stand out, copied over the whole drawing: svg paints in document order, and
   * moving a mark itself would lose its focus and its place in the Tab order. The chosen areas
   * and the one under the pointer are copied as their outline, so a neighbour drawn after them
   * does not cover half of it; the mark the keyboard focused whole, for its ring, on top. After a
   * click there is no ring to lift. `focus` false: the focus is leaving the drawing.
   */
  #lift(focus = true): void {
    const group = this.#group
    const layer = this.#focusGroup
    if (!group || !layer) return
    let focused: Element | null = null
    try {
      focused = focus ? (group.getRootNode() as Document | ShadowRoot).activeElement : null
    } catch {
      // happy-dom's `ShadowRoot.activeElement` throws while a focus event is being dispatched.
    }
    if (
      !focused ||
      !group.contains(focused) ||
      !focused.hasAttribute('data-mark-id') ||
      !keyboardFocus(focused)
    )
      focused = null
    const chosen = [
      ...group.querySelectorAll('.lintje-map-chart__polygon.is-selected:not(.is-off)'),
    ].filter((area) => area !== focused)
    // Beside a chosen area the rest steps back, and the pointer lifts nothing out of it.
    const hovered = group.classList.contains('is-area') ? null : this.#hovered
    const pointed =
      hovered && group.contains(hovered) && hovered !== focused && !chosen.includes(hovered)
        ? [hovered]
        : []
    layer.replaceChildren(
      ...chosen.map((area) => this.#copyOf(area)),
      ...pointed.map((area) => this.#copyOf(area, 'is-hovered')),
      ...(focused ? [this.#copyOf(focused, 'is-focused')] : []),
    )
  }

  /** A mark as a drawing only: no button, no stop, nothing a reader hears; `state` says why. */
  #copyOf(mark: Element, state?: string): Element {
    const copy = mark.cloneNode(true) as Element
    for (const name of [
      'data-mark-id',
      'role',
      'tabindex',
      'aria-pressed',
      'aria-label',
      'aria-hidden',
    ])
      copy.removeAttribute(name)
    if (state) copy.classList.add(state)
    // A strict Content-Security-Policy drops a cloned style attribute; the CSSOM carries it over.
    const targets = [copy, ...copy.querySelectorAll('*')]
    ;[mark, ...mark.querySelectorAll('*')].forEach((source, n) => {
      if (source instanceof SVGElement && source.style.length)
        (targets[n] as SVGElement).style.cssText = source.style.cssText
    })
    return copy
  }

  /**
   * Puts the drawing where the view is: a layer point is the reference pixel scaled to the zoom,
   * less the pixel origin. A symbol keeps its pixel size by scaling back; so does the hatch.
   */
  #place(map = this.#map): void {
    const group = this.#group
    if (!map || !group) return
    const scale = map.getZoomScale(map.getZoom(), this.#referenceZoom)
    const origin = map.getPixelOrigin()
    const transform = `translate(${-origin.x} ${-origin.y}) scale(${scale})`
    group.setAttribute('transform', transform)
    this.#focusGroup?.setAttribute('transform', transform)
    this.#draftGroup?.setAttribute('transform', transform)
    const inverse = 1 / scale
    for (const symbol of this.#symbols()) {
      symbol.style.transitionTimingFunction = ''
      symbol.style.transform = symbolTransform(symbol, symbolScale(symbol, scale))
    }
    group
      .querySelector('.lintje-map-chart__hatch')
      ?.setAttribute('patternTransform', `rotate(45) scale(${inverse})`)
  }

  /**
   * A zoom animation is Leaflet scaling the svg over a quarter second; a symbol scales back along
   * the reciprocal of that curve, so its size holds through the animation instead of jumping at
   * its end. Position is in the group's own units and needs no move.
   */
  #glide(zoom: number): void {
    const map = this.#map
    const group = this.#group
    if (!map || !group) return
    const ratio = map.getZoomScale(zoom, map.getZoom())
    const target = map.getZoomScale(zoom, this.#referenceZoom)
    const easing = reciprocalEasing(ratio)
    for (const symbol of this.#symbols()) {
      symbol.style.transitionTimingFunction = easing
      symbol.style.transform = symbolTransform(symbol, symbolScale(symbol, target))
    }
  }

  /* --- Drawing an area --------------------------------------------------- */

  #lonLat(event: MouseEvent): [number, number] {
    const at = (this.#map as L.Map).mouseEventToLatLng(event)
    return [at.lng, at.lat]
  }

  /**
   * A press with a tool on starts an area, or, between clicks, adds to it: a drag draws the whole
   * area in one stroke; clicks set a lasso's corners one by one, a circle's middle and then its
   * edge, or a rectangle's two corners, for a pointer that does not drag (WCAG 2.5.7).
   */
  #press(event: PointerEvent): void {
    const tool = this.#options.tool
    if (!tool || !this.#map || event.button !== 0) return
    event.stopPropagation()
    event.preventDefault()
    const point = this.#lonLat(event)
    const draft = this.#draft
    if (!draft) {
      this.#draft = {
        area:
          tool === 'circle'
            ? { kind: 'circle', centre: point, radiusKm: 0 }
            : { kind: 'lasso', ring: [point] },
        corner: tool === 'rect' ? point : null,
        press: { x: event.clientX, y: event.clientY },
        dragged: false,
        keyboard: false,
      }
      this.#options.drawStart()
    } else {
      draft.press = { x: event.clientX, y: event.clientY }
      draft.dragged = false
    }
    ;(event.target as Element).setPointerCapture?.(event.pointerId)
    this.#renderDraft()
  }

  #move(event: PointerEvent): void {
    const draft = this.#draft
    if (!draft || !this.#map) return
    event.stopPropagation()
    const point = this.#lonLat(event)
    const { area, press } = draft
    if (press && !draft.dragged) {
      if (Math.abs(event.clientX - press.x) + Math.abs(event.clientY - press.y) < DRAG_SLACK) return
      draft.dragged = true
    }
    if (area.kind === 'circle')
      area.radiusKm = Math.min(distanceKm(area.centre, point), poleReach(area.centre))
    else if (draft.corner) area.ring = rectRing(draft.corner, point)
    else if (press) area.ring.push(point)
    else this.#renderDraft(point)
    if (area.kind === 'circle' || draft.corner || press) this.#renderDraft()
  }

  #release(event: PointerEvent): void {
    const draft = this.#draft
    if (!draft) return
    event.stopPropagation()
    const { area, dragged } = draft
    draft.press = null
    if (dragged) return this.#finish()
    // A click: the circle's edge after its middle, a rectangle's second corner, or a lasso's
    // next corner, or its close.
    if (area.kind === 'circle') {
      if (area.radiusKm > 0) this.#finish()
      return
    }
    const point = this.#lonLat(event)
    if (draft.corner) {
      if (this.#notSame(draft.corner, point)) {
        area.ring = rectRing(draft.corner, point)
        this.#finish()
      }
      return
    }
    if (area.ring.length > 2 && this.#nearFirst(this.#map!.mouseEventToContainerPoint(event)))
      return this.#finish()
    if (area.ring.length > 1 || this.#notSame(area.ring[0], point)) area.ring.push(point)
    this.#renderDraft()
  }

  #notSame(a: [number, number], b: [number, number]): boolean {
    return a[0] !== b[0] || a[1] !== b[1]
  }

  /** Whether a point on the container is close enough to a lasso's first corner to close it. */
  #nearFirst(at: L.Point): boolean {
    const map = this.#map as L.Map
    const area = this.#draft?.area
    if (area?.kind !== 'lasso') return false
    const [lon, lat] = area.ring[0]
    return map.latLngToContainerPoint([lat, lon]).distanceTo(at) <= CLOSE_PX
  }

  /** The middle of the view, where the keyboard sets its points. */
  #centre(): [number, number] {
    const centre = (this.#map as L.Map).getCenter()
    return [centre.lng, centre.lat]
  }

  /**
   * Enter or space on the map with a tool on sets a point at the middle of the view, as a click
   * there would; the arrow keys pan the map under it (WCAG 2.1.1). A lasso closes with Enter on
   * its first corner.
   */
  #key(event: KeyboardEvent): void {
    const tool = this.#options.tool
    const map = this.#map
    if (!tool || !map || event.target !== this.#container) return
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    event.stopPropagation()
    const point = this.#centre()
    const draft = this.#draft
    if (!draft) {
      this.#draft = {
        area:
          tool === 'circle'
            ? { kind: 'circle', centre: point, radiusKm: 0 }
            : { kind: 'lasso', ring: [point] },
        corner: tool === 'rect' ? point : null,
        press: null,
        dragged: false,
        keyboard: true,
      }
      this.#options.drawStart()
      this.#renderDraft()
      return
    }
    const { area } = draft
    if (area.kind === 'circle') {
      this.#follow(point)
      if (area.radiusKm > 0) this.#finish()
      return
    }
    if (draft.corner) {
      if (!this.#notSame(draft.corner, point)) return
      area.ring = rectRing(draft.corner, point)
      return this.#finish()
    }
    if (area.ring.length > 2 && this.#nearFirst(map.latLngToContainerPoint(map.getCenter())))
      return this.#finish()
    if (this.#notSame(area.ring.at(-1)!, point)) area.ring.push(point)
    this.#renderDraft()
  }

  /** The area being drawn runs on to a point the pointer or the view's middle has not set yet. */
  #follow(point: [number, number]): void {
    const draft = this.#draft
    if (!draft) return
    const { area } = draft
    if (area.kind === 'circle')
      area.radiusKm = Math.min(distanceKm(area.centre, point), poleReach(area.centre))
    else if (draft.corner) area.ring = rectRing(draft.corner, point)
    else return this.#renderDraft(point)
    this.#renderDraft()
  }

  /** Leaflet's double-click zoom, for the input that pressed last; a finger has its own. */
  #syncDoubleClick(map: L.Map): void {
    if (this.#zoomsOnDoubleTap() && !this.#touch) map.doubleClickZoom.enable()
    else map.doubleClickZoom.disable()
  }

  #zoomsOnDoubleTap(): boolean {
    return this.#options.tool == null && this.#options.zoom
  }

  #tapDown(event: PointerEvent): void {
    this.#touch = event.pointerType === 'touch'
    if (this.#map) this.#syncDoubleClick(this.#map)
    this.#doubleTap.down(event)
  }

  #tapUp(event: PointerEvent): void {
    const map = this.#map
    if (!this.#doubleTap.up(event) || !map || !this.#zoomsOnDoubleTap()) return
    map.setZoomAround(
      map.mouseEventToContainerPoint(event),
      map.getZoom() + (map.options.zoomDelta ?? 1),
    )
  }

  /** With a tool on, the click that ends a press is the drawing's, not a mark's or the map's. */
  #swallow(event: MouseEvent): void {
    if (this.#options.tool) event.stopPropagation()
  }

  #closeLasso(event: MouseEvent): void {
    if (!this.#options.tool) return
    event.stopPropagation()
    event.preventDefault()
    const area = this.#draft?.area
    if (area?.kind === 'lasso' && area.ring.length > 2) this.#finish()
  }

  #finish(): void {
    const area = this.#draft?.area
    this.#clearDraft()
    if (!area) return
    // A ring of fewer than three corners, a flat rectangle or a circle without a radius chooses
    // nothing: the area that stood comes back.
    const drawn =
      area.kind === 'lasso' ? area.ring.length > 2 && !flatRing(area.ring) : area.radiusKm > 0
    if (drawn) this.#options.drawn(area)
    else this.#options.drawCancel()
  }

  /**
   * Escape stops what is being drawn, and otherwise the tool: heard on the document, as drawing
   * leaves the focus where it was, but only while the focus is in the map or nowhere and no
   * dialog stands over it. An Escape elsewhere is not the map's.
   */
  readonly #onEscape = (event: KeyboardEvent): void => {
    const map = this.#controller.element ?? this.#container
    if (!isFreshEscape(event) || !this.#options.tool || !map) return
    const focused = focusedElement()
    const nowhere = !focused || focused === document.body || focused === document.documentElement
    if (!(nowhere || standsIn(focused, map)) || !ownsEscape(map)) return
    event.stopPropagation()
    answerEscape(event)
    if (this.#draft) this.#cancelDraft()
    else this.#options.stopTool()
  }

  /** What is being drawn is undone: the area that stood before it comes back, and nothing is sent. */
  #cancelDraft(): void {
    const drawing = this.#draft != null
    this.#clearDraft()
    if (drawing) this.#options.drawCancel()
  }

  #clearDraft(): void {
    this.#draft = null
    if (this.#draftGroup) render(nothingTemplate, this.#draftGroup)
    cancelAnimationFrame(this.#previewFrame)
    this.#preview(null)
  }

  /** The symbols of the drawing and of the area being drawn: what keeps its size in pixels. */
  #symbols(): SVGGElement[] {
    return [this.#group, this.#focusGroup, this.#draftGroup].flatMap((group) =>
      group ? [...group.querySelectorAll<SVGGElement>('.lintje-map-chart__symbol')] : [],
    )
  }

  /** The area while it is drawn; a lasso between clicks runs on to the pointer. */
  #renderDraft(pointer?: [number, number]): void {
    const draft = this.#draft
    if (!draft || !this.#draftGroup) return
    const area: MapArea =
      pointer && draft.area.kind === 'lasso'
        ? { kind: 'lasso', ring: [...draft.area.ring, pointer] }
        : draft.area
    render(renderRegion(area, this.#project, true), this.#draftGroup)
    this.#place()
    this.#schedulePreview(area)
  }

  #previewFrame = 0

  /** What the area would choose, lit while it is drawn; once a frame, as a drag moves often. */
  #schedulePreview(area: MapArea | null): void {
    cancelAnimationFrame(this.#previewFrame)
    this.#previewFrame = requestAnimationFrame(() => this.#preview(area))
  }

  #preview(area: MapArea | null): void {
    const group = this.#group
    const data = this.#data
    if (!group || !data) return
    const usable =
      area &&
      (area.kind === 'lasso' ? area.ring.length > 2 : area.radiusKm > 0) &&
      this.#draft != null
    const ids = new Set(usable ? idsInArea(area, this.#visibleDrawings(data), data.geo) : [])
    for (const mark of group.querySelectorAll('[data-mark-id]'))
      mark.classList.toggle('is-preview', ids.has(mark.getAttribute('data-mark-id')!))
    group.classList.toggle('is-previewing', usable === true)
    // The lifted outlines step back with the rest while an area is drawn.
    this.#focusGroup?.classList.toggle('is-previewing', usable === true)
  }

  /**
   * Pans the keyboard's mark into the view, clear of the overlays (WCAG 2.4.11): a mark off the
   * view would still be a Tab stop. Whether the view now glides, so what stands at the mark waits.
   */
  #reveal(element: Element): boolean {
    const map = this.#map
    const container = this.#container
    if (!map || !container || !keyboardFocus(element)) return false
    return this.#panClear(localBox(container)(element.getBoundingClientRect()))
  }

  /**
   * A mark the host chose, from a list beside the map, say: when it is not clear in view, it
   * pans to the middle, where what lies around it shows too. The focus stays where it is. Its
   * box comes from its place, not from the screen, so it is found also before it has drawn in.
   */
  #bringIntoView(id: string): void {
    const map = this.#map
    const container = this.#container
    const data = this.#data
    if (!map || !container || !data || !this.#framed) return
    const value = mapDrawings(data, this.#options.unit)
      .flatMap((drawing) => drawing.values)
      .find((each) => each.id === id)
    if (!value) return
    const corners: L.LatLngTuple[] =
      value.polygon && value.polygon.length > 2
        ? value.polygon.map(([lon, lat]) => [lat, lon])
        : value.lon != null && value.lat != null
          ? [[value.lat, value.lon]]
          : []
    if (!corners.length) return
    const points = corners.map((corner) => map.latLngToContainerPoint(corner))
    const reach = corners.length === 1 ? POINT_REACH : 0
    const box: Box = {
      left: Math.min(...points.map((point) => point.x)) - reach,
      right: Math.max(...points.map((point) => point.x)) + reach,
      top: Math.min(...points.map((point) => point.y)) - reach,
      bottom: Math.max(...points.map((point) => point.y)) + reach,
    }
    const { size, view, overlays } = this.#room()
    const shift = clearance(box, view, overlays, REVEAL_MARGIN)
    if (shift && !shift[0] && !shift[1]) return
    map.panBy([(box.left + box.right) / 2 - size.x / 2, (box.top + box.bottom) / 2 - size.y / 2], {
      animate: !prefersReducedMotion(),
    })
  }

  /** The view in the map's own px, and the overlays that stand over it. */
  #room(): { size: L.Point; view: Box; overlays: Box[] } {
    const map = this.#map as L.Map
    const container = this.#container as HTMLElement
    const size = map.getSize()
    const overlays = container.parentElement
      ? overlayBoxes(container.parentElement).map(localBox(container))
      : []
    return { size, view: { left: 0, top: 0, right: size.x, bottom: size.y }, overlays }
  }

  /**
   * Pans the least that puts `box`, in the map's own px, in view and clear of the overlays; a
   * box larger than the room between them moves only when nothing of it shows, to the middle.
   * True while the pan glides.
   */
  #panClear(box: Box): boolean {
    const map = this.#map as L.Map
    const { size, view, overlays } = this.#room()
    const animate = !prefersReducedMotion()
    const shift = clearance(box, view, overlays, REVEAL_MARGIN)
    if (shift) {
      if (!shift[0] && !shift[1]) return false
      map.panBy([-shift[0], -shift[1]], { animate })
      return animate
    }
    // Larger than the room between the overlays: only a mark nothing of shows moves, to the middle.
    if (!hidden(box, view, overlays)) return false
    map.panBy([(box.left + box.right) / 2 - size.x / 2, (box.top + box.bottom) / 2 - size.y / 2], {
      animate,
    })
    return animate
  }
}
