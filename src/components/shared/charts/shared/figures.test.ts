/**
 * The figures a chart writes: an axis says its ticks as they are, a label its value, and shares
 * below 1 fill the plot.
 */
import { binLabel } from '../histogram-chart/histogram-chart'
import { render } from 'lit'
import { afterEach, describe, expect, it } from 'vitest'
import { ChartController, type ChartOptions } from './controller'
import { renderChart } from './render-chart'
import { axisColumn, axisScale, figureDecimals, tickDecimals, valueScale } from './scale'
import type { ChartSpec } from './types'

function draw(spec: ChartSpec, more: Partial<ChartOptions> = {}, width = 600): HTMLElement {
  const host = document.createElement('div')
  document.body.append(host)
  const options: ChartOptions = {
    controller: new ChartController(() => render(renderChart(spec, options), host)),
    description: 'Een figuur.',
    ...more,
  }
  options.controller.width = width
  render(renderChart(spec, options), host)
  return host
}
const texts = (host: Element, selector: string) =>
  [...host.querySelectorAll(selector)].map((text) => text.textContent!.trim())
const ticks = (host: Element) =>
  texts(host, '.lintje-chart__axis-label[text-anchor="end"]').filter((text) => /^-?\d/.test(text))

afterEach(() => {
  document.body.innerHTML = ''
})

describe('the scale', () => {
  it('ends an axis of shares at their own size, not at 1', () => {
    expect(valueScale([0.02, 0.08])).toEqual({
      min: 0,
      max: 0.08,
      ticks: [0, 0.02, 0.04, 0.06, 0.08],
    })
    expect(valueScale([0, 0]).ticks).toEqual([0, 1])
    expect(valueScale([]).ticks).toEqual([0, 1])
  })

  it('puts no tick between two whole numbers when every value is one', () => {
    expect(valueScale([1, 2]).ticks).toEqual([0, 1, 2])
    expect(valueScale([4, 10]).ticks).toEqual([0, 2, 4, 6, 8, 10])
    expect(valueScale([4.5, 10]).ticks).toEqual([0, 2.5, 5, 7.5, 10])
    expect(axisScale(10).ticks).toEqual([0, 2.5, 5, 7.5, 10])
  })

  it('writes every tick as it is', () => {
    const { format } = axisColumn([0, 2.5, 5, 7.5, 10], 600)
    expect([0, 2.5, 5].map(format)).toEqual(['0,0', '2,5', '5,0'])
    // Too narrow for the full text, small ticks keep their decimals.
    expect(axisColumn([0, 0.25, 0.5], 40).format(0.25)).toBe('0,25')
  })
})

describe('the decimals of the figures', () => {
  it('are those of the most precise value', () => {
    expect(figureDecimals([3, 2.6, 9.25, null])).toBe(2)
    expect(figureDecimals([1.231, 1.234])).toBe(3)
    expect(figureDecimals([1234567890.123])).toBe(3)
    expect(figureDecimals([1000.123 - 1000])).toBe(3)
    expect(figureDecimals([3, 4, null, undefined])).toBe(0)
    expect(figureDecimals([])).toBe(0)
  })

  it('stop where a computed value has none of its own', () => {
    expect(figureDecimals([0.1 + 0.2])).toBe(1)
    expect(figureDecimals([100 / 3])).toBe(2)
    expect(figureDecimals([0.0123456])).toBe(3)
    expect(figureDecimals([1e-9])).toBeLessThanOrEqual(6)
    expect(tickDecimals([0, 2e-8, 4e-8])).toBe(8)
    expect(tickDecimals([0, 1e-101])).toBe(100)
  })
})

it('names a class of a histogram with the decimals of its bounds', () => {
  expect(binLabel({ from: 0.02, to: 0.08 }, 'uur')).toBe('0,02 tot 0,08 uur')
  expect(binLabel({ from: 1.231, to: 1.234 })).toBe('1,231 tot 1,234')
  expect(binLabel({ from: 8, to: 10 })).toBe('8 tot 10')
})

describe('the charts', () => {
  const labels = ['a', 'b', 'c']
  const values = [3.4, 2.6, 2.9]

  it('writes the decimals of its bars, labels and ticks', () => {
    const host = draw({ kind: 'bar', labels, values })
    expect(texts(host, '.lintje-chart__data-label')).toEqual(['3,4', '2,6', '2,9'])
    expect(ticks(host)).toEqual(['0', '1', '2', '3', '4'])
  })

  it('writes a share on the axis and at the bars', () => {
    const host = draw({
      kind: 'grouped-bar',
      labels: ['a'],
      series: [{ label: 'x', values: [0.08] }],
    })
    expect(ticks(host)).toEqual(['0,00', '0,02', '0,04', '0,06', '0,08'])
    expect(texts(host, '.lintje-chart__data-label')).toEqual(['0,08'])
  })

  it('sums parts without float dust', () => {
    const host = draw({
      kind: 'stacked-bar',
      labels: ['a'],
      series: [
        { label: 'x', values: [0.1] },
        { label: 'y', values: [0.2] },
      ],
      totalOnTop: true,
    })
    expect(texts(host, '.lintje-chart__data-label')).toContain('0,3')
  })

  it('writes a norm of 7.5 beside its rows', () => {
    const host = draw({
      kind: 'horizontal-bar',
      rows: [{ label: 'a', value: 8 }],
      threshold: 7.5,
      unit: 'min',
    })
    expect(host.textContent).toContain('norm 7,5 min')
    expect(texts(host, '.lintje-chart__data-label')).toEqual(['8,0 min'])
  })

  it('writes both axes of a scatter with their own decimals', () => {
    const host = draw({
      kind: 'scatter',
      axisTitle: 'Duur',
      xTitle: 'Afstand',
      series: [{ label: 'x', points: [{ label: 'p', x: 1.4, y: 41 }] }],
    } as ChartSpec)
    expect(texts(host, '.lintje-chart__axis-label')).toEqual(
      expect.arrayContaining(['0,00', '0,25', '60']),
    )
  })

  it('writes the cells of a heatmap and the parts of a pie', () => {
    const heat = draw({
      kind: 'heatmap',
      rowLabels: ['a'],
      columnLabels: ['x', 'y'],
      values: [[0.4, 1.25]],
    } as ChartSpec)
    expect(heat.textContent).toContain('1,25')
    expect(heat.textContent).toContain('0,40')
    const pie = draw({
      kind: 'pie',
      segments: [
        { label: 'a', value: 1.5 },
        { label: 'b', value: 2.5 },
      ],
    } as ChartSpec)
    expect(texts(pie, '.lintje-pie-chart__value')).toEqual(['2,5', '63%', '1,5', '38%'])
    expect(texts(pie, '.lintje-pie-chart__total')).toContain('4,0')
  })
})

describe('progress past its target', () => {
  it('keeps a bar far over the target, and its figure, in the drawing', () => {
    const width = 420
    const host = draw(
      { kind: 'target-progress', rows: [{ label: 'a', value: 260 }], target: 100 } as ChartSpec,
      {},
      width,
    )
    const bar = host.querySelector('.lintje-chart__bar')!
    expect(Number(bar.getAttribute('x')) + Number(bar.getAttribute('width'))).toBeLessThan(width)
    expect(texts(host, '.lintje-chart__data-label')).toEqual(['260%'])
  })

  it('turns the word of a high target to the left of its line', () => {
    const host = draw(
      {
        kind: 'target-progress',
        rows: [{ label: 'a', value: 80 }],
        target: 120,
        targetLabel: 'streefwaarde',
      } as ChartSpec,
      {},
      420,
    )
    const line = Number(host.querySelector('.lintje-chart__threshold')!.getAttribute('x1'))
    const word = [...host.querySelectorAll('text')].find((text) =>
      text.textContent!.includes('streefwaarde'),
    )!
    expect(word.getAttribute('text-anchor')).toBe('end')
    expect(Number(word.getAttribute('x'))).toBeLessThan(line)
  })

  it('leaves the axis at 110 where nothing passes it', () => {
    const host = draw(
      { kind: 'target-progress', rows: [{ label: 'a', value: 110 }] } as ChartSpec,
      {},
      600,
    )
    const bar = host.querySelector('.lintje-chart__bar')!
    const line = Number(host.querySelector('.lintje-chart__threshold')!.getAttribute('x1'))
    const x = Number(bar.getAttribute('x'))
    expect((line - x) / Number(bar.getAttribute('width'))).toBeCloseTo(100 / 110)
  })
})
