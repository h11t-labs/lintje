/**
 * A missing value (`null`) in the bar kinds and the pie is never 0 and never a crash (rule 15):
 * its slot or row is hatched and says "geen gegevens", a stack breaks from the missing part up,
 * a pie leaves it out of the disc and lists it. An all-zero set draws zero, never NaN.
 */
import { render } from 'lit'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ChartController, type ChartOptions } from './controller'
import { renderChart } from './render-chart'
import type { ChartSpec } from './types'

function draw(spec: ChartSpec): HTMLElement {
  const host = document.createElement('div')
  document.body.append(host)
  const options: ChartOptions = {
    controller: new ChartController(() => render(renderChart(spec, options), host)),
    description: 'Een figuur.',
    height: 600,
  }
  render(renderChart(spec, options), host)
  return host
}

const hatched = (host: Element) => [...host.querySelectorAll('[fill^="url(#hatch-"]')]
/** Every hatch refers to a pattern in its own drawing: an unresolved url paints nothing. */
const patternsResolve = (host: Element) =>
  hatched(host).every((mark) => {
    const id = mark.getAttribute('fill')!.slice(5, -1)
    return mark.closest('svg')?.querySelector(`pattern[id="${id}"]`) != null
  })
const tooltipRows = (host: Element) =>
  [...host.querySelectorAll('.lintje-chart-tooltip__row')].map((row) =>
    row.textContent?.replace(/\s+/g, ' ').trim(),
  )
function walk(host: Element, ...keys: string[]): void {
  const drawing = host.querySelector('svg[tabindex="0"]') as SVGSVGElement
  for (const key of keys) {
    drawing.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
  }
}
const hasNaN = (host: Element) => /NaN|Infinity/.test(host.innerHTML)

afterEach(() => {
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

describe('grouped bars with a missing value', () => {
  const spec: ChartSpec = {
    kind: 'grouped-bar',
    labels: ['a', 'b'],
    series: [
      { label: 'X', values: [1, null] },
      { label: 'Y', values: [3, 2] },
    ],
  }

  it('hatches the missing slot instead of drawing a bar', () => {
    const host = draw(spec)
    expect(hatched(host)).toHaveLength(1)
    expect(patternsResolve(host)).toBe(true)
    expect(host.querySelectorAll('rect.lintje-chart__bar')).toHaveLength(3)
    expect(hasNaN(host)).toBe(false)
  })

  it('says "geen gegevens" in the tooltip', () => {
    const host = draw(spec)
    walk(host, 'Home', 'ArrowRight')
    expect(tooltipRows(host)).toEqual(['X geen gegevens', 'Y 2'])
  })
})

describe('stacked bars with a missing part', () => {
  const spec: ChartSpec = {
    kind: 'stacked-bar',
    labels: ['a', 'b'],
    series: [
      { label: 'Onder', values: [1, 2] },
      { label: 'Midden', values: [1, null] },
      { label: 'Boven', values: [1, 3] },
    ],
  }
  const segmentsIn = (host: Element, column: number) => {
    const group = host.querySelectorAll('.lintje-chart__bar-group').item(column)
    return group.querySelectorAll('rect.lintje-chart__segment')
  }

  it('keeps the parts under the missing one and hatches from their top', () => {
    const host = draw(spec)
    expect(segmentsIn(host, 0)).toHaveLength(3)
    expect(segmentsIn(host, 1)).toHaveLength(1)
    expect(hatched(host)).toHaveLength(1)
    expect(patternsResolve(host)).toBe(true)
    const bottom = segmentsIn(host, 1)[0]
    expect(
      Number(hatched(host)[0].getAttribute('y')) + Number(hatched(host)[0].getAttribute('height')),
    ).toBeCloseTo(Number(bottom.getAttribute('y')))
    expect(hasNaN(host)).toBe(false)
  })

  it('writes no total over an incomplete column', () => {
    const host = draw(spec)
    const totals = [...host.querySelectorAll('text[font-weight="700"]')].map((text) =>
      text.textContent?.trim(),
    )
    expect(totals).toEqual(['3'])
  })

  it('says "geen gegevens" in the tooltip for the missing part', () => {
    const host = draw(spec)
    walk(host, 'Home', 'ArrowRight')
    expect(tooltipRows(host)).toEqual(['Onder 2', 'Midden geen gegevens', 'Boven 3'])
  })

  it('hatches a normalized column whole: without the total no share is known', () => {
    const host = draw({ ...spec, normalized: true })
    expect(segmentsIn(host, 1)).toHaveLength(0)
    expect(hatched(host)).toHaveLength(1)
    expect(hasNaN(host)).toBe(false)
    walk(host, 'Home', 'ArrowRight')
    // A known part's share is unknown too, but the part is not missing.
    expect(tooltipRows(host)).toEqual(['Onder —', 'Midden geen gegevens', 'Boven —'])
  })
})

describe('horizontal bars', () => {
  it('hatch a missing row and say "geen gegevens"', () => {
    const host = draw({
      kind: 'horizontal-bar',
      rows: [
        { label: 'a', value: null },
        { label: 'b', value: 2 },
      ],
    })
    expect(hatched(host)).toHaveLength(1)
    expect(patternsResolve(host)).toBe(true)
    expect(host.querySelectorAll('rect.lintje-chart__bar')).toHaveLength(1)
    expect(host.querySelector('.lintje-chart__data-label')?.textContent?.trim()).toBe(
      'geen gegevens',
    )
    expect(hasNaN(host)).toBe(false)
    walk(host, 'Home')
    expect(tooltipRows(host)).toEqual(['Waarde geen gegevens'])
  })

  it('draw an all-zero set as bars of width 0, never NaN', () => {
    const host = draw({
      kind: 'horizontal-bar',
      rows: [
        { label: 'a', value: 0 },
        { label: 'b', value: 0 },
      ],
    })
    expect(hasNaN(host)).toBe(false)
    expect(
      [...host.querySelectorAll('rect.lintje-chart__bar')].map((bar) => bar.getAttribute('width')),
    ).toEqual(['0', '0'])
  })
})

describe('target progress', () => {
  it('hatches a missing row and says "geen gegevens"', () => {
    const host = draw({
      kind: 'target-progress',
      rows: [
        { label: 'a', value: null },
        { label: 'b', value: 80 },
      ],
    })
    expect(hatched(host)).toHaveLength(1)
    expect(patternsResolve(host)).toBe(true)
    expect(host.querySelectorAll('rect.lintje-chart__bar')).toHaveLength(1)
    expect(host.querySelector('.lintje-chart__data-label')?.textContent?.trim()).toBe(
      'geen gegevens',
    )
    expect(hasNaN(host)).toBe(false)
    walk(host, 'Home')
    expect(tooltipRows(host)[0]).toBe('Voortgang geen gegevens')
  })
})

describe('the pie', () => {
  const slices = (host: Element) => host.querySelectorAll('path.lintje-pie-chart__segment')
  const tableRows = (host: Element) =>
    [...host.querySelectorAll('tbody tr')].map((row) =>
      [...row.children].map((cell) => cell.textContent?.replace(/\s+/g, ' ').trim()),
    )

  it('leaves a missing segment out of the disc and lists it as "geen gegevens"', () => {
    const host = draw({
      kind: 'pie',
      segments: [
        { label: 'a', value: null },
        { label: 'b', value: 2 },
        { label: 'c', value: 2 },
      ],
    })
    expect(slices(host)).toHaveLength(2)
    expect(hasNaN(host)).toBe(false)
    expect(tableRows(host)).toEqual([
      ['b', '2', '50%'],
      ['c', '2', '50%'],
      ['a', 'geen gegevens', ''],
    ])
    expect(host.querySelector('tfoot th')?.textContent?.trim()).toBe('Totaal, zonder a')
  })

  it('keys a missing segment in the legend without the table', () => {
    const host = draw({
      kind: 'pie',
      legendTable: false,
      segments: [
        { label: 'a', value: null },
        { label: 'b', value: 2 },
      ],
    })
    expect(slices(host)).toHaveLength(1)
    expect(host.querySelector('.lintje-legend')?.textContent).toContain('Geen gegevens: a')
  })

  it('draws no slices for a total of 0, and a dash for the share', () => {
    const host = draw({
      kind: 'pie',
      donut: true,
      segments: [
        { label: 'a', value: 0 },
        { label: 'b', value: 0 },
      ],
    })
    expect(slices(host)).toHaveLength(0)
    expect(hasNaN(host)).toBe(false)
    expect(tableRows(host)).toEqual([
      ['a', '0', '—'],
      ['b', '0', '—'],
    ])
  })

  it('leaves a negative segment out and warns', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const host = draw({
      kind: 'pie',
      segments: [
        { label: 'a', value: 3 },
        { label: 'b', value: -1 },
      ],
    })
    expect(slices(host)).toHaveLength(1)
    expect(tableRows(host)).toEqual([['a', '3', '100%']])
    expect(warn).toHaveBeenCalledOnce()
  })
})
