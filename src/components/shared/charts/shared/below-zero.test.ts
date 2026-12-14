/**
 * Values below zero: the axis runs on past the zero line and every mark starts from that line.
 * The names stay at the edge, and without a value below zero nothing moves.
 */
import { render } from 'lit'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ChartController, type ChartOptions } from './controller'
import { forecastScale } from './forecast'
import { renderChart } from './render-chart'
import { axisScale, valueScale } from './scale'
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
    expect(valueScale([])).toEqual(axisScale(1))
    expect(axisScale(0)).toEqual({ min: 0, max: 1, ticks: [0, 1] })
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
