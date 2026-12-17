/** The overview's arithmetic: its map and size, whether all is in view, and the rule for its room. */
import { describe, expect, it } from 'vitest'
import { frameStyle, overviewFits, overviewMap, overviewSize, wholeInView } from './overview'

describe('the overview', () => {
  it('scales the whole drawing into the overview', () => {
    const map = overviewMap({ x: 0, y: 0, width: 1000, height: 500 }, { width: 180, height: 100 })
    expect(map.scale).toBeCloseTo(164 / 1000)
  })

  it('is 100 px high and as wide as the area, never wider than 180', () => {
    // The Netherlands stands upright, the world lies wide.
    expect(overviewSize({ x: 0, y: 0, width: 82, height: 100 })).toEqual({ width: 85, height: 100 })
    expect(overviewSize({ x: 0, y: 0, width: 360, height: 170 })).toEqual({
      width: 180,
      height: 100,
    })
  })

  it('puts the frame on what is in view, inside the box when it is given', () => {
    const map = { scale: 0.5, x: 10, y: 10 }
    const seen = { x: 20, y: 20, width: 100, height: 60 }
    expect(frameStyle(map, seen)).toEqual({
      left: '20px',
      top: '20px',
      width: '50px',
      height: '30px',
    })
    // A view wider than the drawing: its sides stand on the edge, within the 1 px border.
    const wide = { x: -40, y: 20, width: 300, height: 60 }
    expect(frameStyle(map, wide)).toEqual({
      left: '-10px',
      top: '20px',
      width: '150px',
      height: '30px',
    })
    expect(frameStyle(map, wide, { width: 96, height: 100 })).toEqual({
      left: '0px',
      top: '20px',
      width: '94px',
      height: '30px',
    })
  })

  it('knows the whole area is in view, a pixel either way', () => {
    const box = { x: 10, y: 10, width: 100, height: 50 }
    expect(wholeInView({ x: 9.5, y: 10, width: 101, height: 50.5 }, box)).toBe(true)
    expect(wholeInView({ x: 20, y: 10, width: 100, height: 50 }, box)).toBe(false)
  })

  describe('its room', () => {
    const size = { width: 86, height: 100 }
    // A map with three buttons of 40 px, a scale bar under the overview and a selection panel.
    const room = (width: number, height: number, buttons = 128) => ({
      area: { width, height },
      buttons,
      below: 36,
      panel: 208,
    })

    it('fits on a map of 400 px high and wide enough beside the panel', () => {
      expect(overviewFits(size, room(320, 400))).toBe(true)
      expect(overviewFits(size, room(310, 400))).toBe(true)
      expect(overviewFits(size, room(309, 400))).toBe(false)
    })

    it('does not fit on a phone, where the buttons are taller and the map lower', () => {
      expect(overviewFits(size, room(390, 280, 8 + 4 * 48))).toBe(false)
    })

    it('keeps 16 px under the buttons', () => {
      expect(overviewFits(size, room(400, 128 + 16 + 100 + 36))).toBe(true)
      expect(overviewFits(size, room(400, 128 + 15 + 100 + 36))).toBe(false)
    })

    it('needs only its inset without a panel', () => {
      expect(overviewFits(size, { ...room(102, 400), panel: 0 })).toBe(true)
      expect(overviewFits(size, { ...room(101, 400), panel: 0 })).toBe(false)
    })
  })
})
