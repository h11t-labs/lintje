/** The horizontal bars: every figure beside a bar stays inside the drawing. */
import { render } from 'lit'
import { describe, expect, it } from 'vitest'
import { textWidth } from '../../../../core/format'
import { ChartController, type ChartOptions } from '../shared/controller'
import { renderHorizontalBarChart } from './horizontal-bar-chart'
import type { ChartSpec } from '../shared/types'

type Spec = Extract<ChartSpec, { kind: 'horizontal-bar' }>

function draw(spec: Spec, width: number): HTMLElement {
  const host = document.createElement('div')
  const options: ChartOptions = {
    controller: new ChartController(() => render(renderHorizontalBarChart(spec, options), host)),
    description: 'Staven.',
  }
  options.controller.width = width
  render(renderHorizontalBarChart(spec, options), host)
  return host
}

/** Where the figure furthest to the right ends. */
const end = (host: Element): number =>
  Math.max(
    ...[...host.querySelectorAll('.lintje-chart__data-label')]
      .filter((label) => label.getAttribute('text-anchor') !== 'end')
      .map(
        (label) => Number(label.getAttribute('x')) + textWidth(label.textContent!.trim(), '', 700),
      ),
  )

describe('the figures of horizontal bars', () => {
  it('stay inside the drawing, beside a long bar or a short one', () => {
    const long = draw(
      { kind: 'horizontal-bar', unit: 'aanvragen', rows: [{ label: 'Noord', value: 1284300 }] },
      300,
    )
    expect(end(long)).toBeLessThanOrEqual(300)
    const mixed = draw(
      {
        kind: 'horizontal-bar',
        unit: 'mln euro',
        rows: [
          { label: 'Toeslag', value: -12345678 },
          { label: 'Subsidie', value: 123456 },
        ],
      },
      440,
    )
    expect(end(mixed)).toBeLessThanOrEqual(440)
  })

  it('leave the bars as long as before where they fit', () => {
    const host = draw(
      {
        kind: 'horizontal-bar',
        rows: [
          { label: 'a', value: 100 },
          { label: 'b', value: 50 },
        ],
      },
      600,
    )
    const [first] = host.querySelectorAll('.lintje-chart__bar')
    const x = Number(first!.getAttribute('x'))
    expect(Number(first!.getAttribute('width'))).toBeCloseTo((600 - x - 60) / 1.15, 0)
  })

  it('keeps a bar to point at where the figures leave no room', () => {
    const host = draw(
      {
        kind: 'horizontal-bar',
        unit: 'afgehandelde aanvragen per behandelaar',
        rows: [
          { label: 'Toeslag', value: -100 },
          { label: 'Subsidie', value: 100 },
        ],
      },
      300,
    )
    for (const bar of host.querySelectorAll('.lintje-chart__bar'))
      expect(Number(bar.getAttribute('width'))).toBeGreaterThan(10)
    const [, positive] = host.querySelectorAll('.lintje-chart__bar')
    expect(
      Number(positive!.getAttribute('x')) + Number(positive!.getAttribute('width')),
    ).toBeLessThanOrEqual(300)
  })
})
