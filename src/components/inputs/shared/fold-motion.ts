/** How the rows of a folded list come and go: each grows or shrinks at its own place. */
import { durationMs } from '../../../core/motion'

/** The height of `.lintje-checkbox-group__gap` with its margins. */
export const GAP_HEIGHT = 19
const MOTION = 'lintje-fold'

/**
 * Grows `moving` in from nothing, or shrinks it away with `away`; `rows` is the whole list, with
 * no dots drawn. A run of rows with a row after it starts or ends at the height of the dots that
 * stand there folded, so nothing jumps. Resolves with what lets go of the rows, once they stand:
 * at once under reduced motion.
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
  for (const row of moving)
    for (const motion of row.getAnimations()) if (motion.id === MOTION) motion.cancel()
  const last = rows.reduce((at, row, index) => (moving.has(row) ? at : index), -1)
  const heights = rows.map((row) => row.getBoundingClientRect().height)
  const motions = rows.flatMap((row, index) => {
    if (!moving.has(row)) return []
    const dots = index < last && index > 0 && !moving.has(rows[index - 1]!)
    const folded = { height: `${dots ? GAP_HEIGHT : 0}px`, opacity: 0, overflow: 'clip' }
    const whole = { height: `${heights[index]}px`, opacity: 1, overflow: 'clip' }
    return row.animate(away ? [whole, folded] : [folded, whole], {
      id: MOTION,
      duration,
      easing,
      fill: away ? 'forwards' : 'none',
    })
  })
  await Promise.allSettled(motions.map((motion) => motion.finished))
  return () => motions.forEach((motion) => motion.cancel())
}
