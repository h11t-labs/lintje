/**
 * The bars' marks: a label on a segment takes the text its fill carries, neighbouring
 * segments and slices part with a line in the surface, a missing bar is a hatched slot (rule
 * 15), and the dual-axis chart draws its bars opaque and its dark-yellow line with an edge. A
 * series switched off in the legend keeps its nodes, and the axes stand.
 */
import { render } from 'lit'
import { afterEach, describe, expect, it } from 'vitest'
import { DEFAULT_SERIES_COLOR } from '../shared/colors'
import { ChartController, type ChartOptions } from '../shared/controller'
import { renderChart } from '../shared/render-chart'
import type { ChartSpec } from '../shared/types'

function draw(spec: ChartSpec, extra: Partial<ChartOptions> = {}): HTMLElement {
  const host = document.createElement('div')
  document.body.append(host)
  const options: ChartOptions = {
    controller: new ChartController(() => render(renderChart(spec, options), host)),
    description: 'Een figuur.',
    // Tall enough for a label inside every segment.
    height: 600,
    ...extra,
  }
  render(renderChart(spec, options), host)
  return host
}

const labelClasses = (host: Element) =>
  [...host.querySelectorAll('.lintje-chart__data-label')].map((label) =>
    (label.getAttribute('class') ?? '').replace('lintje-chart__data-label', '').trim(),
  )

const TINT = (n: number) => `var(--color-chart-tint-${n})`

const fills = (host: Element) =>
  [...host.querySelectorAll('rect.lintje-chart__segment')].map((rect) => rect.getAttribute('fill'))

afterEach(() => {
  document.body.innerHTML = ''
})

describe('the stacked bars', () => {
  it('writes white only on the darkest rung of the ladder, ink on the lighter ones', () => {
    const host = draw({
      kind: 'stacked-bar',
      normalized: true,
      labels: ['ma'],
      series: [1, 2, 3, 4].map((n) => ({ label: `S${n}`, values: [25] })),
    })
    expect(labelClasses(host)).toEqual([
      'lintje-chart__data-label--inside',
      'lintje-chart__data-label--inside-light',
      'lintje-chart__data-label--inside-light',
      'lintje-chart__data-label--inside-light',
    ])
  })

  it('writes on a named colour what that colour carries', () => {
    const host = draw({
      kind: 'stacked-bar',
      normalized: true,
      labels: ['ma'],
      series: [
        { label: 'Rood', values: [50], color: 'red' },
        { label: 'Geel', values: [50], color: 'dark-yellow' },
      ],
    })
    expect(labelClasses(host)).toEqual([
      'lintje-chart__data-label--inside',
      'lintje-chart__data-label--inside-light',
    ])
  })

  it('writes ink on "Overig", the text colour on the rest, white on a dark colour', () => {
    const host = draw({
      kind: 'stacked-bar',
      normalized: true,
      labels: ['ma'],
      series: [
        { label: 'Rood', values: [40], color: 'red' },
        { label: 'Overig', values: [30], color: 'other' },
        { label: 'Rest', values: [30], color: 'remainder' },
      ],
    })
    expect(labelClasses(host)).toEqual([
      'lintje-chart__data-label--inside',
      'lintje-chart__data-label--inside-light',
      'lintje-chart__data-label--inside-text',
    ])
  })

  it('writes white on every dark data colour, the newer ones too', () => {
    const host = draw({
      kind: 'stacked-bar',
      normalized: true,
      labels: ['ma'],
      series: [
        { label: 'Paars', values: [25], color: 'purple' },
        { label: 'Bruin', values: [25], color: 'brown' },
        { label: 'Geel', values: [25], color: 'yellow' },
        { label: 'Lichtblauw', values: [25], color: 'light-blue' },
      ],
    })
    expect(labelClasses(host)).toEqual([
      'lintje-chart__data-label--inside',
      'lintje-chart__data-label--inside',
      'lintje-chart__data-label--inside-light',
      'lintje-chart__data-label--inside-light',
    ])
  })

  it('spreads two series over the ladder, as the pie spreads two parts', () => {
    const host = draw({
      kind: 'stacked-bar',
      labels: ['ma', 'di'],
      series: [
        { label: 'Eerste', values: [3, 4] },
        { label: 'Tweede', values: [1, 2] },
      ],
    })
    // Column by column, bottom first.
    expect(fills(host)).toEqual([TINT(1), TINT(4), TINT(1), TINT(4)])
  })

  it('never gives two of seven parts one tint: the smallest three fold into "Overig", the last step', () => {
    const host = draw({
      kind: 'stacked-bar',
      labels: ['ma'],
      series: Array.from({ length: 7 }, (_, i) => ({ label: `Reeks ${i + 1}`, values: [i + 1] })),
    })
    // The four largest keep their order, bottom first; "Overig" stands on top.
    expect(fills(host)).toEqual([TINT(1), TINT(2), TINT(3), TINT(4), TINT(5)])
    expect(
      [...host.querySelectorAll('.lintje-legend__item')].map((item) => item.textContent?.trim()),
    ).toEqual(['Reeks 4', 'Reeks 5', 'Reeks 6', 'Reeks 7', 'Overig'])
  })

  it('takes the last step for the host’s own "Overig" too, and keeps it gray beside colours of their own', () => {
    // Two parts and "Overig" spread over the ladder as three: 1, 2 and 4.
    const ladder = draw({
      kind: 'stacked-bar',
      labels: ['ma'],
      series: [
        { label: 'A', values: [5] },
        { label: 'B', values: [3] },
        { label: 'Overig', values: [1], color: 'other' },
      ],
    })
    expect(fills(ladder)).toEqual([TINT(1), TINT(2), TINT(4)])
    document.body.innerHTML = ''
    // Every part has a colour of its own: no ladder to join, so "Overig" stays gray.
    const named = draw({
      kind: 'stacked-bar',
      labels: ['ma'],
      series: [
        { label: 'Toegekend', values: [5], color: 'sky-blue' },
        { label: 'Overig', values: [1], color: 'other' },
      ],
    })
    expect(fills(named)).toEqual(['var(--color-chart-sky-blue)', 'var(--color-chart-other)'])
  })

  it('parts the segments with a line in the surface', () => {
    const host = draw({
      kind: 'stacked-bar',
      labels: ['ma'],
      series: [
        { label: 'A', values: [3] },
        { label: 'B', values: [2] },
      ],
    })
    expect(host.querySelectorAll('rect.lintje-chart__segment')).toHaveLength(2)
  })
})

describe('the other marks', () => {
  it('parts the slices of a pie with a line in the surface', () => {
    const host = draw({
      kind: 'pie',
      segments: [
        { label: 'A', value: 3 },
        { label: 'B', value: 2 },
      ],
    })
    expect(host.querySelectorAll('path.lintje-chart__segment')).toHaveLength(2)
  })

  it('hatches the slot of a missing bar over the plot instead of drawing nothing', () => {
    const host = draw({ kind: 'bar', labels: ['ma', 'di'], values: [3, null] })
    expect(host.querySelectorAll('.lintje-chart__bar')).toHaveLength(1)
    const slot = host.querySelector('.lintje-chart__missing')
    expect(slot?.getAttribute('fill')).toMatch(/^url\(#hatch-/)
    expect(Number(slot?.getAttribute('height'))).toBeGreaterThan(0)
  })

  it('draws the dual-axis bars opaque, edges its dark-yellow line and breaks it at a gap', () => {
    const host = draw({
      kind: 'dual-axis',
      labels: ['ma', 'di', 'wo', 'do'],
      left: { label: 'Aantal', values: [3, null, 4, 5] },
      right: { label: 'Duur', values: [20, 30, null, 25] },
      pendingHours: 1,
    })
    for (const bar of host.querySelectorAll('.lintje-chart__bar')) {
      expect(bar.hasAttribute('opacity')).toBe(false)
    }
    expect(host.querySelector('.lintje-chart__missing')).not.toBeNull()
    for (const hatch of host.querySelectorAll('rect[fill^="url(#hatch-"]')) {
      expect(hatch.hasAttribute('opacity')).toBe(false)
    }
    const lines = host.querySelectorAll('.lintje-chart__line:not(.lintje-chart__line--casing)')
    expect(lines).toHaveLength(1)
    expect(host.querySelectorAll('.lintje-chart__line--casing')).toHaveLength(1)
    // The lone value after the gap is a point.
    expect(host.querySelectorAll('.lintje-chart__reveal circle')).toHaveLength(1)
  })

  it("fills every target-progress bar in its variable's colour and writes inside it in that colour's ink", () => {
    const rows = [
      { label: 'Noord', value: 125 },
      { label: 'Zuid', value: 125 },
    ]
    const barFills = (host: Element) =>
      [...host.querySelectorAll('rect.lintje-chart__bar')].map((rect) => rect.getAttribute('fill'))
    const host = draw({ kind: 'target-progress', rows, target: 130 })
    expect(barFills(host)).toEqual([DEFAULT_SERIES_COLOR, DEFAULT_SERIES_COLOR])
    // A bar past the axis's 110 leaves no room right of it: the label goes inside.
    expect(labelClasses(host)).toEqual([
      'lintje-chart__data-label--inside',
      'lintje-chart__data-label--inside',
    ])
    const yellow = draw({ kind: 'target-progress', rows, target: 100, color: 'yellow' })
    expect(labelClasses(yellow)).toEqual([
      'lintje-chart__data-label--inside-light',
      'lintje-chart__data-label--inside-light',
    ])
    const all = [...barFills(host), ...barFills(yellow)]
    expect(all).not.toContain('var(--color-attention)')
    expect(all).not.toContain('var(--color-chart-green)')
  })

  it('names the target-progress line a goal and lets a label right of its bar cut it', () => {
    const host = draw({ kind: 'target-progress', rows: [{ label: 'Noord', value: 60 }] })
    const line = host.querySelector('line.lintje-chart__threshold')!
    expect(line.nextElementSibling?.textContent?.trim()).toBe('doel 100%')
    const label = host.querySelector('.lintje-chart__data-label')!
    expect(label.classList).toContain('lintje-chart__data-label--halo')
    // Drawn after the line, so its halo lies over it.
    expect(line.compareDocumentPosition(label) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
})

const axisLabels = (host: Element) =>
  [...host.querySelectorAll('.lintje-chart__axis-label')].map((label) => label.textContent?.trim())

const legendButtons = (host: Element) => [
  ...host.querySelectorAll<HTMLButtonElement>('.lintje-legend__button'),
]

describe('the legend', () => {
  it('shrinks a stacked part switched off out of the stack, on the same axis', () => {
    const host = draw({
      kind: 'stacked-bar',
      labels: ['ma', 'di'],
      series: [
        { label: 'Online', values: [30, 40] },
        { label: 'Balie', values: [10, 20] },
      ],
    })
    const before = axisLabels(host)
    const segments = () => [...host.querySelectorAll('rect.lintje-chart__segment')]
    const nodes = segments()
    legendButtons(host)[0].click()
    // The part keeps its nodes, flat and out of reach, so switched back it does not draw in again.
    expect(segments()).toEqual(nodes)
    const online = segments().filter((_, n) => n % 2 === 0)
    expect(online.map((rect) => rect.getAttribute('height'))).toEqual(['0', '0'])
    expect(online.every((rect) => rect.getAttribute('aria-hidden') === 'true')).toBe(true)
    expect(axisLabels(host)).toEqual(before)
    expect(legendButtons(host)[0].getAttribute('aria-pressed')).toBe('false')
  })

  it('switches either side of a dual-axis chart and its norm off, both axes standing', () => {
    const host = draw({
      kind: 'dual-axis',
      labels: ['ma', 'di'],
      left: { label: 'Aanvragen', values: [10, 20] },
      right: { label: 'Doorlooptijd', values: [3, 4] },
      threshold: 5,
    })
    const before = axisLabels(host)
    const off = (selector: string) =>
      host.querySelector(selector)?.closest('.lintje-chart__series')?.classList.contains('is-off')
    const buttons = legendButtons(host)
    expect(buttons.map((button) => button.textContent?.trim())).toEqual([
      'Aanvragen (linkeras)',
      'Doorlooptijd (rechteras)',
      'Norm 5',
    ])
    buttons[0].click()
    expect(off('rect.lintje-chart__bar')).toBe(true)
    expect(off('.lintje-chart__line')).toBe(false)
    legendButtons(host)[1].click()
    expect(off('.lintje-chart__line')).toBe(true)
    legendButtons(host)[2].click()
    expect(off('line.lintje-chart__threshold')).toBe(true)
    expect(axisLabels(host)).toEqual(before)
  })

  it('writes the dual-axis norm in Dutch with its unit, in the legend and beside its line', () => {
    const host = draw({
      kind: 'dual-axis',
      labels: ['ma', 'di'],
      left: { label: 'Aanvragen', values: [10, 20] },
      right: { label: 'Doorlooptijd', values: [3, 4], unit: 'min' },
      threshold: 7.5,
    })
    expect(legendButtons(host).at(-1)?.textContent?.trim()).toBe('Norm 7,5 min')
    expect(host.querySelector('.lintje-chart__reference text')?.textContent?.trim()).toBe(
      'norm 7,5 min',
    )
  })

  it('narrows a grouped bar switched off, its neighbour closing up, on the same axis', () => {
    const host = draw(
      {
        kind: 'grouped-bar',
        labels: ['ma'],
        series: [
          { label: 'Deze week', values: [30] },
          { label: 'Vorige week', values: [60] },
        ],
      },
      { plotArea: { width: 400, height: 300, left: 40, right: 8, top: 16, bottom: 32 } },
    )
    const before = axisLabels(host)
    const widths = () =>
      [...host.querySelectorAll('rect.lintje-chart__bar')].map((rect) =>
        Number(rect.getAttribute('width')),
      )
    const [first, second] = widths()
    expect(first).toBe(second)
    legendButtons(host)[1].click()
    const [shown, gone] = widths()
    expect(gone).toBe(0)
    expect(shown).toBeGreaterThan(first)
    expect(axisLabels(host)).toEqual(before)
  })

  it('switches nothing in a legend of one series', () => {
    const host = draw({
      kind: 'stacked-bar',
      labels: ['ma'],
      series: [{ label: 'Online', values: [30] }],
    })
    expect(host.querySelector('.lintje-legend__item')).not.toBeNull()
    expect(legendButtons(host)).toHaveLength(0)
  })
})

describe('the no-data key', () => {
  const labels = (host: Element) =>
    [...host.querySelectorAll('.lintje-legend__label')].map((label) => label.textContent?.trim())

  it('ends the dual-axis legend with "Geen gegevens" where it hatches', () => {
    const spec = {
      kind: 'dual-axis' as const,
      labels: ['ma', 'di', 'wo'],
      left: { label: 'Aanvragen', values: [10, 20, 30] },
      right: { label: 'Doorlooptijd', values: [3, 4, 5] },
    }
    expect(labels(draw(spec))).toEqual(['Aanvragen (linkeras)', 'Doorlooptijd (rechteras)'])
    expect(labels(draw({ ...spec, pendingHours: 1 })).at(-1)).toBe('Geen gegevens')
    const gap = draw({ ...spec, left: { label: 'Aanvragen', values: [10, null, 30] } })
    expect(labels(gap).at(-1)).toBe('Geen gegevens')
  })
})

describe('the row charts’ legend', () => {
  const ROWS = [
    { label: 'Noord', value: 8 },
    { label: 'Zuid', value: 12 },
  ]
  /** The tooltip's row labels after Home on the drawing. */
  const tooltipLabels = (host: Element) => {
    const drawing = host.querySelector('svg.lintje-chart__svg') as SVGElement
    drawing.dispatchEvent(new FocusEvent('focus'))
    drawing.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home' }))
    return [...host.querySelectorAll('.lintje-chart-tooltip__row')].map(
      (row) => row.textContent?.replace(/\s+/g, ' ').trim().split(' ')[0],
    )
  }

  it('gives a horizontal-bar norm one switch, and the bars no key', () => {
    const host = draw({ kind: 'horizontal-bar', rows: ROWS, threshold: 10, unit: 'dagen' })
    const buttons = legendButtons(host)
    expect(buttons.map((button) => button.textContent?.trim())).toEqual(['Norm 10 dagen'])
    expect(host.querySelectorAll('.lintje-legend__item')).toHaveLength(1)
    expect(tooltipLabels(host)).toContain('Norm')
    buttons[0].click()
    const group = host
      .querySelector('line.lintje-chart__threshold')
      ?.closest('.lintje-chart__series')
    expect(group?.classList).toContain('is-off')
    expect(tooltipLabels(host)).not.toContain('Norm')
  })

  /** The tooltip's reference row after Home: its words, and whether its key is the dashed line. */
  const referenceRow = (host: Element) => {
    tooltipLabels(host)
    const row = [...host.querySelectorAll('.lintje-chart-tooltip__row')].at(-1)!
    return {
      text: row.textContent?.replace(/\s+/g, ' ').trim(),
      dashed: row.querySelector('.lintje-chart-tooltip__marker--dashed') != null,
    }
  }

  it('draws the norm and the goal in the tooltip as the legend does, dashed', () => {
    const norm = draw({ kind: 'horizontal-bar', rows: ROWS, threshold: 10 })
    expect(referenceRow(norm)).toEqual({ text: 'Norm 10', dashed: true })
    const goal = draw({ kind: 'target-progress', rows: ROWS })
    expect(referenceRow(goal)).toEqual({ text: 'Doel 100%', dashed: true })
  })

  it('names the norm in the tooltip of horizontal bars and two axes as the host does', () => {
    const bars = draw({
      kind: 'horizontal-bar',
      rows: ROWS,
      threshold: 10,
      thresholdLabel: 'termijn',
    })
    expect(referenceRow(bars)).toEqual({ text: 'termijn 10', dashed: true })
    const axes = {
      kind: 'dual-axis' as const,
      labels: ['ma', 'di'],
      left: { label: 'Aanvragen', values: [10, 20] },
      right: { label: 'Doorlooptijd', values: [3, 4], unit: 'min' },
      threshold: 7.5,
    }
    expect(referenceRow(draw(axes))).toEqual({ text: 'Norm 7,5 min', dashed: true })
    const named = draw({ ...axes, thresholdLabel: 'streeftijd' })
    expect(referenceRow(named)).toEqual({ text: 'streeftijd 7,5 min', dashed: true })
    legendButtons(named).at(-1)!.click()
    expect(tooltipLabels(named)).toEqual(['Aanvragen', 'Doorlooptijd'])
  })

  it('names the target-progress goal as the host does, in the line, the legend and the tooltip', () => {
    const host = draw({
      kind: 'target-progress',
      rows: ROWS,
      target: 90,
      targetLabel: 'streefwaarde',
    })
    const line = host.querySelector('line.lintje-chart__threshold')!
    expect(line.nextElementSibling?.textContent?.trim()).toBe('streefwaarde 90%')
    expect(legendButtons(host)[0].textContent?.trim()).toBe('streefwaarde 90%')
    expect(referenceRow(host).text).toBe('streefwaarde 90%')
  })

  it('has no legend for horizontal bars without a norm', () => {
    const host = draw({ kind: 'horizontal-bar', rows: ROWS })
    expect(host.querySelector('.lintje-legend')).toBeNull()
  })

  it('gives the target-progress goal one switch', () => {
    const host = draw({ kind: 'target-progress', rows: [{ label: 'Noord', value: 60 }] })
    const buttons = legendButtons(host)
    expect(buttons.map((button) => button.textContent?.trim())).toEqual(['Doel 100%'])
    expect(tooltipLabels(host)).toContain('Doel')
    buttons[0].click()
    const group = host
      .querySelector('line.lintje-chart__threshold')
      ?.closest('.lintje-chart__series')
    expect(group?.classList).toContain('is-off')
    expect(tooltipLabels(host)).not.toContain('Doel')
  })
})

describe('the row charts’ base line', () => {
  const ROWS = [
    { label: 'Noord', value: 8 },
    { label: 'Zuid', value: 12 },
  ]

  it.each([
    ['horizontal-bar', { kind: 'horizontal-bar', rows: ROWS, threshold: 10 }],
    ['target-progress', { kind: 'target-progress', rows: ROWS }],
  ] as const)('draws one zero line where the %s bars start', (_kind, spec) => {
    const host = draw(spec)
    const lines = host.querySelectorAll('line.lintje-chart__row-base')
    expect(lines).toHaveLength(1)
    const x = lines[0].getAttribute('x1')
    expect(lines[0].getAttribute('x2')).toBe(x)
    const bars = [...host.querySelectorAll('rect.lintje-chart__bar--horizontal')]
    expect(bars.length).toBe(ROWS.length)
    for (const bar of bars) expect(bar.getAttribute('x')).toBe(x)
  })
})

describe('the totals and the hover of the bars', () => {
  it('writes no total of 0 over a stack whose parts are all switched off', () => {
    const controller = new ChartController(() => {})
    controller.hiddenSeries = ['A', 'B']
    const host = draw(
      {
        kind: 'stacked-bar',
        labels: ['ma'],
        series: [
          { label: 'A', values: [3] },
          { label: 'B', values: [4] },
        ],
      },
      { controller },
    )
    const totals = [...host.querySelectorAll('.lintje-chart__series:not(.is-off) text')]
    expect(totals.map((text) => text.textContent?.trim())).not.toContain('0')
  })

  it('centres the pointed-at area of a dual-axis bar on that bar', () => {
    const host = draw({
      kind: 'dual-axis',
      labels: ['w1', 'w2', 'w3'],
      left: { label: 'Zaken', values: [1, 2, 3] },
      right: { label: 'Dagen', values: [3, 2, 1] },
    })
    const centre = (rect: Element) =>
      Number(rect.getAttribute('x')) + Number(rect.getAttribute('width')) / 2
    const bars = [...host.querySelectorAll('.lintje-chart__bar')].map(centre)
    const areas = [...host.querySelectorAll('rect[fill="transparent"]')].map(centre)
    expect(areas).toHaveLength(3)
    areas.forEach((x, i) => expect(x).toBeCloseTo(bars[i], 3))
  })
})
