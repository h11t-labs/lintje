/**
 * Two taps of one finger in quick succession, counted from pointer events. Safari on iOS sends
 * no `dblclick` for a touch on an element whose `touch-action` leaves the zoom to the page, and
 * reports its clicks as `mouse`, so Leaflet's own double-tap fallback never fires there. Pointer
 * events do say `touch`, in every browser.
 */

/** The most time between the two taps, and the longest a tap may last. */
const WINDOW_MS = 300
/** How far a finger may move during a tap, in CSS pixels. */
const SLOP_PX = 10
/** How far apart the two taps may land. */
const DISTANCE_PX = 40

interface Tap {
  x: number
  y: number
  time: number
}

export class DoubleTap {
  /** Fingers down on the surface, by pointer id, with where and when each came down. */
  readonly #down = new Map<number, Tap>()
  /** A second finger turns the gesture into a pinch: none of its fingers count as a tap. */
  #pinch = false
  #last: Tap | null = null

  down(event: PointerEvent): void {
    if (event.pointerType !== 'touch') return
    // The first finger of a new touch: a finger whose release never reached the map is gone.
    if (event.isPrimary) {
      this.#down.clear()
      this.#pinch = false
    }
    this.#down.set(event.pointerId, { x: event.clientX, y: event.clientY, time: event.timeStamp })
    if (this.#down.size > 1) this.#pinch = true
  }

  /** A pointer let go: answers whether it ends a double tap. */
  up(event: PointerEvent): boolean {
    const start = this.#down.get(event.pointerId)
    if (!start) return false
    this.#down.delete(event.pointerId)
    const pinch = this.#pinch
    if (this.#down.size === 0) this.#pinch = false
    const tap = { x: event.clientX, y: event.clientY, time: event.timeStamp }
    if (pinch || event.timeStamp - start.time > WINDOW_MS || distance(start, tap) > SLOP_PX) {
      this.#last = null
      return false
    }
    const last = this.#last
    if (last && tap.time - last.time <= WINDOW_MS && distance(last, tap) <= DISTANCE_PX) {
      this.#last = null
      return true
    }
    this.#last = tap
    return false
  }

  /** The browser took the finger back, for a scroll or a pinch: no tap. */
  cancel(event: PointerEvent): void {
    this.#down.delete(event.pointerId)
    if (this.#down.size === 0) this.#pinch = false
    this.#last = null
  }
}

function distance(a: Tap, b: Tap): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}
