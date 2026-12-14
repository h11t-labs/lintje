/** How the rows of a folded list come and go: each grows or shrinks at its own place. */
import { durationMs } from '../../../core/motion'

/** The height of `.lintje-checkbox-group__gap` with its margins. */
export const GAP_HEIGHT = 19
const MOTION = 'lintje-fold'
const isDots = (row: HTMLElement): boolean => row.matches('.lintje-checkbox-group__gap')

/** Puts rows on the move back at their full height. */
export function stopRows(rows: Iterable<HTMLElement>): void {
  for (const row of rows)
    for (const motion of row.getAnimations()) if (motion.id === MOTION) motion.cancel()
}

/**
 * Grows `moving` in from nothing, or shrinks it away with `away`; `rows` is every row that stands,
 * with the dots between them. A run with a row after it leaves exactly one set of dots: those
 * before that row, else those the run starts with, else its first row starts or ends at their
 * height, so nothing jumps. Resolves with what lets go of the rows, once they stand or one of them
 * is stopped: at once under reduced motion.
 */
export async function moveRows(
  rows: HTMLElement[],
  moving: ReadonlySet<HTMLElement>,
  away = false,
): Promise<() => void> {
  const list = rows[0]
  const duration = list ? durationMs(list, '--dur-collapse') : 0
  if (!list || !(duration > 0)) return () => {}
  const easing = getComputedStyle(list).getPropertyValue('--ease-in-motion').trim() || 'linear'
  // Turned around halfway: the heights are those of the rows at rest.
  stopRows(moving)
  const heights = rows.map((row) => row.getBoundingClientRect().height)
  const motions = rows.flatMap((row, index) => {
    if (!moving.has(row)) return []
    const next = rows.slice(index).find((other) => !moving.has(other))
    const first = index > 0 && !moving.has(rows[index - 1]!)
    const dots = first && next !== undefined && !isDots(next)
    if (isDots(row)) {
      if (dots) return []
      const gone = { marginBlock: '0px', borderBlockStartWidth: '0px', opacity: 0 }
      return row.animate([gone], { id: MOTION, duration, easing, fill: 'forwards' })
    }
    const folded = { height: `${dots ? GAP_HEIGHT : 0}px`, opacity: 0, overflow: 'clip' }
    const whole = { height: `${heights[index]}px`, opacity: 1, overflow: 'clip' }
    return row.animate(away ? [whole, folded] : [folded, whole], {
      id: MOTION,
      duration,
      easing,
      fill: away ? 'forwards' : 'none',
    })
  })
  await Promise.all(motions.map((motion) => motion.finished)).catch(() => {})
  return () => motions.forEach((motion) => motion.cancel())
}
