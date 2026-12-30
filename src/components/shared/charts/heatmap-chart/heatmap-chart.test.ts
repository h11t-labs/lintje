/**
 * The heatmap's grid: an empty cell says "geen meting" in words, a cell carries its class colour
 * as a custom property so a cell of a class switched off fades its fill and not its figure, and
 * on a phone a wide grid without a phone grid of the host's turns on its side (rule 9). The grid
 * is one Tab stop whose arrow keys walk the cells with the tooltip, as every chart's drawing.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { render } from 'lit'
import { afterEach, describe, expect, it } from 'vitest'
import { frames } from '../../../../core/test-frames'
import { ChartController, type ChartOptions } from '../shared/controller'
import { phoneGrid, renderHeatmap } from './heatmap-chart'
import type { ChartSpec } from '../shared/types'

type HeatmapSpec = Extract<ChartSpec, { kind: 'heatmap' }>

const SPEC: HeatmapSpec = {
  kind: 'heatmap',
  columnLabels: ['0', '1', '2', '3'],
  rowLabels: ['ma', 'di'],
  values: [
    [1, 2, null, 4],
    [5, 6, 7, 8],
  ],
}

function draw(
  spec: HeatmapSpec,
  mobile = false,
  extra: Partial<ChartOptions> = {},
): { host: HTMLElement; controller: ChartController } {
  const host = document.createElement('div')
  document.body.append(host)
  const options: ChartOptions = {
    controller: new ChartController(() => render(renderHeatmap(spec, options), host)),
    description: 'Een rooster.',
    mobile,
    ...extra,
  }
  render(renderHeatmap(spec, options), host)
  return { host, controller: options.controller }
}

const gridOf = (host: Element) => host.querySelector<HTMLElement>('.lintje-heatmap__grid')!
/** A key on the grid itself, as the keyboard sends it there. */
const key = (host: Element, name: string) =>
  gridOf(host).dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }))
const title = (host: Element) =>
  host.querySelector('.lintje-chart-tooltip__title')?.textContent?.trim()
const status = (host: Element) => host.querySelector('[role="status"]')?.textContent?.trim()

const CSS = readFileSync(
  resolve('src/components/shared/charts/heatmap-chart/heatmap-chart.css'),
  'utf8',
)
/** The declarations of the rule whose selector list is exactly `selector`. */
const rule = (selector: string) =>
  new RegExp(`(^|\\n)${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{([^}]*)\\}`).exec(
    CSS,
  )?.[2] ?? ''

afterEach(() => {
  document.body.innerHTML = ''
})

describe('the heatmap', () => {
  it('takes small as compact, and an explicit compact before it', () => {
    expect(gridOf(draw({ ...SPEC, small: true }).host).classList).toContain('is-compact')
    document.body.innerHTML = ''
    const grid = gridOf(draw({ ...SPEC, compact: false, small: true }).host)
    expect(grid.classList).not.toContain('is-compact')
  })

  it('says "geen meting" in an empty cell in words, not only in a title', () => {
    const { host } = draw(SPEC)
    const empty = host.querySelector('.lintje-heatmap__cell.is-empty')
    expect(empty?.querySelector('.visually-hidden')?.textContent).toBe('geen meting')
  })

  it('hands a cell its class colour as a custom property', () => {
    const { host } = draw(SPEC)
    const cell = host.querySelector<HTMLElement>('button.lintje-heatmap__cell')
    expect(cell?.style.getPropertyValue('--lintje-cell')).toMatch(/^var\(--color-chart-seq-\d\)$/)
  })

  it('fades a dimmed or muted cell by its fill, never its figure', () => {
    for (const state of ['is-dimmed', 'is-muted']) {
      const declarations = rule(`.lintje-heatmap__cell.${state}`)
      expect(declarations).toContain('color-mix(in srgb, var(--lintje-cell)')
      expect(declarations).not.toContain('opacity')
    }
  })

  it('switches a class off in the legend above the grid, and dims its cells', () => {
    const { host } = draw(SPEC)
    const legend = host.querySelector('.lintje-heatmap > .lintje-legend')
    expect(legend?.nextElementSibling?.matches('.lintje-heatmap__grid')).toBe(true)
    const buttons = [...legend!.querySelectorAll<HTMLButtonElement>('.lintje-legend__button')]
    expect(buttons.length).toBeGreaterThan(1)
    expect(host.querySelector('.lintje-heatmap__cell.is-dimmed')).toBeNull()
    buttons[0].click()
    expect(buttons[0].getAttribute('aria-pressed')).toBe('false')
    // The cell of value 1 is in the lowest class; it dims, it does not go.
    const lowest = host.querySelector('button.lintje-heatmap__cell')
    expect(lowest?.classList).toContain('is-dimmed')
    expect(host.querySelectorAll('button.lintje-heatmap__cell')).toHaveLength(7)
  })

  it('writes white only on the darkest class: ink reaches 4.5:1 on the fourth rung, white does not', () => {
    expect(rule('.lintje-heatmap__cell--class-4')).toContain('--color-text-on-fill')
    expect(CSS).not.toMatch(/\.lintje-heatmap__cell--class-3[^{]*\{[^}]*on-fill/)
  })

  it('turns a wide grid on its side on a phone, its drilldowns with it', () => {
    const links = SPEC.values.map((row, r) =>
      row.map((_, c) => ({ id: `${r}-${c}`, href: `/h?c=${r}-${c}` })),
    )
    const grid = phoneGrid({ ...SPEC, links })
    expect(grid?.columnLabels).toEqual(['ma', 'di'])
    expect(grid?.rowLabels).toEqual(['0', '1', '2', '3'])
    expect(grid?.values[2]).toEqual([null, 7])
    expect(grid?.links?.[3][1]).toEqual({ id: '1-3', href: '/h?c=1-3' })

    const { host } = draw(SPEC, true)
    expect(host.querySelectorAll('tbody tr')).toHaveLength(4)
  })

  it('keeps the host’s own phone grid, and a grid that is already tall', () => {
    const own = { columnLabels: ['x'], rowLabels: ['y'], values: [[1]] }
    expect(phoneGrid({ ...SPEC, mobile: own })).toBe(own)
    expect(
      phoneGrid({ ...SPEC, columnLabels: ['a'], rowLabels: ['b', 'c'], values: [[1], [2]] }),
    ).toBeUndefined()
  })

  it('is one Tab stop: the grid, not each cell', () => {
    const { host } = draw(SPEC)
    expect(gridOf(host).getAttribute('tabindex')).toBe('0')
    const cells = [...host.querySelectorAll('button.lintje-heatmap__cell')]
    expect(cells).toHaveLength(7)
    for (const cell of cells) expect(cell.getAttribute('tabindex')).toBe('-1')
  })

  it('walks the cells with the arrow keys: left and right in a row, up and down a column', () => {
    const { host } = draw(SPEC)
    key(host, 'ArrowRight')
    expect(title(host)).toBe('ma · 0')
    expect(status(host)).toMatch(/^ma 0: 1, klasse \S/)
    key(host, 'ArrowDown')
    expect(title(host)).toBe('di · 0')
    key(host, 'ArrowLeft')
    expect(title(host)).toBe('di · 0')
    key(host, 'End')
    expect(title(host)).toBe('di · 3')
    key(host, 'ArrowRight')
    expect(title(host)).toBe('di · 3')
    key(host, 'ArrowDown')
    expect(title(host)).toBe('di · 3')
    key(host, 'ArrowUp')
    expect(title(host)).toBe('ma · 3')
    key(host, 'Home')
    expect(title(host)).toBe('ma · 0')
  })

  it('stops on an empty cell too, and says "geen meting"', () => {
    const { host } = draw(SPEC)
    key(host, 'ArrowRight')
    key(host, 'ArrowRight')
    key(host, 'ArrowRight')
    expect(title(host)).toBe('ma · 2')
    expect(status(host)).toBe('ma · 2: geen meting')
  })

  it('marks the cell the keys stand on, for the ring', () => {
    const { host } = draw(SPEC)
    key(host, 'ArrowRight')
    key(host, 'ArrowRight')
    const hovered = host.querySelectorAll('.lintje-heatmap__cell.is-hovered')
    expect(hovered).toHaveLength(1)
    expect(hovered[0].getAttribute('aria-label')).toMatch(/^ma 1: 2, klasse \S/)
  })

  it('chooses the cell the keys stand on with Enter or space, and says it', async () => {
    const { host } = draw(SPEC)
    key(host, 'ArrowRight')
    key(host, 'Enter')
    const first = host.querySelector('button.lintje-heatmap__cell')
    expect(first?.getAttribute('aria-pressed')).toBe('true')
    expect(host.querySelector('.lintje-heatmap__selection')?.textContent).toContain('ma 0')
    await frames()
    expect(status(host)).toBe('ma 0 gekozen')
    key(host, ' ')
    expect(first?.getAttribute('aria-pressed')).toBe('false')
    expect(host.querySelector('.lintje-heatmap__selection')).toBeNull()
    await frames()
    expect(status(host)).toBe('Keuze opgeheven')
  })

  it('hands the grid the focus when a cell is clicked, so the keys go on from it', () => {
    const { host } = draw(SPEC)
    const cells = host.querySelectorAll<HTMLButtonElement>('button.lintje-heatmap__cell')
    cells[1].click()
    expect(cells[1].getAttribute('aria-pressed')).toBe('true')
    expect(document.activeElement).toBe(gridOf(host))
    key(host, 'ArrowRight')
    expect(title(host)).toBe('ma · 2')
  })

  it('keeps a cell that drills its own stop, chosen once from the grid', () => {
    const picked: string[] = []
    const links = SPEC.values.map((row, r) =>
      row.map((_, c) => (r === 0 && c === 0 ? { id: 'ma-0', href: '/h?c=ma-0' } : null)),
    )
    const { host } = draw({ ...SPEC, links }, false, {
      onSelect: (mark) => picked.push(mark.id),
      selectedId: null,
    })
    const drills = host.querySelector('[data-mark-id="ma-0"]')
    expect(drills?.getAttribute('tabindex')).toBe('0')
    key(host, 'ArrowRight')
    key(host, 'Enter')
    expect(picked).toEqual(['ma-0'])
    // The button activates itself; the grid leaves a key on it alone.
    drills?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    expect(picked).toEqual(['ma-0'])
  })

  it('walks the phone grid by its own columns', () => {
    const { host } = draw(SPEC, true)
    key(host, 'ArrowRight')
    key(host, 'ArrowDown')
    expect(title(host)).toBe('1 · ma')
  })
})

describe('the chosen cell of a heatmap', () => {
  const cells = (host: Element) => [
    ...host.querySelectorAll<HTMLElement>('.lintje-heatmap__cell.is-selected'),
  ]
  const named = (host: Element) => cells(host).map((cell) => cell.getAttribute('aria-label'))

  it('stays the same cell when the grid turns and when rows come before it', () => {
    let spec = SPEC
    let mobile = false
    const host = document.createElement('div')
    document.body.append(host)
    const controller = new ChartController(() => redraw())
    const redraw = () =>
      render(renderHeatmap(spec, { controller, description: 'Een rooster.', mobile }), host)
    redraw()
    const target = [...host.querySelectorAll<HTMLElement>('.lintje-heatmap__cell')].find(
      (cell) => cell.textContent?.trim() === '6',
    )!
    target.click()
    redraw()
    expect(cells(host).map((cell) => cell.textContent?.trim())).toEqual(['6'])
    mobile = true
    redraw()
    expect(
      cells(host).map((cell) => cell.textContent?.trim()),
      named(host).join(),
    ).toEqual(['6'])
    mobile = false
    spec = { ...SPEC, rowLabels: ['zo', ...SPEC.rowLabels], values: [[0, 0, 0, 0], ...SPEC.values] }
    redraw()
    expect(cells(host).map((cell) => cell.textContent?.trim())).toEqual(['6'])
    // A row that left takes the choice with it.
    spec = { ...SPEC, rowLabels: ['ma'], values: [SPEC.values[0]] }
    redraw()
    expect(cells(host)).toEqual([])
  })

  it("finds the cell in the host's own phone grid, whichever way that stands", () => {
    const values = [
      [1, 2],
      [3, 4],
    ]
    const own = { rowLabels: ['ma', 'di'], columnLabels: ['9', '10'], values }
    const crossed = {
      rowLabels: ['9', '10'],
      columnLabels: ['ma', 'di'],
      values: [
        [1, 3],
        [2, 4],
      ],
    }
    for (const phone of [own, crossed]) {
      const host = document.createElement('div')
      document.body.append(host)
      let mobile = false
      const controller = new ChartController(() => {})
      const redraw = () =>
        render(
          renderHeatmap(
            { ...SPEC, ...own, mobile: phone },
            { controller, description: 'Een rooster.', mobile },
          ),
          host,
        )
      redraw()
      host.querySelectorAll<HTMLElement>('.lintje-heatmap__cell')[1]!.click()
      mobile = true
      redraw()
      expect(cells(host).map((cell) => cell.textContent?.trim())).toEqual(['2'])
    }
  })
})
