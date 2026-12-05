import { describe, expect, it } from 'vitest'
import { DoubleTap } from './double-tap'

function pointer(
  type: string,
  time: number,
  { x = 100, y = 100, id = 1, kind = 'touch' } = {},
): PointerEvent {
  const event = new PointerEvent(type, {
    pointerId: id,
    pointerType: kind,
    clientX: x,
    clientY: y,
    isPrimary: id === 1,
  })
  Object.defineProperty(event, 'timeStamp', { value: time })
  return event
}

/** A tap from `time`, 50 ms long; answers whether it ends a double tap. */
function tap(taps: DoubleTap, time: number, options: Parameters<typeof pointer>[2] = {}): boolean {
  taps.down(pointer('pointerdown', time, options))
  return taps.up(pointer('pointerup', time + 50, options))
}

describe('a double tap', () => {
  it('is two short taps of a finger close together in time and place', () => {
    const taps = new DoubleTap()
    expect(tap(taps, 0)).toBe(false)
    expect(tap(taps, 150, { x: 110 })).toBe(true)
    // The pair is spent: a third tap begins a new one.
    expect(tap(taps, 300)).toBe(false)
  })

  it('is no mouse or pen: those keep the browser’s own double click', () => {
    const taps = new DoubleTap()
    expect(tap(taps, 0, { kind: 'mouse' })).toBe(false)
    expect(tap(taps, 150, { kind: 'mouse' })).toBe(false)
  })

  it('is not two taps too far apart, in time or on the map', () => {
    const slow = new DoubleTap()
    tap(slow, 0)
    expect(tap(slow, 500)).toBe(false)
    const far = new DoubleTap()
    tap(far, 0)
    expect(tap(far, 150, { x: 200 })).toBe(false)
  })

  it('is no swipe, scroll or pinch', () => {
    const swipe = new DoubleTap()
    tap(swipe, 0)
    swipe.down(pointer('pointerdown', 150))
    expect(swipe.up(pointer('pointerup', 200, { y: 160 }))).toBe(false)

    const scroll = new DoubleTap()
    tap(scroll, 0)
    scroll.down(pointer('pointerdown', 150))
    scroll.cancel(pointer('pointercancel', 180))
    expect(tap(scroll, 250)).toBe(false)

    const pinch = new DoubleTap()
    tap(pinch, 0)
    pinch.down(pointer('pointerdown', 150, { id: 2 }))
    pinch.down(pointer('pointerdown', 160, { id: 3, x: 140 }))
    expect(pinch.up(pointer('pointerup', 200, { id: 2 }))).toBe(false)
    expect(pinch.up(pointer('pointerup', 210, { id: 3, x: 140 }))).toBe(false)
  })

  it('forgets a finger whose release never reached the map', () => {
    const taps = new DoubleTap()
    taps.down(pointer('pointerdown', 0, { id: 7 }))
    expect(tap(taps, 1000)).toBe(false)
    expect(tap(taps, 1150)).toBe(true)
  })
})
