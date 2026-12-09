/**
 * Waits `count` animation frames, then a macrotask: the frame's observers, media-query
 * `change` events and the updates they start have run by the time it resolves.
 */
export async function frames(count = 1): Promise<void> {
  for (let frame = 0; frame < count; frame++)
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
  await new Promise<void>((resolve) => setTimeout(resolve))
}
