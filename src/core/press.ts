/**
 * Whether a pointer is down anywhere on the page. Something that moves when a field lets go waits
 * for the release, so what was pressed does not move away under the pointer.
 */

// Each ends a press. A press can also end without a `pointerup`: a context menu, a drag, the
// native popup of a select; a key means the reader moved on.
const RELEASES = ['pointerup', 'pointercancel', 'contextmenu', 'dragstart', 'dragend', 'keydown']
/** Draws what waits anyway after this long, should a release never arrive. */
const SAFETY_MS = 1000
let pressed = false
let tracking = false
let waiting: (() => void)[] = []
let safety: ReturnType<typeof setTimeout> | undefined

function release(): void {
  pressed = false
  clearTimeout(safety)
  safety = undefined
  const runs = waiting
  waiting = []
  // After the click the release makes.
  if (runs.length) setTimeout(() => runs.forEach((run) => run()))
}

/** Starts listening; call it before the first press that matters, such as in a constructor. */
export function trackPresses(): void {
  if (tracking || typeof window === 'undefined') return
  tracking = true
  window.addEventListener('pointerdown', () => (pressed = true), true)
  for (const type of RELEASES) window.addEventListener(type, release, true)
  // The window losing focus ends the press; a field's own blur reaches it only in capture.
  window.addEventListener('blur', (event) => event.target === window && release())
}

/** Runs `run` now, or once the pointer that is down is released: after the click it makes. */
export function afterPress(run: () => void): void {
  if (!pressed) return run()
  waiting.push(run)
  safety ??= setTimeout(release, SAFETY_MS)
}
