/**
 * The overview bottom right of a drawing the reader zooms and pans, shared by `<lintje-graph>`
 * and `<lintje-map>` (`overview.css`): the box, the frame for what is in view, a press that goes
 * there, the frame to drag, and the rule for when it has room. The element fills it: the graph
 * with dots, the map with the outline of its area. Both speak in their own world units, of which
 * the overview only needs the whole box and the box in view.
 */
import { html, nothing, type TemplateResult } from 'lit'
import { styleProps } from '../../core/style-props'

export interface OverviewBox {
  x: number
  y: number
  width: number
  height: number
}

export interface OverviewPoint {
  x: number
  y: number
}

/** Where the world lands in the overview: `overview = world · scale + (x, y)`. */
export interface OverviewMap {
  scale: number
  x: number
  y: number
}

/** The overview is this high; it is as wide as the area, up to the graph's 180 px. */
export const OVERVIEW_HEIGHT = 100
export const OVERVIEW_MAX_WIDTH = 180
/** The room inside the box round what it shows. */
const PAD = 8
/** The inset of the overview, and of the button column and the panel, from the area's edge. */
const INSET = 8
/** What stays free between the buttons above and the overview, and beside the panel. */
const ABOVE = 16
const BESIDE = 8
/** The width of the overview's border (`overview.css`). */
const EDGE = 1

/** The scale and offset that put the whole box in the middle of an overview of `size`. */
export function overviewMap(
  box: OverviewBox,
  size: { width: number; height: number },
): OverviewMap {
  const scale = Math.min((size.width - 2 * PAD) / box.width, (size.height - 2 * PAD) / box.height)
  return {
    scale,
    x: (size.width - box.width * scale) / 2 - box.x * scale,
    y: (size.height - box.height * scale) / 2 - box.y * scale,
  }
}

/** The overview of an area of this shape: 100 px high, as wide as the shape asks, up to 180. */
export function overviewSize(box: OverviewBox): { width: number; height: number } {
  const width = Math.round(2 * PAD + ((OVERVIEW_HEIGHT - 2 * PAD) * box.width) / box.height)
  return { width: Math.min(OVERVIEW_MAX_WIDTH, width), height: OVERVIEW_HEIGHT }
}

/** Whether the whole box is in view, with a pixel to spare for rounding. */
export function wholeInView(seen: OverviewBox, box: OverviewBox): boolean {
  return (
    box.x >= seen.x - 1 &&
    box.y >= seen.y - 1 &&
    box.x + box.width <= seen.x + seen.width + 1 &&
    box.y + box.height <= seen.y + seen.height + 1
  )
}

/** What stands round the overview's place, in px of the area. */
export interface OverviewRoom {
  area: { width: number; height: number }
  /** The lowest edge of the buttons top right, from the top, with all of them shown. */
  buttons: number
  /** How far the overview's bottom edge stands from the area's, over the scale and the credit. */
  below: number
  /** The width kept free bottom left for a selection panel, from the left edge; 0 without one. */
  panel: number
}

/**
 * Whether the overview fits free of the buttons above it and the panel beside it. It depends on
 * the size of the area and which buttons it has, never on what is chosen, so a choice never makes
 * it appear or go. Without the room it is not there: it has one place and moves nowhere else.
 */
export function overviewFits(size: { width: number; height: number }, room: OverviewRoom): boolean {
  const left = room.area.width - INSET - size.width
  const top = room.area.height - room.below - size.height
  return top >= room.buttons + ABOVE && left >= (room.panel ? room.panel + BESIDE : INSET)
}

/** A pointer that holds the frame, and where in the frame it took it. */
export class OverviewDrag {
  #held: { offset: OverviewPoint; id: number } | null = null

  /** A press outside the frame goes there at once; inside, the frame is taken where it is. */
  down(
    event: PointerEvent,
    map: OverviewMap,
    seen: OverviewBox,
    go: (centre: OverviewPoint) => void,
  ): void {
    if (event.button !== 0) return
    const at = worldPoint(event, map)
    const centre = { x: seen.x + seen.width / 2, y: seen.y + seen.height / 2 }
    const inside =
      Math.abs(at.x - centre.x) <= seen.width / 2 && Math.abs(at.y - centre.y) <= seen.height / 2
    this.#held = {
      offset: inside ? { x: at.x - centre.x, y: at.y - centre.y } : { x: 0, y: 0 },
      id: event.pointerId,
    }
    ;(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId)
    if (!inside) go(at)
  }

  move(event: PointerEvent, map: OverviewMap, go: (centre: OverviewPoint) => void): void {
    const held = this.#held
    if (!held || held.id !== event.pointerId) return
    const at = worldPoint(event, map)
    go({ x: at.x - held.offset.x, y: at.y - held.offset.y })
  }

  up(): void {
    this.#held = null
  }
}

/** A point of the overview as a point of the world. */
function worldPoint(event: PointerEvent, map: OverviewMap): OverviewPoint {
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  return {
    x: (event.clientX - box.left - map.x) / map.scale,
    y: (event.clientY - box.top - map.y) / map.scale,
  }
}

/**
 * The frame's place in the overview, for the template and for a move between renders. With the
 * overview's `size` it stays inside the box: a view wider than the drawing puts its sides on the
 * box's edge, where `overflow: hidden` would otherwise cut them off.
 */
export function frameStyle(
  map: OverviewMap,
  seen: OverviewBox,
  size?: { width: number; height: number },
): Record<string, string> {
  let left = map.x + seen.x * map.scale
  let top = map.y + seen.y * map.scale
  let right = left + seen.width * map.scale
  let bottom = top + seen.height * map.scale
  if (size) {
    // The frame stands inside the box's border.
    left = Math.max(0, left)
    top = Math.max(0, top)
    right = Math.min(size.width - 2 * EDGE, right)
    bottom = Math.min(size.height - 2 * EDGE, bottom)
  }
  const round = (value: number) => `${Math.round(value)}px`
  return {
    left: round(left),
    top: round(top),
    width: round(Math.max(0, right - left)),
    height: round(Math.max(0, bottom - top)),
  }
}

export interface OverviewOptions {
  box: OverviewBox
  seen: OverviewBox
  size: { width: number; height: number }
  drag: OverviewDrag
  /** Centres the view on a point of the world. */
  go: (centre: OverviewPoint) => void
  /** What the overview shows of the world, drawn with its map. */
  content: (map: OverviewMap) => unknown
  /** The element's own class beside the block's, for its place and its selectors. */
  className?: string
}

/** Not a Tab stop and `aria-hidden`: the keyboard already pans, zooms and resets. */
export function renderOverview(options: OverviewOptions): TemplateResult {
  const { box, seen, size, drag, go } = options
  const map = overviewMap(box, size)
  return html`<div class="lintje-overview ${options.className ?? ''}"
    aria-hidden="true"
    ${styleProps({ width: `${size.width}px`, height: `${size.height}px` })}
    @pointerdown=${(event: PointerEvent) => drag.down(event, map, seen, go)}
    @pointermove=${(event: PointerEvent) => drag.move(event, map, go)}
    @pointerup=${() => drag.up()}
    @pointercancel=${() => drag.up()}>
    ${options.content(map) ?? nothing}
    <span class="lintje-overview__frame" ${styleProps(frameStyle(map, seen, size))}></span>
  </div>`
}
