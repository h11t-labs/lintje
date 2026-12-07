/**
 * Where a floating box stands against its anchor, in viewport pixels: below or above at a fixed
 * gap, flipped when the room is too small and the other side has more, never past the viewport.
 * Shared by the popover, the tooltip, the toggletip, the multiselect and the date range.
 */

export type Placement =
  | 'bottom-start'
  | 'bottom-end'
  | 'top-start'
  | 'top-end'
  | 'top-center'
  | 'bottom-center'
  | 'left-center'
  | 'left-start'
  | 'right-start'

/** `bottom` is set instead of `top` when the box stands above the anchor. */
export interface Place {
  top: number | null
  bottom: number | null
  left: number
  /** The room on the side the box stands: its `max-height`. */
  space: number
}

export interface Rect {
  top: number
  bottom: number
  left: number
  right: number
  width: number
}

export const EDGE = 8
const MIN_SPACE = 180

export function place(
  anchor: Rect,
  box: { width: number; height: number },
  view: { width: number; height: number },
  placement: Placement = 'bottom-start',
  gap: number = 6,
): Place {
  // Beside the anchor on its right, level with its top, when there is room: a submenu beside
  // its row. Without the room, on its left.
  if (placement === 'right-start') {
    const left = anchor.right + gap
    if (left + box.width <= view.width - EDGE) return beside(anchor.top, left, box, view)
    placement = 'left-start'
  }
  // Beside the anchor, on its left, when there is room: level with it, or level with its top.
  // Without the room, above it, or under it ending at its right edge.
  if (placement === 'left-center' || placement === 'left-start') {
    const left = anchor.left - gap - box.width
    if (left >= EDGE) {
      const top =
        placement === 'left-start' ? anchor.top : (anchor.top + anchor.bottom) / 2 - box.height / 2
      return beside(top, left, box, view)
    }
    placement = placement === 'left-start' ? 'bottom-end' : 'top-center'
  }
  const below = view.height - anchor.bottom - gap - EDGE
  const above = anchor.top - gap - EDGE
  const need = Math.min(box.height || MIN_SPACE, MIN_SPACE)
  const wantsTop = placement.startsWith('top')
  const onTop = wantsTop ? !(above < need && below > above) : below < need && above > below

  let left = anchor.left
  if (placement.endsWith('-end')) left = anchor.right - box.width
  if (placement.endsWith('-center')) left = anchor.left + anchor.width / 2 - box.width / 2
  // Kept off the viewport's edge, but never further from it than the anchor itself stands: a
  // panel on the foot of a rail at the edge is flush with the rail.
  left = Math.max(Math.min(EDGE, anchor.left), Math.min(left, view.width - box.width - EDGE))

  return {
    top: onTop ? null : anchor.bottom + gap,
    bottom: onTop ? view.height - anchor.top + gap : null,
    left: Math.round(left),
    space: Math.max(0, onTop ? above : below),
  }
}

/** Beside the anchor: kept inside the viewport's height, with all of it as room. */
function beside(
  top: number,
  left: number,
  box: { height: number },
  view: { height: number },
): Place {
  return {
    top: Math.round(Math.max(EDGE, Math.min(top, view.height - box.height - EDGE))),
    bottom: null,
    left: Math.round(left),
    space: Math.max(0, view.height - 2 * EDGE),
  }
}

export function samePlace(a: Place | null, b: Place | null): boolean {
  if (!a || !b) return a === b
  return a.top === b.top && a.bottom === b.bottom && a.left === b.left && a.space === b.space
}

/** The viewport size; `window.innerWidth` is zero in a test document. */
export function viewport(): { width: number; height: number } {
  return {
    width: window.innerWidth || document.documentElement.clientWidth || 1024,
    height: window.innerHeight || document.documentElement.clientHeight || 768,
  }
}

/**
 * Writes the place onto its box through the CSSOM, as a strict `style-src` allows. Measured after
 * a render, it never goes through a reactive property: that would draw the element twice.
 */
export function stand(box: HTMLElement, spot: Place): void {
  const px = (value: number | null): string => (value === null ? '' : `${value}px`)
  box.style.setProperty('top', px(spot.top))
  box.style.setProperty('bottom', px(spot.bottom))
  box.style.setProperty('left', px(spot.left))
}
