/**
 * Values below zero: the axis runs on past the zero line and every mark starts from that line.
 * The names stay at the edge, and without a value below zero nothing moves.
 */
import { render } from 'lit'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ChartController, type ChartOptions } from './controller'
import { forecastScale } from './forecast'
import { renderChart } from './render-chart'
import { axisScale, pairedScales, valueScale } from './scale'
import type { ChartSpec } from './types'

function draw(spec: ChartSpec): HTMLElement {
  const host = document.createElement('div')
  document.body.append(host)
  const options: ChartOptions = {
    controller: new ChartController(() => render(renderChart(spec, options), host)),
    description: 'Een figuur.',
  }
  options.controller.width = 600
  render(renderChart(spec, options), host)
  return host
}

const num = (element: Element, name: string) => Number(element.getAttribute(name))
const zeroLine = (host: Element) =>
  num(host.querySelector('line[stroke="var(--color-chart-zero)"]')!, 'y1')
const rects = (host: Element, selector: string) =>
  [...host.querySelectorAll(selector)].map((rect) => ({
    top: num(rect, 'y'),
    bottom: num(rect, 'y') + num(rect, 'height'),
  }))
const texts = (host: Element, selector: string) =>
  [...host.querySelectorAll(selector)].map((text) => text.textContent!.trim())
const drawingHeight = (host: Element) => num(host.querySelector('.lintje-chart__svg')!, 'height')

const LABELS = ['jan', 'feb', 'mrt']

afterEach(() => {
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

describe('the scale', () => {
  it('runs past a value below zero in whole steps, with a tick on zero', () => {
    expect(valueScale([120, -90])).toEqual({ min: -100, max: 200, ticks: [-100, 0, 100, 200] })
    expect(valueScale([-20, -95])).toEqual({
      min: -100,
      max: 0,
      ticks: [-100, -75, -50, -25, 0],
    })
    expect(valueScale([0.3, -0.2]).ticks).toContain(0)
  })

  it('starts at zero without one, as it did', () => {
    expect(valueScale([41, 52])).toEqual(axisScale(52))
    expect(valueScale([])).toEqual(axisScale(1, 4, 0, true))
    expect(axisScale(0)).toEqual({ min: 0, max: 1, ticks: [0, 1] })
  })

  it('gives two axes one zero line, with as many steps each way', () => {
    const below = ({ min, max }: { min: number; max: number }) => -min / (max - min)
    for (const [a, b] of [
      [
        [120, -90],
        [4, 8],
      ],
      [
        [120, 30],
        [-4, -8],
      ],
      [
        [120, -90],
        [-3, 8],
      ],
      [[-20], [-3]],
    ]) {
      const [left, right] = pairedScales(a, b)
      expect(below(left)).toBeCloseTo(below(right))
      expect(left.ticks).toHaveLength(right.ticks.length)
      expect(left.ticks.length).toBeLessThanOrEqual(7)
      expect(left.ticks).toContain(0)
      for (const [scale, values] of [
        [left, a],
        [right, b],
      ] as const) {
        expect(scale.min).toBeLessThanOrEqual(Math.min(...values))
        expect(scale.max).toBeGreaterThanOrEqual(Math.max(...values))
      }
    }
    expect(pairedScales([120, 30], [4, 8])).toEqual([valueScale([120, 30]), valueScale([4, 8])])
  })

  it('does not open below zero for a margin alone', () => {
    expect(forecastScale([10, 20], [-5, 30]).min).toBe(0)
    expect(forecastScale([10, -20], [-45, 30]).min).toBeLessThanOrEqual(-45)
  })
})

describe('values below zero', () => {
  it('hangs a bar from the zero line, its figure under it and the names under that', () => {
    const host = draw({ kind: 'bar', labels: LABELS, values: [120, -90, 0] })
    const zero = zeroLine(host)
    const [up, down, none] = rects(host, '.lintje-chart__bar')
    expect(up.bottom).toBeCloseTo(zero)
    expect(down.top).toBeCloseTo(zero)
    expect(down.bottom).toBeGreaterThan(zero)
    expect(none.bottom - none.top).toBe(0)
    const figure = [...host.querySelectorAll('.lintje-chart__data-label')][1]
    expect(figure.textContent!.trim()).toBe('-90')
    expect(num(figure, 'y')).toBeGreaterThan(down.bottom)
    const names = [...host.querySelectorAll('.lintje-chart__axis-label')].filter((text) =>
      LABELS.includes(text.textContent!.trim()),
    )
    expect(names).toHaveLength(3)
    for (const name of names) expect(num(name, 'y')).toBeGreaterThan(num(figure, 'y') + 10)
    expect(num(names[0], 'y')).toBeLessThan(drawingHeight(host))
  })

  it('draws bars that are all below zero from a zero line at the top', () => {
    const host = draw({ kind: 'bar', labels: LABELS, values: [-20, -95, -40] })
    const bars = rects(host, '.lintje-chart__bar')
    for (const bar of bars) expect(bar.top).toBeCloseTo(zeroLine(host))
    expect(bars[1].bottom).toBeGreaterThan(bars[0].bottom)
  })

  it('keeps an open forecast bar and its margin on the axis', () => {
    const host = draw({
      kind: 'bar',
      labels: LABELS,
      values: [20, -10, -30],
      forecastFrom: 1,
      forecast: { low: [null, -20, -50], high: [null, 0, -10] },
    })
    const open = rects(host, '.lintje-chart__bar--forecast')
    for (const bar of open) expect(bar.top).toBeCloseTo(zeroLine(host))
    const margins = [...host.querySelectorAll('.lintje-chart__interval')]
    expect(margins).toHaveLength(2)
    const low = Number(/V([\d.]+)/.exec(margins[1].getAttribute('d')!)![1])
    expect(low).toBeGreaterThan(open[1].bottom)
    expect(low).toBeLessThan(drawingHeight(host))
  })

  it('takes a line through zero and fills its area towards the zero line', () => {
    const host = draw({
      kind: 'line',
      labels: LABELS,
      series: [{ label: 'Verschil', values: [40, -55, 20], area: true }],
    })
    const points = (selector: string) =>
      host
        .querySelector(selector)!
        .getAttribute('points')!
        .split(' ')
        .map((point) => Number(point.split(',')[1]))
    const zero = zeroLine(host)
    const line = points('polyline.lintje-chart__line')
    expect(line[1]).toBeGreaterThan(zero)
    expect(line[1]).toBeLessThan(drawingHeight(host) - 28)
    const area = points('polygon')
    expect(area[0]).toBeCloseTo(zero)
    expect(area.at(-1)).toBeCloseTo(zero)
  })

  it('takes a horizontal bar left of the zero line, its figure between it and the names', () => {
    const host = draw({
      kind: 'horizontal-bar',
      unit: '%',
      rows: [
        { label: 'Vergunningen', value: 12 },
        { label: 'Inspecties', value: -9 },
      ],
    })
    const zero = num(host.querySelector('.lintje-chart__row-base')!, 'x1')
    const [up, down] = [...host.querySelectorAll('.lintje-chart__bar')]
    expect(num(up, 'x')).toBeCloseTo(zero)
    expect(num(down, 'x') + num(down, 'width')).toBeCloseTo(zero)
    const figure = [...host.querySelectorAll('.lintje-chart__data-label')][1]
    expect(figure.getAttribute('text-anchor')).toBe('end')
    expect(num(figure, 'x')).toBeLessThan(num(down, 'x'))
    const name = host.querySelector('.lintje-chart__axis-label')!
    expect(num(figure, 'x') - 25).toBeGreaterThan(num(name, 'x'))
  })

  it('hangs a grouped bar from the same line as its neighbours stand on', () => {
    const host = draw({
      kind: 'grouped-bar',
      labels: ['jan'],
      series: [
        { label: 'Dit jaar', values: [30] },
        { label: 'Vorig jaar', values: [-20] },
      ],
    })
    const [up, down] = rects(host, '.lintje-chart__bar')
    expect(up.bottom).toBeCloseTo(down.top)
  })
})

describe('a stack below zero', () => {
  const series = [
    { label: 'Nieuw', values: [70, 90, 60] },
    { label: 'Afgerond', values: [-40, -55, -80] },
    { label: 'Vervallen', values: [-8, -12, -15] },
  ]

  it('stacks each way from the zero line and writes no total over a length nobody sees', () => {
    const host = draw({ kind: 'stacked-bar', labels: LABELS, series })
    const [up, first, second] = rects(host, '.lintje-chart__segment')
    const zero = zeroLine(host)
    expect(up.bottom).toBeCloseTo(zero)
    expect(first.top).toBeCloseTo(zero)
    expect(second.top).toBeCloseTo(first.bottom)
    expect(texts(host, '.lintje-chart__data-label')).toEqual([])
  })

  it('writes the total under a stack that only goes down', () => {
    const host = draw({ kind: 'stacked-bar', labels: LABELS, series: series.slice(1) })
    expect(texts(host, '.lintje-chart__data-label')).toEqual(['-48', '-67', '-95'])
    const segments = rects(host, '.lintje-chart__segment')
    const total = num(host.querySelector('.lintje-chart__data-label')!, 'y')
    expect(total).toBeGreaterThan(segments[1].bottom)
  })

  it('hatches both ways where a part is missing', () => {
    const host = draw({
      kind: 'stacked-bar',
      labels: LABELS,
      series: [series[0], { label: 'Afgerond', values: [-40, null, -80] }],
    })
    expect(host.querySelectorAll('.lintje-chart__missing')).toHaveLength(2)
  })

  it('leaves a value below zero out of the shares of a whole', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const host = draw({ kind: 'stacked-bar', labels: LABELS, series, normalized: true })
    expect(rects(host, '.lintje-chart__segment')).toHaveLength(3)
    expect(new Set(texts(host, '.lintje-chart__data-label'))).toEqual(new Set(['100%']))
    expect(warn).toHaveBeenCalledTimes(1)
  })
})

describe('two axes below zero', () => {
  it('hangs the bars and runs the line from one zero line, the norm with it', () => {
    const host = draw({
      kind: 'dual-axis',
      labels: LABELS,
      left: { label: 'Saldo', values: [120, -45, 60] },
      right: { label: 'Groei', values: [4, -2, 0], unit: '%' },
      threshold: -2,
    })
    const zero = zeroLine(host)
    const [up, down] = rects(host, '.lintje-chart__bar')
    expect(up.bottom).toBeCloseTo(zero)
    expect(down.top).toBeCloseTo(zero)
    const line = [...host.querySelectorAll('polyline.lintje-chart__line')].at(-1)!
    const [above, below, on] = line
      .getAttribute('points')!
      .split(' ')
      .map((point) => Number(point.split(',')[1]))
    expect(above).toBeLessThan(zero)
    expect(on).toBeCloseTo(zero)
    expect(num(host.querySelector('.lintje-chart__threshold')!, 'y1')).toBeCloseTo(below)
  })
})

describe('a scatter plot below zero', () => {
  const points = (x: number, y: number) => ({
    kind: 'scatter' as const,
    axisTitle: 'wachttijd',
    xTitle: 'aanvragen',
    series: [
      {
        label: 'Loket',
        points: [
          { label: 'Utrecht', x: 18, y: 3 },
          { label: 'Den Haag', x, y },
        ],
      },
    ],
  })
  const zeros = (host: Element) =>
    [...host.querySelectorAll('line[stroke="var(--color-chart-zero)"]')].map((line) => [
      num(line, 'x1') === num(line, 'x2'),
      num(line, 'y1') === num(line, 'y2'),
    ])

  it('draws a zero line on both axes, and keeps every point in the plot', () => {
    const host = draw(points(-9, -2))
    expect(zeros(host)).toEqual([
      [false, true],
      [true, false],
    ])
    const vertical = num(host.querySelectorAll('line[stroke="var(--color-chart-zero)"]')[1], 'x1')
    const marks = [...host.querySelectorAll('.lintje-chart__point')].map((mark) =>
      mark
        .getAttribute('d')!
        .match(/-?[\d.]+/g)!
        .slice(0, 2)
        .map(Number),
    )
    expect(marks[0][0]).toBeLessThan(vertical)
    expect(marks[0][1]).toBeGreaterThan(zeroLine(host))
    expect(marks[0][1]).toBeLessThan(drawingHeight(host))
  })

  it('keeps x from zero without a value left of it', () => {
    expect(zeros(draw(points(9, -2)))).toEqual([[false, true]])
  })
})

describe('a stacked area below zero', () => {
  const series = [
    { label: 'Vergunningen', values: [60, 60, 60] },
    { label: 'Subsidies', values: [40, -40, -40] },
    { label: 'Inspecties', values: [-20, -20, -20] },
  ]
  const shapes = (host: Element) =>
    [...host.querySelectorAll('.lintje-chart__reveal polygon')].map((shape) =>
      shape
        .getAttribute('points')!
        .split(' ')
        .map((point) => point.split(',').map(Number)),
    )

  it('stacks each way from zero, and turns a part round where it passes zero', () => {
    const host = draw({ kind: 'stacked-area', labels: LABELS, series })
    const zero = zeroLine(host)
    const [up, , above, below, , last] = shapes(host)
    expect(up.at(-1)![1]).toBeCloseTo(zero)
    // The second part passes zero halfway between the first two points.
    const crossing = (up[0][0] + up[2][0]) / 2
    expect(above[1][0]).toBeCloseTo(crossing)
    expect(above[1][1]).toBeCloseTo(up[1][1])
    expect(below[1]).toEqual([expect.closeTo(crossing), expect.closeTo(zero)])
    expect(below[2][1]).toBeGreaterThan(zero)
    // The third hangs from the zero line first, then from the second.
    expect(last.at(-1)![1]).toBeCloseTo(zero)
    expect(last.at(-3)![1]).toBeCloseTo(below[2][1])
  })

  it('hatches both ways where a part is missing', () => {
    const host = draw({
      kind: 'stacked-area',
      labels: LABELS,
      series: [series[0], { label: 'Subsidies', values: [40, null, -40] }, series[2]],
    })
    expect(host.querySelectorAll('polygon[fill^="url(#hatch-"]')).toHaveLength(4)
  })

  it('draws one shape a part without a value below zero', () => {
    const host = draw({ kind: 'stacked-area', labels: LABELS, series: series.slice(0, 1) })
    expect(shapes(host)).toHaveLength(1)
  })
})
