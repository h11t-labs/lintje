/**
 * The scatter plot: a series is a colour and its shape (rule 13), a point has an edge in the
 * surface (dark yellow its dark edge), a point without both values is not drawn (rule 15), the
 * named points' labels show all or none, the norm is dashed, and a point with a href is a button.
 */
import { render } from 'lit'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ChartController, POINTER_GRACE, type ChartOptions } from '../shared/controller'
import { placeDataLabels, renderScatterChart } from './scatter-chart'
import type { ChartSpec } from '../shared/types'

type ScatterSpec = Extract<ChartSpec, { kind: 'scatter' }>

function draw(spec: ScatterSpec, extra: Partial<ChartOptions> = {}) {
  const host = document.createElement('div')
  document.body.append(host)
  const options: ChartOptions = {
    controller: new ChartController(() => render(renderScatterChart(spec, options), host)),
    description: 'Een spreiding.',
    ...extra,
  }
  render(renderScatterChart(spec, options), host)
  // Once more at the width the first render measured, as the ResizeObserver would.
  options.controller.requestUpdate()
  return { host, controller: options.controller }
}

const SPEC: ScatterSpec = {
  kind: 'scatter',
  axisTitle: 'wachttijd',
  unit: 'min',
  xTitle: 'aanvragen',
  series: [
    {
      label: 'Loket',
      points: [
        { label: 'Utrecht', x: 150, y: 12 },
        { label: 'Arnhem', x: 90, y: 8 },
        { label: 'Zwolle', x: 60, y: null },
      ],
    },
    { label: 'Servicepunt', points: [{ label: 'Breda', x: 60, y: 6 }] },
  ],
}

const points = (host: Element) => [...host.querySelectorAll('path.lintje-chart__mark:not(.is-off)')]

/** The centre of a circle mark, from its path (`M cx-r cy a …`); happy-dom lays nothing out. */
function centre(mark: Element): [number, number] {
  const [x, y] = (mark.getAttribute('d') ?? '').slice(2).split(' ').map(Number)
  return [x + 4.5, y]
}

/** A pointer event on the drawing's one target; its box is at 0, 0, so client is drawing. */
function hit(host: Element, type: string, clientX: number, clientY: number): void {
  host
    .querySelector('.lintje-chart__hit')!
    .dispatchEvent(new MouseEvent(type, { bubbles: true, clientX, clientY }))
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('the scatter plot', () => {
  it('gives each series the next data colour and that colour’s shape', () => {
    const { host } = draw(SPEC)
    const fills = points(host).map((point) => point.getAttribute('fill'))
    expect(fills).toEqual([
      'var(--color-chart-dark-yellow)',
      'var(--color-chart-sky-blue)',
      'var(--color-chart-sky-blue)',
    ])
    // Sky blue is a circle (an arc), dark yellow a square (four corners).
    expect(points(host)[1].getAttribute('d')).toContain(' a ')
    expect(points(host)[0].getAttribute('d')?.match(/L/g)).toHaveLength(3)
    const symbols = [...host.querySelectorAll('.lintje-legend__marker--symbol path')]
    expect(symbols.map((symbol) => symbol.getAttribute('d'))).toHaveLength(2)
  })

  it('edges a point in the surface, and a dark-yellow one in its dark edge', () => {
    const { host } = draw(SPEC)
    const [yellow, blue] = points(host)
    expect(blue.classList.contains('lintje-chart__segment')).toBe(true)
    expect(yellow.classList.contains('lintje-chart__segment')).toBe(false)
    expect(yellow.getAttribute('stroke')).toBe('var(--color-chart-dark-yellow-edge)')
  })

  it('edges a mint-green point, and its legend shape, in its dark edge', () => {
    const { host } = draw({
      ...SPEC,
      series: [{ ...SPEC.series[0], color: 'mint-green' }, SPEC.series[1]],
    })
    const edge = 'var(--color-chart-mint-green-edge)'
    const mint = points(host).filter(
      (point) => point.getAttribute('fill') === 'var(--color-chart-mint-green)',
    )
    expect(mint.map((point) => point.getAttribute('stroke'))).toEqual([edge, edge])
    const shapes = [...host.querySelectorAll('.lintje-legend__marker--symbol path')]
    expect(shapes.map((shape) => shape.getAttribute('stroke'))).toContain(edge)
  })

  it('draws no point without both values, never at 0', () => {
    const { host } = draw(SPEC)
    expect(points(host)).toHaveLength(3)
  })

  it('switches a series and the norm off from the legend, on the same axes', () => {
    const { host } = draw({ ...SPEC, threshold: 10 })
    const axes = () =>
      [...host.querySelectorAll('.lintje-chart__axis-label')].map((label) => label.textContent)
    const before = axes()
    const buttons = [...host.querySelectorAll<HTMLButtonElement>('.lintje-legend__button')]
    expect(buttons.map((button) => button.textContent?.trim())).toEqual([
      'Loket',
      'Servicepunt',
      'Norm 10 min',
    ])
    buttons[0].click()
    expect(points(host)).toHaveLength(1)
    expect(axes()).toEqual(before)
    buttons[2].click()
    expect(host.querySelector('.lintje-chart__reference')?.parentElement?.classList).toContain(
      'is-off',
    )
  })

  it('keeps every point its node under the pointer, the arrow keys and the legend', () => {
    const { host } = draw({ ...SPEC, threshold: 10 })
    const nodes = () => [...host.querySelectorAll('path.lintje-chart__point')]
    const before = nodes()
    expect(before).toHaveLength(3)
    // In the order of x, each with its place in the draw-in.
    expect(
      before.map((node) => (node as SVGElement).style.getPropertyValue('--lintje-stagger')),
    ).toEqual(['0', '0.5', '1'])
    const drawing = host.querySelector('svg[tabindex="0"]') as SVGSVGElement
    drawing.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    points(host)[1].dispatchEvent(new MouseEvent('mousemove', { bubbles: true }))
    const legend = host.querySelectorAll<HTMLButtonElement>('.lintje-legend__button')
    legend[0].click()
    expect(nodes()).toEqual(before)
    expect(nodes().filter((node) => node.classList.contains('is-off'))).toHaveLength(2)
    legend[0].click()
    expect(nodes()).toEqual(before)
    expect(points(host)).toHaveLength(3)
  })

  it('brings the norm in with its label, as a reference', () => {
    const { host } = draw({ ...SPEC, threshold: 10 })
    const reference = host.querySelector('.lintje-chart__reference')
    expect(reference?.querySelector('line.lintje-chart__threshold')).not.toBeNull()
    expect(reference?.textContent).toContain('norm 10 min')
  })

  it('draws the norm dashed, with its value and unit', () => {
    const { host } = draw({ ...SPEC, threshold: 10 })
    expect(host.querySelector('line.lintje-chart__threshold')).not.toBeNull()
    expect(host.textContent).toContain('norm 10 min')
  })

  it('shows the named points’ labels, and none when one does not fit', () => {
    const shown = draw({ ...SPEC, dataLabels: ['Arnhem', 'Breda'] }).host
    const labels = [...shown.querySelectorAll('.lintje-chart__data-label')]
    expect(labels.map((label) => label.textContent?.trim())).toEqual(['Breda', 'Arnhem'])
    document.body.innerHTML = ''
    // Utrecht on the top line of the axis: its label would stand above the drawing.
    const top: ScatterSpec = {
      ...SPEC,
      series: [
        {
          label: 'Loket',
          points: [
            { label: 'Utrecht', x: 150, y: 20 },
            { label: 'Arnhem', x: 90, y: 8 },
          ],
        },
      ],
    }
    const none = draw({ ...top, dataLabels: ['Arnhem', 'Utrecht'] }).host
    expect(none.querySelectorAll('.lintje-chart__data-label')).toHaveLength(0)
  })

  it('names points with namedPoints, which beats the old dataLabels', () => {
    const texts = (host: HTMLElement) =>
      [...host.querySelectorAll('.lintje-chart__data-label')].map((label) =>
        label.textContent?.trim(),
      )
    expect(texts(draw({ ...SPEC, namedPoints: ['Arnhem', 'Breda'] }).host)).toEqual([
      'Breda',
      'Arnhem',
    ])
    document.body.innerHTML = ''
    expect(texts(draw({ ...SPEC, namedPoints: ['Breda'], dataLabels: ['Arnhem'] }).host)).toEqual([
      'Breda',
    ])
  })

  it('names the point, its series and both values with their units in the tooltip', () => {
    const { host } = draw(SPEC)
    const drawing = host.querySelector('svg[tabindex="0"]') as SVGSVGElement
    drawing.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
    expect(host.querySelector('.lintje-chart-tooltip__title')?.textContent).toBe('Utrecht')
    expect(host.querySelector('.lintje-chart-tooltip__marker--symbol')).not.toBeNull()
    expect(host.querySelector('[role="status"]')?.textContent).toBe(
      'Utrecht: Loket, Aanvragen 150, Wachttijd 12 min',
    )
    expect(host.querySelector('.lintje-chart__hover-point')).not.toBeNull()
  })

  it('names the norm in the tooltip with its dashed key, and not in the name of every point', () => {
    const series = [{ label: 'Loket', points: [{ label: 'Utrecht', x: 150, y: 12, href: '?u' }] }]
    const { host } = draw(
      { ...SPEC, series, threshold: 10, thresholdLabel: 'streeftijd' },
      { onSelect: vi.fn() },
    )
    const rows = () => [...host.querySelectorAll('.lintje-chart-tooltip__row')]
    const drawing = host.querySelector('svg[tabindex="0"]') as SVGSVGElement
    const end = () =>
      drawing.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
    end()
    expect(rows().at(-1)!.textContent?.replace(/\s+/g, ' ').trim()).toBe('streeftijd 10 min')
    expect(rows().at(-1)!.querySelector('.lintje-chart-tooltip__marker--dashed')).not.toBeNull()
    expect(points(host)[0].getAttribute('aria-label')).not.toContain('streeftijd')
    // Switched off, the line and its row both go.
    ;[...host.querySelectorAll<HTMLButtonElement>('.lintje-legend__button')].at(-1)!.click()
    end()
    expect(rows()).toHaveLength(3)
  })

  it('makes a point with a href a link that selects it', () => {
    const onSelect = vi.fn()
    const { host } = draw(
      {
        ...SPEC,
        series: [
          {
            label: 'Loket',
            points: [{ label: 'Utrecht', x: 1, y: 2, id: 'utr', href: '?loket=utr' }],
          },
        ],
      },
      { onSelect },
    )
    expect(host.querySelector('svg.lintje-chart__svg')?.getAttribute('role')).toBe('group')
    const button = host.querySelector('[role="link"]') as SVGElement
    expect(button.getAttribute('aria-label')).toBe('Utrecht: Loket, Aanvragen 1, Wachttijd 2 min')
    button.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    expect(onSelect).toHaveBeenCalledWith({ id: 'utr', label: 'Utrecht', href: '?loket=utr' })
    // Beside it, within half of --h-target, the drawing's one target takes the click for it.
    const [cx, cy] = centre(button)
    hit(host, 'click', cx + 12, cy)
    expect(onSelect).toHaveBeenCalledTimes(2)
  })

  it('keeps a point its own where it is drawn, and gives the space between to the nearest', () => {
    const onSelect = vi.fn()
    const { host } = draw(
      {
        ...SPEC,
        series: [
          {
            label: 'Loket',
            points: [
              { label: 'Breda', x: 100, y: 5, href: '?loket=bda' },
              { label: 'Zwolle', x: 112, y: 5, href: '?loket=zwo' },
            ],
          },
        ],
      },
      { onSelect },
    )
    const [breda, zwolle] = points(host)
    const [bx, by] = centre(breda)
    const [zx] = centre(zwolle)
    expect(zx - bx).toBeGreaterThan(9)
    expect(zx - bx).toBeLessThan(24)
    const title = () => host.querySelector('.lintje-chart-tooltip__title')?.textContent

    // On the drawn mark, that mark; Zwolle's reach does not cover Breda.
    breda.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: bx, clientY: by }))
    expect(title()).toBe('Breda')
    breda.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    expect(onSelect).toHaveBeenLastCalledWith(expect.objectContaining({ label: 'Breda' }))

    // Between and around them, the nearest; the tooltip follows once the pointer rests.
    hit(host, 'mousemove', bx - 10, by)
    expect(title()).toBe('Breda')
    vi.useFakeTimers()
    hit(host, 'mousemove', zx + 10, by)
    expect(title()).toBe('Breda')
    vi.advanceTimersByTime(POINTER_GRACE)
    vi.useRealTimers()
    expect(title()).toBe('Zwolle')
    hit(host, 'click', zx + 10, by)
    expect(onSelect).toHaveBeenLastCalledWith(expect.objectContaining({ label: 'Zwolle' }))

    // Beyond half of --h-target, nothing, once the pointer could not be on its way to it.
    vi.useFakeTimers()
    hit(host, 'mousemove', bx, by + 40)
    vi.advanceTimersByTime(POINTER_GRACE)
    vi.useRealTimers()
    expect(title()).toBeUndefined()
  })

  it('tells a name in two series apart without an id', () => {
    const onSelect = vi.fn()
    const { host } = draw(
      {
        ...SPEC,
        series: [
          { label: 'Loket', points: [{ label: 'Utrecht', x: 1, y: 2, href: '?a' }] },
          { label: 'Servicepunt', points: [{ label: 'Utrecht', x: 5, y: 2, href: '?b' }] },
        ],
      },
      { onSelect },
    )
    const ids = points(host).map((point) => point.getAttribute('data-mark-id'))
    expect(ids).toEqual(['Loket · Utrecht', 'Servicepunt · Utrecht'])
  })

  it('shows no labels where two named labels, or a label and a point, would meet', () => {
    const close: ScatterSpec = {
      ...SPEC,
      series: [
        {
          label: 'Loket',
          points: [
            { label: 'Breda', x: 100, y: 5 },
            { label: 'Zwolle', x: 103, y: 5.2 },
            { label: 'Delft', x: 60, y: 9 },
          ],
        },
      ],
    }
    const labels = (host: Element) => host.querySelectorAll('.lintje-chart__data-label')
    expect(labels(draw({ ...close, dataLabels: ['Breda', 'Zwolle'] }).host)).toHaveLength(0)
    document.body.innerHTML = ''
    expect(labels(draw({ ...close, dataLabels: ['Delft'] }).host)).toHaveLength(1)
    document.body.innerHTML = ''
    // Gouda stands just above-left of Breda, where Breda's label would go; right is no room.
    const covered: ScatterSpec = {
      ...SPEC,
      series: [
        {
          label: 'Loket',
          points: [
            { label: 'Breda', x: 100, y: 5 },
            { label: 'Gouda', x: 90, y: 5.3 },
          ],
        },
      ],
    }
    expect(labels(draw({ ...covered, dataLabels: ['Breda'] }).host)).toHaveLength(0)
  })

  it('edges a dark-yellow hover point with a class, so forced colours keep it', () => {
    const { host } = draw({
      ...SPEC,
      series: [
        { label: 'Servicepunt', color: 'dark-yellow', points: [{ label: 'Breda', x: 6, y: 6 }] },
      ],
    })
    const drawing = host.querySelector('svg[tabindex="0"]') as SVGSVGElement
    drawing.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }))
    const casing = host.querySelector('.lintje-chart__hover-casing')
    expect(casing?.getAttribute('stroke')).toBe('var(--color-chart-dark-yellow-edge)')
  })
})

/**
 * In px: the norm at 100 with its word at the left, a drawing of 400 × 300. Without a canvas
 * a character is 6.5 px wide, so 'Loket D' is 45.5.
 */
describe('a point’s label beside the norm', () => {
  const area = { width: 400, height: 300, left: 40, right: 20, top: 20, bottom: 44 }
  const norm = { y: 100, word: { left: 46, right: 117, top: 82, bottom: 97 } }
  const place = (
    points: [label: string, x: number, y: number][],
    names = ['Loket D'],
    line: typeof norm | null = norm,
  ) =>
    placeDataLabels(
      points.map(([label, x, y]) => ({ label, x, y })),
      names,
      area,
      '',
      line ?? undefined,
    ).map(({ label, x, y, anchor }) => [label, x, y, anchor])

  it('goes below a point just under the line, whose label above would stand on it', () => {
    expect(place([['Loket D', 200, 112]])).toEqual([['Loket D', 192, 130, 'end']])
    expect(place([['Loket D', 200, 112]], ['Loket D'], null)).toEqual([
      ['Loket D', 192, 103, 'end'],
    ])
  })

  it('stays above a point just over the line, and above one further under it', () => {
    expect(place([['Loket D', 200, 94]])).toEqual([['Loket D', 192, 85, 'end']])
    expect(place([['Loket D', 200, 130]])).toEqual([['Loket D', 192, 121, 'end']])
  })

  it('goes below-right where a point or another label has the room below-left', () => {
    expect(
      place([
        ['Loket C', 170, 125],
        ['Loket D', 200, 112],
      ]),
    ).toEqual([['Loket D', 208, 130, 'start']])
  })

  it('stands on the line in its halo where there is no room below', () => {
    expect(
      place([
        ['Loket C', 170, 125],
        ['Loket D', 200, 112],
        ['Loket E', 230, 125],
      ]),
    ).toEqual([['Loket D', 192, 103, 'end']])
  })

  it('stands on the line rather than below the plot', () => {
    const low = { y: 242, word: { left: 46, right: 117, top: 224, bottom: 239 } }
    expect(place([['Loket D', 200, 250]], ['Loket D'], low)).toEqual([['Loket D', 192, 241, 'end']])
  })

  it('never covers the norm’s word', () => {
    // Over the line at the left: the word has the room above the point, so it goes below.
    expect(place([['Loket D', 60, 99]])).toEqual([['Loket D', 68, 117, 'start']])
    // With that room taken too, none shows: on the word neither could be read.
    expect(
      place([
        ['Loket D', 60, 99],
        ['Loket C', 80, 112],
      ]),
    ).toEqual([])
  })

  it('leaves a later label its room, so moving one never hides them all', () => {
    // Below its point Loket D would take the one place Loket E has.
    const both = place(
      [
        ['Loket D', 200, 112],
        ['Loket E', 203, 140],
        ['p', 225, 125],
      ],
      ['Loket D', 'Loket E'],
    )
    expect(both).toEqual([
      ['Loket D', 192, 103, 'end'],
      ['Loket E', 195, 131, 'end'],
    ])
  })

  it('measures the norm’s own line and word in the chart, and not once it is switched off', () => {
    const { host } = draw({ ...SPEC, threshold: 13, namedPoints: ['Utrecht'] })
    const utrecht = centre(points(host).at(-1)!)[1]
    const label = () => Number(host.querySelector('.lintje-chart__data-label')!.getAttribute('y'))
    expect(label()).toBe(utrecht + 18)
    const legend = [...host.querySelectorAll<HTMLButtonElement>('.lintje-legend__button')]
    legend.at(-1)!.click()
    expect(label()).toBe(utrecht - 9)
  })
})
