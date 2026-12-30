/**
 * The state a chart needs between renders; the charts themselves are render functions.
 * The host (a Lit element) creates one controller per chart and passes it in `ChartOptions`.
 */
import type { TextFont } from '../../../../core/format'
import { lengthPx } from '../../../../core/length'
import { FrameResizeObserver } from '../../frame-resize-observer'
import { DEFAULT_PLOT_AREA, type PlotArea } from './scale'
// Type-only, so the module cycle (leaflet.ts needs this file) is erased at build.
import type { LeafletSurface } from '../map-chart/leaflet'
import type { ChartSelection } from './mark-select'
import type { SeriesKey } from './series-shapes'
import type { KeyMark } from './axes'
import type { MapArea, MapTool } from './types'
import { uniqueId } from '../../../../core/id'
import { answerEscape, isFreshEscape } from '../../../../core/escape'

/** What every `render*` takes besides its data. */
export interface ChartOptions {
  /** The state this chart keeps between renders. One per chart. */
  controller: ChartController
  /** The chart's `<desc>`: a readable summary, the accessible alternative. Required. */
  description: string
  /** Phone representation (below 768 px). The host decides, by media query. */
  mobile?: boolean
  /** Fixed px height, instead of the `--chart-h-main` / `--chart-h-small` token. */
  height?: number
  /** A plot area of your own, instead of the measured one. */
  plotArea?: PlotArea
  /** Drawn in the expand modal: takes the modal body's height and a looser layout. */
  expanded?: boolean
  /** Cross-drill: the chosen mark's id. The chart keeps no selection of its own. */
  selectedId?: string | null
  /**
   * The host keeps a selection (cross-drill): a mark with a `href` chooses, a toggle. Without it
   * the mark goes to its `href`, a link, also when the host cancels the event to route itself.
   * Default: whether `selectedId` is given.
   */
  choosing?: boolean
  /**
   * A mark that carries a `href` was activated; `newTab` for a modifier or middle click. Without
   * this the marks stay inert.
   */
  onSelect?: (mark: ChartSelection, newTab?: boolean) => void
  /** The selection was undone (chosen mark again, or Escape); the id travels for focus. */
  onClear?: (previousId: string) => void
}

/** The plot area a chart draws in: default margins, the chart's overrides, the measured size. */
export function chartArea(options: ChartOptions, margins: Partial<PlotArea> = {}): PlotArea {
  if (options.plotArea) return options.plotArea
  return {
    ...DEFAULT_PLOT_AREA,
    ...margins,
    width: options.controller.width,
    height: options.controller.height,
  }
}

export interface TooltipRow {
  label: string
  value: string
  /** The swatch; a row without one is a plain figure. */
  color?: string
  /** A line above the row, which sums up the rows before it: a total. */
  divider?: boolean
  /** The series' shape instead of a square swatch, as its legend draws it. */
  symbol?: SeriesKey
  /**
   * Instead of a square swatch, as its legend draws it: a line, plain or dashed (a norm), or
   * dotted (a forecast); an open square for a forecast bar, a translucent one for a histogram's
   * translucent set; a dumbbell's ring or dot.
   */
  marker?: 'line' | 'dashed' | 'dotted' | 'open' | 'translucent' | KeyMark
  /** A quieter line under the row before it, such as a forecast's margin. */
  note?: boolean
  /** One of what the row above holds, such as a part "Overig" folded: indented under it. */
  part?: boolean
  /** A muted word after the value, such as "buiten de as". */
  aside?: string
}
export interface TooltipContent {
  /** A line above the title, in the muted text: what the title is part of. */
  kicker?: string
  title: string
  /** A word after the title in the muted colour, such as "raming". */
  note?: string
  rows: TooltipRow[]
  /** The events at this category, under the values: their number and text. */
  events?: { number: number; label: string }[]
}
export interface TooltipState {
  x: number
  y: number
  content: TooltipContent
  /** `left` stands the tooltip left of `x`, for a mark whose right side carries its label. */
  side?: 'left'
  /** Where the tooltip ends when it does not fit right of `x`; centred when it fits neither. */
  flip?: number
  /** Half the mark's height: centred, the tooltip then stands clear of it, under or over it. */
  reach?: number
}

/** What the chart asks the controller to watch; set by the chart, not by the host. */
export interface MeasureSpec {
  /** Follow the element's width with a `ResizeObserver` (every axis chart). */
  width?: boolean
  /** Fixed height in px, or a token read on the element itself, e.g. '--chart-h-main'. */
  height?: number | string
  /** The token is the height of the whole chart: legend, axis title and border come off it. */
  fit?: boolean
}

/**
 * How long the pointer's tooltip waits before it follows the pointer to another mark or goes:
 * on its way to the tooltip the pointer may cross a neighbour (WCAG 1.4.13).
 */
export const POINTER_GRACE = 200
/**
 * How much a transform on an ancestor scales `element` on the screen, 1 without one: what the
 * screen measures, divided by it, is in the element's own pixels. `offsetWidth` is rounded, so a
 * ratio within a percent of 1 is a fractional width, not a scale.
 */
export function screenScale(element: Element): number {
  const layout = element instanceof HTMLElement ? element.offsetWidth : 0
  const screen = element.getBoundingClientRect().width
  const scale = layout > 0 && screen > 0 ? screen / layout : 1
  return Math.abs(scale - 1) < 0.01 ? 1 : scale
}

/** How far past the tooltip's near edge a move still counts as heading for it: a hand wobbles. */
const HEADING_SLACK = 16

export interface ClientPoint {
  x: number
  y: number
}

/**
 * Whether a move from `from` to `to` heads for `box`: `to` lies in the triangle between `from`
 * and the side of the box that faces it, or in the box itself.
 */
export function headingFor(
  from: ClientPoint,
  to: ClientPoint,
  box: { left: number; top: number; right: number; bottom: number },
): boolean {
  const inside = (p: ClientPoint) =>
    p.x >= box.left && p.x <= box.right && p.y >= box.top && p.y <= box.bottom
  if (inside(to) || inside(from)) return true
  const s = HEADING_SLACK
  let a: ClientPoint
  let b: ClientPoint
  if (from.x < box.left) {
    a = { x: box.left, y: box.top - s }
    b = { x: box.left, y: box.bottom + s }
  } else if (from.x > box.right) {
    a = { x: box.right, y: box.top - s }
    b = { x: box.right, y: box.bottom + s }
  } else if (from.y < box.top) {
    a = { x: box.left - s, y: box.top }
    b = { x: box.right + s, y: box.top }
  } else {
    a = { x: box.left - s, y: box.bottom }
    b = { x: box.right + s, y: box.bottom }
  }
  const side = (p: ClientPoint, q: ClientPoint, r: ClientPoint) =>
    (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x)
  const d1 = side(from, a, to)
  const d2 = side(a, b, to)
  const d3 = side(b, from, to)
  const negative = d1 < 0 || d2 < 0 || d3 < 0
  const positive = d1 > 0 || d2 > 0 || d3 > 0
  return !(negative && positive)
}

/** Share of the element — or of the viewport, for an element taller than that — that must show. */
const VISIBLE_SHARE = 0.35
/** However much a chart carries around its drawing, the drawing keeps this. */
const MIN_DRAWING = 120
const STEPS = Array.from({ length: 21 }, (_, i) => i / 20)

export class ChartController {
  /** Stable per chart: `<desc>` and the hatch pattern are addressed by it. */
  readonly id = uniqueId('lintje-chart')

  /* Measurement ----------------------------------------------------------- */

  width = DEFAULT_PLOT_AREA.width
  height = DEFAULT_PLOT_AREA.height
  inView = false

  /* Interaction ----------------------------------------------------------- */

  tooltip: TooltipState | null = null
  /** The category under the pointer or the keyboard; `null` for none. */
  hoverIndex: number | null = null
  /** What the keyboard's tooltip says, for the chart's status region; empty otherwise. */
  status = ''
  /** Where the next arrow key starts while no category is shown: the place before new data. */
  keyFrom: number | null = null
  hiddenSeries: string[] = []
  /** The categories whose bar the last drawing left without its name under the axis. */
  thinnedLabels: string[] = []
  /** The series the reader points at or focuses in the legend; `null` for none. */
  emphasis: string | null = null
  /** The layers of a stacked map switched off in its legend, by their `key`. */
  hiddenLayers: string[] = []
  /** The parts a treemap on a phone shows opened, by their id. */
  openParts: string[] = []
  /** The chosen heatmap cell by its names: another width turns the grid, other data moves it. */
  selectedCell: { row: string; column: string } | null = null
  /** What a wheel without its modifier shows, until its timer clears it. */
  mapHint: string | null = null
  mapHintTimer: ReturnType<typeof setTimeout> | null = null
  mapSelection: string | null = null
  /** The drawing tool that is on: a pointer on the map then draws instead of panning. */
  mapTool: MapTool | null = null
  /** The tool the map's one select button shows: the last one used, until a shape is chosen. */
  mapLastTool: MapTool | null = null
  /** The keyboard's focus is in the map: the drawing hint speaks of the keys. */
  mapKeyboard = false
  /** The menu of tools stands open, and which row takes the focus once it has drawn. */
  mapMenuOpen = false
  mapMenuFocus: 'first' | 'last' | 'checked' | null = null
  /** A legend of more than three layers is unfolded. */
  mapLegendOpen = false
  /** The area that chose marks, and the last one the host sent, compared as JSON. */
  mapArea: MapArea | null = null
  /** The area that steps aside while a new one is drawn, to come back if that one is undone. */
  mapAreaAside: MapArea | null = null
  hostArea: string | undefined = undefined
  // The last `selectedId` the host sent: the map adopts a new one but owns its selection in
  // between, or the host's value would win every render and a click could never clear it.
  hostSelection: string | null | undefined = undefined
  /** What the map's live region says about a drawn area: emptied, and filled a frame later. */
  mapSaid = ''
  private mapSayFrame = 0
  /** The map's surface, created on the first render; `detach()` destroys it. */
  leaflet: LeafletSurface | null = null
  /**
   * Centre and zoom of the Leaflet map. `detach()` keeps it so a re-attach does not reset; `frame`
   * is the geometry and data it was seen on, so other data opens on its own home.
   */
  leafletView: { lat: number; lon: number; zoom: number; frame: string } | null = null

  /** What the pointer's tooltip stands for (a category, a mark); `undefined` for the keyboard's. */
  private pointerKey: unknown = undefined
  private pointerTimer: ReturnType<typeof setTimeout> | null = null
  /** The key `pointerTimer` waits to show; `undefined` while it waits for nothing or to hide. */
  private pendingKey: unknown = undefined
  /** Where the pointer was at its last move over a mark, in client coordinates. */
  private pointerAt: ClientPoint | null = null
  /** Lifts the mark the tooltip stands for, to bring the lift back from a neighbour. */
  private pointerLift: (() => void) | null = null
  private readonly notify: () => void
  /** The data last drawn, and as JSON once its reference changed. */
  private drawn: unknown = undefined
  private drawnJson = ''
  /** The chart's box, once attached; the map finds its own buttons in it. */
  element: HTMLElement | null = null
  private measuring: MeasureSpec = {}
  private resizeObserver: FrameResizeObserver | null = null
  private intersectionObserver: IntersectionObserver | null = null
  private emptyBoxObserver: ResizeObserver | null = null

  constructor(requestUpdate: () => void) {
    this.notify = requestUpdate
  }

  requestUpdate(): void {
    this.notify()
  }

  /**
   * An axis label as this chart draws it, read from one (or from a hidden one before the first):
   * the reader's default font and letter and word spacing reach every measurement. The tokens
   * sit on the element's `:host`, not the document, so the family is read from the element.
   */
  get font(): TextFont {
    const element = this.element
    const family = element ? getComputedStyle(element).getPropertyValue('--font-ui') : ''
    // Without the tokens the chart's own styles are not there either: nothing is drawn as designed.
    if (!element || !family) return { family }
    const drawn = element.querySelector('.lintje-chart__axis-label')
    const probe = drawn ? null : document.createElement('span')
    if (probe) {
      probe.className = 'lintje-chart__axis-label'
      probe.hidden = true
      element.append(probe)
    }
    const style = getComputedStyle(drawn ?? probe!)
    const size = parseFloat(style.fontSize) || 12
    const font = {
      family,
      scale: size / 12,
      letterSpacing: (parseFloat(style.letterSpacing) || 0) / size,
      wordSpacing: (parseFloat(style.wordSpacing) || 0) / size,
    }
    probe?.remove()
    return font
  }

  /**
   * What to measure; applied by `attach` once the element exists. A spec that changes under a
   * standing chart is read here, since Lit calls a stable `ref` only when the element changes.
   */
  measure(spec: MeasureSpec): void {
    const same =
      spec.width === this.measuring.width &&
      spec.height === this.measuring.height &&
      spec.fit === this.measuring.fit
    this.measuring = spec
    if (same || !this.element) return
    this.read()
    this.watchSize(this.element)
  }

  /**
   * `ref` callback for the chart's outermost element; a bound property, so lit keeps it.
   * The viewBox is set 1:1 to the measured pixels so text is not squeezed in a narrow tile.
   */
  readonly attach = (element: Element | undefined): void => {
    if (element === this.element) return
    // Not `detach()`: the Leaflet surface follows its own container, and dropping it here made
    // the next render build a second map, which took the focus from a mark.
    this.unwatch()
    if (!(element instanceof HTMLElement)) return
    this.element = element

    // Measured in the first frame: a paint at the default width springs back and mistimes the intro.
    this.read()
    this.watchSize(element)
    this.watchVisibility(element)
  }

  private watchSize(element: HTMLElement): void {
    if (!this.measuring.width) {
      this.resizeObserver?.disconnect()
      this.resizeObserver = null
      return
    }
    if (this.resizeObserver) return
    this.resizeObserver = new FrameResizeObserver(() => {
      const { width, height } = this
      this.read()
      // The height token can change without a size change (the modal sets it after layout).
      if (this.width !== width || this.height !== height) this.requestUpdate()
    })
    this.resizeObserver.observe(element)
  }

  /** Stop observing; the host calls it when the chart leaves the DOM for good. */
  detach(): void {
    this.unwatch()
    this.clearPointerTimer()
    if (typeof cancelAnimationFrame !== 'undefined') cancelAnimationFrame(this.mapSayFrame)
    if (this.mapHintTimer) clearTimeout(this.mapHintTimer)
    this.mapHintTimer = null
    this.leaflet?.destroy()
    this.leaflet = null
  }

  private unwatch(): void {
    this.unwatchEscape()
    this.resizeObserver?.disconnect()
    this.intersectionObserver?.disconnect()
    this.unwatchEmptyBox()
    this.resizeObserver = null
    this.intersectionObserver = null
    this.element = null
  }

  /**
   * Called with the data before each drawing. New data closes the tooltip and empties the
   * status, which speak of the old data; the place stays as the keyboard's starting point.
   */
  follow(data: unknown): void {
    if (data === this.drawn) return
    const first = this.drawn === undefined
    const json = JSON.stringify(data) ?? ''
    this.drawn = data
    if (first || json === this.drawnJson) {
      this.drawnJson = json
      return
    }
    this.drawnJson = json
    this.keyFrom = this.hoverIndex ?? this.keyFrom
    this.hoverIndex = null
    this.status = ''
    this.tooltip = null
    this.clearPointerTimer()
    this.pointerKey = undefined
    this.unwatchEscape()
  }

  /* Tooltip --------------------------------------------------------------- */

  /**
   * The pointer on a mark without a keyboard place of its own (a map's mark, a heatmap's cell):
   * the tooltip stands at the middle of what shows of the mark, not at the pointer, relative to
   * the `data-tooltip-anchor`. `from` is the mark when it is not the event's `currentTarget`.
   */
  showTooltip(event: MouseEvent, content: TooltipContent, from?: Element): void {
    const target = from ?? event.currentTarget
    if (!(target instanceof Element)) return
    const anchor = target.closest('[data-tooltip-anchor]')
    if (!anchor) return
    this.pointTo(
      target,
      () => {
        const area = anchor.getBoundingClientRect()
        const box = target.getBoundingClientRect()
        const scale = screenScale(anchor)
        const top = Math.max(box.top, area.top)
        const bottom = Math.min(box.bottom, area.bottom)
        this.showTooltipAt(
          ((Math.max(box.left, area.left) + Math.min(box.right, area.right)) / 2 - area.left) /
            scale,
          ((top + bottom) / 2 - area.top) / scale,
          content,
          undefined,
          (bottom - top) / 2 / scale,
        )
      },
      { x: event.clientX, y: event.clientY },
    )
  }

  /**
   * The pointer is on the mark or category `key`, at `at`; `show` stands its tooltip and `lift`
   * only lifts it. The same key changes nothing; another shows at once, unless the pointer heads
   * for the tooltip: then only the lift follows, and the tooltip waits `POINTER_GRACE`, so the
   * pointer can cross a neighbour on its way there and the tooltip under the pointer keeps it.
   * Without `at` it always waits.
   */
  pointTo(key: unknown, show: () => void, at?: ClientPoint, lift?: () => void): void {
    const from = this.pointerAt
    this.pointerAt = at ?? null
    if (this.tooltip && key === this.pointerKey) {
      if (this.pendingKey !== undefined) lift?.()
      this.clearPointerTimer()
      return
    }
    const waits =
      this.tooltip !== null && this.pointerKey !== undefined && this.headingForTooltip(from, at)
    // Every move over the mark calls again: restarting the wait would never let it run out.
    if (waits && this.pointerTimer && key === this.pendingKey) return
    this.clearPointerTimer()
    const go = () => {
      this.pointerTimer = null
      this.pendingKey = undefined
      show()
      this.pointerKey = key
      this.pointerLift = lift ?? null
    }
    if (waits) {
      this.pendingKey = key
      this.pointerTimer = setTimeout(go, POINTER_GRACE)
      lift?.()
    } else go()
  }

  private headingForTooltip(from: ClientPoint | null, to: ClientPoint | undefined): boolean {
    const tooltip = this.element?.querySelector('.lintje-chart-tooltip')
    if (!from || !to || !tooltip) return true
    const box = tooltip.getBoundingClientRect()
    // Not laid out: where it stands is unknown, so it waits.
    if (box.width === 0 || box.height === 0) return true
    return headingFor(from, to, box)
  }

  /** The pointer left the marks: the tooltip goes after `POINTER_GRACE`, unless it reaches it. */
  pointerLeft(): void {
    this.liftBack()
    this.clearPointerTimer()
    if (!this.tooltip || this.pointerKey === undefined) return
    this.pointerTimer = setTimeout(() => {
      this.pointerTimer = null
      this.hoverAt(null)
    }, POINTER_GRACE)
  }

  /** The pointer is on the tooltip: it stays, and goes once the pointer leaves it too. */
  enterTooltip(): void {
    this.liftBack()
    this.clearPointerTimer()
  }

  /** A neighbour lifted on the way to the tooltip hands the lift back to the tooltip's mark. */
  private liftBack(): void {
    if (this.pendingKey !== undefined) this.pointerLift?.()
  }

  /**
   * The category the pointer or the keyboard lifts. From one category to the next the lift
   * jumps: its motion would trail the pointer. Only lifting from none moves.
   */
  liftAt(index: number | null): void {
    if (index === this.hoverIndex) return
    const jumps = index != null && this.hoverIndex != null
    this.element?.toggleAttribute('data-lift-jumps', jumps)
    this.hoverIndex = index
  }

  leaveTooltip(): void {
    this.pointerLeft()
  }

  private clearPointerTimer(): void {
    if (this.pointerTimer) clearTimeout(this.pointerTimer)
    this.pointerTimer = null
    this.pendingKey = undefined
  }

  /** The tooltip at a place relative to the `data-tooltip-anchor`: the keyboard's way in. */
  /** `place`: `left` stands it left of `x`; a number is where it ends when it does not fit right. */
  showTooltipAt(
    x: number,
    y: number,
    content: TooltipContent,
    place?: 'left' | number,
    reach?: number,
  ): void {
    this.pointerKey = undefined
    this.tooltip = {
      x,
      y,
      content,
      side: place === 'left' ? 'left' : undefined,
      flip: typeof place === 'number' ? place : undefined,
      reach,
    }
    this.watchEscape()
    this.requestUpdate()
  }

  hideTooltip(): void {
    this.clearPointerTimer()
    this.pointerKey = undefined
    if (!this.tooltip) return
    this.tooltip = null
    this.unwatchEscape()
    this.requestUpdate()
  }

  /** No category under the pointer or the keyboard: the tooltip goes at once. */
  hoverAt(index: number | null): void {
    this.liftAt(index)
    this.clearPointerTimer()
    this.pointerKey = undefined
    this.tooltip = null
    this.unwatchEscape()
    this.requestUpdate()
  }

  /**
   * Escape on the chart hides its tooltip, and only then is it the chart's: a second Escape
   * goes on to a selection or an enclosing modal. Returns whether it hid one.
   */
  dismiss(event: KeyboardEvent): boolean {
    if (!isFreshEscape(event) || !this.tooltip) return false
    event.stopPropagation()
    answerEscape(event)
    this.hideTooltip()
    return true
  }

  /*
   * A tooltip under a resting pointer is dismissed with Escape wherever the focus is (WCAG
   * 1.4.13), so the window is listened to while one shows, before anything else hears the key.
   * That Escape is the tooltip's: a window around it sees it prevented and stays open. One from
   * inside the chart is left to the chart's own `dismiss`.
   */
  private readonly onWindowKey = (event: KeyboardEvent): void => {
    if (!isFreshEscape(event) || !this.tooltip) return
    // A chart that left the page shows no tooltip, so the key is not its.
    if (!this.element?.isConnected || event.composedPath().includes(this.element)) return
    answerEscape(event)
    this.hideTooltip()
  }

  private watching = false

  private watchEscape(): void {
    if (this.watching || typeof window === 'undefined') return
    this.watching = true
    window.addEventListener('keydown', this.onWindowKey, true)
  }

  private unwatchEscape(): void {
    if (!this.watching) return
    this.watching = false
    window.removeEventListener('keydown', this.onWindowKey, true)
  }

  /**
   * The chart's status region says what a choice on the drawing did, emptied first and filled a
   * frame later, so the same sentence twice is heard twice (`LiveMessage`).
   */
  sayStatus(text: string): void {
    cancelAnimationFrame(this.mapSayFrame)
    this.status = ''
    this.requestUpdate()
    this.mapSayFrame = requestAnimationFrame(() => {
      this.status = text
      this.requestUpdate()
    })
  }

  /** The map says a sentence in its live region, also the same one twice (`LiveMessage`). */
  sayOnMap(text: string): void {
    cancelAnimationFrame(this.mapSayFrame)
    this.mapSaid = ''
    this.requestUpdate()
    this.mapSayFrame = requestAnimationFrame(() => {
      this.mapSaid = text
      this.requestUpdate()
    })
  }

  toggleLayer(key: string): void {
    this.hiddenLayers = this.hiddenLayers.includes(key)
      ? this.hiddenLayers.filter((x) => x !== key)
      : [...this.hiddenLayers, key]
    this.requestUpdate()
  }

  toggleOpen(id: string): void {
    this.openParts = this.openParts.includes(id)
      ? this.openParts.filter((x) => x !== id)
      : [...this.openParts, id]
    this.requestUpdate()
  }

  emphasise(label: string | null): void {
    if (this.emphasis === label) return
    this.emphasis = label
    this.requestUpdate()
  }

  toggleSeries(label: string): void {
    this.hiddenSeries = this.hiddenSeries.includes(label)
      ? this.hiddenSeries.filter((x) => x !== label)
      : [...this.hiddenSeries, label]
    this.requestUpdate()
  }

  /* --- internals --------------------------------------------------------- */

  private read(): void {
    const element = this.element
    if (!element) return
    if (this.measuring.width) {
      // The layout's width, not the screen's: a transform on an ancestor scales the drawing too.
      this.width = Math.max(
        160,
        Math.round(element.getBoundingClientRect().width / screenScale(element)),
      )
    }
    const height = this.measuring.height
    if (typeof height === 'number') this.height = height
    else if (typeof height === 'string') {
      // Read on the element, not :root, so a local override (the modal's) is picked up.
      const value = Math.round(lengthPx(element, height, 0))
      if (value)
        this.height = this.measuring.fit ? Math.max(MIN_DRAWING, value - this.extras()) : value
    }
  }

  /**
   * What the chart draws around its drawing (legend, axis title, border).
   * Settles in one extra pass: the first read measures 0, the ResizeObserver then finds the
   * real number, and the next render leaves the element token-high.
   */
  private extras(): number {
    const element = this.element
    if (!element) return 0
    const around = element.getBoundingClientRect().height / screenScale(element) - this.height
    return around > 0 ? Math.ceil(around) : 0
  }

  /** `inView` gates the animations in chart.css; once only, and at once without the observer. */
  private watchVisibility(element: HTMLElement): void {
    if (this.inView) return
    if (typeof IntersectionObserver === 'undefined') {
      this.enter()
      return
    }
    this.intersectionObserver = new IntersectionObserver(
      ([entry]) => {
        // A chart without a size is not seen, though the observer counts a box of no area as
        // wholly inside: one folded away in a tile on a phone would draw in unseen.
        const { width, height } = entry.boundingClientRect
        if (width === 0 || height === 0) {
          this.watchEmptyBox(element)
          return
        }
        if (!entry.isIntersecting) return
        const viewport = entry.rootBounds?.height ?? window.innerHeight
        if (
          entry.intersectionRatio >= VISIBLE_SHARE ||
          entry.intersectionRect.height >= viewport * VISIBLE_SHARE
        ) {
          this.enter()
        }
      },
      { threshold: STEPS },
    )
    this.intersectionObserver.observe(element)
  }

  /**
   * A box that gets its size while it stays in view crosses no threshold, so the observer
   * sends nothing new; observing again makes it report the box as it now stands.
   */
  private watchEmptyBox(element: HTMLElement): void {
    if (this.emptyBoxObserver || typeof ResizeObserver === 'undefined') return
    this.emptyBoxObserver = new ResizeObserver(() => {
      const { width, height } = element.getBoundingClientRect()
      if (width === 0 || height === 0) return
      this.unwatchEmptyBox()
      this.intersectionObserver?.unobserve(element)
      this.intersectionObserver?.observe(element)
    })
    this.emptyBoxObserver.observe(element)
  }

  private unwatchEmptyBox(): void {
    this.emptyBoxObserver?.disconnect()
    this.emptyBoxObserver = null
  }

  private enter(): void {
    this.intersectionObserver?.disconnect()
    this.intersectionObserver = null
    this.unwatchEmptyBox()
    if (this.inView) return
    this.inView = true
    this.requestUpdate()
  }
}
