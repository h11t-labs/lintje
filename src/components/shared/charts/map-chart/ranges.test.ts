/** The classes, sizes and widths of a map whose figures go below zero, or stay below 1. */
import { render } from 'lit'
import { describe, expect, it } from 'vitest'
import { mapDrawings } from './drawings'
import { renderMapLegend } from './map-legend'
import { classFor, pointRadius } from './marks'
import type { MapSpec } from '../shared/types'

const layer = (figures: (number | null)[], variant: 'choropleth' | 'points' = 'choropleth') =>
  mapDrawings(
    {
      variant,
      values: figures.map((value, i) => ({ id: `${i}`, label: `${i}`, value })),
    } as MapSpec,
    '%',
  )[0]

function legend(figures: number[], expanded: boolean, variant?: 'points'): string {
  const host = document.createElement('div')
  render(
    renderMapLegend({
      drawings: [layer(figures, variant)],
      hiddenLayers: [],
      hiddenSeries: [],
      expanded,
      mobile: false,
      open: false,
      onLayer: () => {},
      onSeries: () => {},
      onOpen: () => {},
    }),
    host,
  )
  return host.textContent!.replace(/\s+/g, ' ')
}

describe('the range of a map', () => {
  it('starts its classes at 0, or at the lowest figure below it', () => {
    expect(layer([10, 50])).toMatchObject({ low: 0, max: 50 })
    expect(layer([-10, 40])).toMatchObject({ low: -10, max: 40 })
    expect(layer([-10, -2])).toMatchObject({ low: -10, max: 0 })
    expect(layer([null])).toMatchObject({ low: 0, max: 1 })
  })

  it('gives every figure one of the five classes', () => {
    const drawing = layer([-10, 0, 15, 40])
    expect([-10, 0, 15, 40].map((value) => classFor(value, drawing))).toEqual([0, 1, 2, 4])
    expect(classFor(-10, layer([-10, -10]))).toBe(0)
  })

  it('divides shares below 1 over the classes', () => {
    const drawing = layer([0.02, 0.05, 0.08])
    expect([0.02, 0.05, 0.08].map((value) => classFor(value, drawing))).toEqual([1, 3, 4])
  })

  it('puts a figure on a bound in the class that starts there', () => {
    expect(classFor(-0.8, layer([-2, -0.8, 1]))).toBe(2)
  })

  it('names a middle size between the smallest and the largest', () => {
    expect(legend([0.81, 0.9], true, 'points')).toContain('0,85')
    expect(legend([0, 5e-324], true, 'points')).toBeTruthy()
  })

  it('draws a point below zero as the smallest, never without a size', () => {
    expect(pointRadius(-4, 20)).toBe(3)
    expect(pointRadius(-4, 0)).toBe(3)
  })

  it('says the same range in its legend', () => {
    expect(legend([-10, 40], false)).toContain('-10')
    expect(legend([-10, 40], true)).toContain('-10 – 0')
    expect(legend([0.02, 0.08], false)).toContain('0,08 %')
    expect(legend([0.02, 0.08], false, 'points')).toContain('0,02 – 0,08 %')
  })
})
