/**
 * A chart mark in a browser: the scatter plot's one pointer target, a small bar's target in its
 * column, and the keyboard's ring, never the box the browser draws on a click nor one a chosen
 * heatmap cell hides. A pie's drawing takes the focus from Tab. The image
 * of a chart: what the screen shows, composed as one `<svg>`, and that as a PNG.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { page, server, userEvent } from 'vitest/browser'
import { chartImage } from '../../shared/download'
import { TAB } from '../../../core/test-keys'
import './chart'
import type { LintjeChart } from './chart'
import type { ChartSpec } from '../../shared/charts/shared/types'
import { frames } from '../../../core/test-frames'

async function mount(): Promise<LintjeChart> {
  const tile = document.createElement('lintje-chart')
  tile.data = {
    title: 'Aanvragen per regio',
    description: 'Noord 12, Zuid 8.',
    chart: {
      kind: 'pie',
      segments: [
        { label: 'Noord', value: 12, id: 'noord', href: '/p?r=noord' },
        { label: 'Zuid', value: 8, id: 'zuid', href: '/p?r=zuid' },
      ],
    },
  }
  // The host keeps the page: a mark with an `href` goes there unless its event is cancelled.
  tile.addEventListener('lintje-mark-select', (event) => event.preventDefault())
  document.body.append(tile)
  await tile.updateComplete
  await expect.poll(() => slice(tile)?.getClientRects().length ?? 0).toBeGreaterThan(0)
  return tile
}

const slice = (tile: LintjeChart): SVGElement | null =>
  tile.shadowRoot!.querySelector<SVGElement>('[data-mark-id="noord"]')

afterEach(() => {
  document.body.replaceChildren()
  delete document.documentElement.dataset.mode
  vi.restoreAllMocks()
})

// Two scatter points closer than half of --h-target: each is itself where it is drawn, and the
// space beside it is the nearest point's.
describe('a scatter point under the pointer', () => {
  async function scatter(): Promise<{ tile: LintjeChart; picked: string[] }> {
    const tile = document.createElement('lintje-chart')
    tile.style.display = 'block'
    tile.style.width = '600px'
    tile.data = {
      title: 'Wachttijd tegen drukte',
      description: 'Breda en Zwolle liggen dicht bij elkaar.',
      chart: {
        kind: 'scatter',
        axisTitle: 'wachttijd',
        xTitle: 'aanvragen',
        series: [
          {
            label: 'Loket',
            points: [
              { label: 'Breda', x: 100, y: 6, id: 'bda', href: '?loket=bda' },
              { label: 'Zwolle', x: 104, y: 6, id: 'zwo', href: '?loket=zwo' },
            ],
          },
        ],
      },
    }
    const picked: string[] = []
    tile.addEventListener('lintje-mark-select', (event) => {
      event.preventDefault()
      picked.push(String((event as CustomEvent<{ id: string | null }>).detail.id))
    })
    document.body.append(tile)
    await tile.updateComplete
    await expect.poll(() => point(tile, 'zwo')?.getClientRects().length ?? 0).toBeGreaterThan(0)
    return { tile, picked }
  }

  const point = (tile: LintjeChart, id: string): SVGElement | null =>
    tile.shadowRoot!.querySelector<SVGElement>(`[data-mark-id="${id}"]`)

  const centre = (element: Element) => {
    const box = element.getBoundingClientRect()
    return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
  }

  it('is itself where it is drawn, for the hit test, the tooltip and the click', async () => {
    const { tile, picked } = await scatter()
    const breda = point(tile, 'bda')!
    const zwolle = point(tile, 'zwo')!
    const gap = centre(zwolle).x - centre(breda).x
    expect(gap).toBeGreaterThan(9)
    expect(gap).toBeLessThan(24)
    for (const [mark, label] of [
      [breda, 'Breda'],
      [zwolle, 'Zwolle'],
    ] as const) {
      // The tooltip of the last point takes the pointer: it goes once the pointer has left both.
      await userEvent.unhover(mark)
      await expect.poll(() => tile.shadowRoot!.querySelector('.lintje-chart-tooltip')).toBeNull()
      const { x, y } = centre(mark)
      expect(tile.shadowRoot!.elementFromPoint(x, y)).toBe(mark)
      await userEvent.hover(mark)
      await expect
        .poll(() => tile.shadowRoot!.querySelector('.lintje-chart-tooltip__title')?.textContent)
        .toBe(label)
      await userEvent.click(mark)
    }
    expect(picked).toEqual(['bda', 'zwo'])
  })

  it('gives the space beside a point to it, within half of --h-target', async () => {
    const { tile, picked } = await scatter()
    const target = tile.shadowRoot!.querySelector<SVGElement>('.lintje-chart__hit')!
    const box = target.getBoundingClientRect()
    const breda = centre(point(tile, 'bda')!)
    await userEvent.click(target, {
      position: { x: breda.x - box.left - 12, y: breda.y - box.top },
    })
    expect(picked).toEqual(['bda'])
  })
})

// Seven categories of two bars on a phone: the bars stand 16 px apart, and a short one is a
// sliver. A tap in the space of its column is still that bar's.
describe('a small bar under the pointer', () => {
  it('takes a tap above it, within half of --h-target', async () => {
    const tile = document.createElement('lintje-chart')
    tile.style.display = 'block'
    tile.style.width = '280px'
    const labels = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo']
    const series = (label: string) => ({
      label,
      values: labels.map((_, i) => (i === 0 ? 1 : 30)),
      links: labels.map((day) => ({ id: `${day}-${label}`, href: `?dag=${day}&reeks=${label}` })),
    })
    tile.data = {
      title: 'Aanvragen per dag',
      description: 'Maandag was stil.',
      selectedId: null,
      chart: { kind: 'grouped-bar', labels, series: [series('nu'), series('vorig')] },
    }
    const picked: string[] = []
    tile.addEventListener('lintje-mark-select', (event) => {
      event.preventDefault()
      picked.push(String((event as CustomEvent<{ id: string | null }>).detail.id))
    })
    document.body.append(tile)
    await tile.updateComplete
    const bar = (): SVGElement | null =>
      tile.shadowRoot!.querySelector<SVGElement>('[data-mark-id="ma-nu"]')
    // Measured: the drawing has the tile's width, 1:1.
    const hit = (): SVGRectElement =>
      tile.shadowRoot!.querySelector<SVGRectElement>('.lintje-chart__hit')!
    await expect
      .poll(() => Math.abs(hit().getBoundingClientRect().width - hit().width.baseVal.value))
      .toBeLessThan(1)
    const box = bar()!.getBoundingClientRect()
    expect(box.height).toBeLessThan(8)
    const area = hit().getBoundingClientRect()
    await userEvent.click(hit(), {
      position: { x: box.left + box.width / 2 - area.left, y: box.top - 10 - area.top },
    })
    expect(picked).toEqual(['ma-nu'])
  })
})

describe('a chosen heatmap cell', () => {
  it('keeps the focus ring over its choice', async () => {
    const tile = document.createElement('lintje-chart')
    tile.data = {
      title: 'Drukte per dagdeel',
      description: 'Maandagochtend is het drukst.',
      chart: {
        kind: 'heatmap',
        columnLabels: ['ochtend', 'middag'],
        rowLabels: ['ma', 'di'],
        values: [
          [12, 8],
          [5, 3],
        ],
      },
    }
    document.body.append(tile)
    await tile.updateComplete
    const cell = (): HTMLButtonElement =>
      tile.shadowRoot!.querySelector<HTMLButtonElement>('.lintje-heatmap__cell')!
    await expect.poll(() => cell().getClientRects().length).toBeGreaterThan(0)
    await userEvent.click(cell())
    await expect.poll(() => cell().classList.contains('is-selected')).toBe(true)
    // A scripted focus gets no ring in WebKit and Firefox: Tab comes to the grid, from before it,
    // and the grid's keys stand on its first cell.
    const grid = (): HTMLElement =>
      tile.shadowRoot!.querySelector<HTMLElement>('.lintje-heatmap__grid')!
    const before = document.createElement('button')
    before.textContent = 'Ervoor'
    document.body.prepend(before)
    before.focus()
    for (let i = 0; i < 12 && tile.shadowRoot!.activeElement !== grid(); i++) {
      await userEvent.keyboard(TAB)
    }
    expect(tile.shadowRoot!.activeElement).toBe(grid())
    await expect.poll(() => cell().classList.contains('is-hovered')).toBe(true)
    expect(grid().matches(':focus-visible')).toBe(true)
    const probe = document.createElement('span')
    probe.style.color = 'var(--color-focus)'
    tile.shadowRoot!.append(probe)
    const focus = getComputedStyle(probe).color
    probe.remove()
    const style = getComputedStyle(cell())
    expect(style.outlineStyle).toBe('solid')
    expect(style.outlineColor).toBe(focus)
    expect(style.outlineWidth).toBe('3px')
    // The choice still shows: a line inside the cell.
    expect(style.boxShadow).toContain('inset')
  })
})

/** The colour a token resolves to in a tile's root. */
function colourIn(tile: Element, token: string): string {
  const probe = document.createElement('span')
  probe.style.color = `var(${token})`
  tile.shadowRoot!.append(probe)
  const colour = getComputedStyle(probe).color
  probe.remove()
  return colour
}

/** Tab from a button before the tile until `target` has the focus, as a keyboard does. */
async function tabTo(tile: LintjeChart, target: () => Element | null): Promise<void> {
  const before = document.createElement('button')
  before.textContent = 'Ervoor'
  document.body.prepend(before)
  before.focus()
  for (let i = 0; i < 12 && tile.shadowRoot!.activeElement !== target(); i++) {
    await userEvent.keyboard(TAB)
  }
}

describe('a chosen row of a sankey on a phone', () => {
  afterEach(async () => {
    await page.viewport(1440, 900)
    await expect.poll(() => window.innerWidth).toBe(1440)
  })

  it('keeps the focus ring over its choice', async () => {
    const tile = document.createElement('lintje-chart')
    tile.data = {
      title: 'Aanvragen',
      description: 'Van ingediend naar besluit.',
      selectedId: 'in→ja',
      chart: {
        kind: 'sankey',
        label: 'Aanvragen',
        steps: [
          { label: 'Ingediend', nodes: [{ id: 'in', label: 'Aanvragen' }] },
          {
            label: 'Besluit',
            nodes: [
              { id: 'ja', label: 'Toegekend' },
              { id: 'nee', label: 'Afgewezen' },
            ],
          },
        ],
        flows: [
          { from: 'in', to: 'ja', value: 70, href: '?besluit=ja' },
          { from: 'in', to: 'nee', value: 30, href: '?besluit=nee' },
        ],
      },
    }
    document.body.append(tile)
    await tile.updateComplete
    // Mounted first, then narrowed: WebKit keeps a stale media query otherwise.
    await page.viewport(390, 844)
    await expect.poll(() => window.innerWidth).toBe(390)
    const row = (): HTMLElement | null =>
      tile.shadowRoot!.querySelector<HTMLElement>('.lintje-sankey__row-mark.is-selected')
    await expect.poll(() => row()).not.toBeNull()
    await tabTo(tile, row)
    expect(tile.shadowRoot!.activeElement).toBe(row())
    const style = getComputedStyle(row()!)
    expect(style.outlineColor).toBe(colourIn(tile, '--color-focus'))
    expect(style.outlineWidth).toBe('3px')
  })
})

describe('a thin part of a treemap', () => {
  it('takes a click beside it, within 24 px across', async () => {
    const tile = document.createElement('lintje-chart')
    tile.style.display = 'block'
    tile.style.width = '400px'
    tile.data = {
      title: 'Uitgaven',
      description: 'Zorg is het grootst.',
      chart: {
        kind: 'treemap',
        parts: [
          { id: 'zorg', label: 'Zorg', value: 97, href: '?deel=zorg' },
          { id: 'klein', label: 'Klein', value: 1.5, href: '?deel=klein' },
          { id: 'ook', label: 'Ook klein', value: 1.5, href: '?deel=ook' },
        ],
      },
    }
    const picked: string[] = []
    tile.addEventListener('lintje-mark-select', (event) => {
      event.preventDefault()
      picked.push(String((event as CustomEvent<{ id: string | null }>).detail.id))
    })
    document.body.append(tile)
    await tile.updateComplete
    const part = (id: string): SVGGElement | null =>
      tile.shadowRoot!.querySelector<SVGGElement>(`.lintje-treemap__group[data-part-id="${id}"]`)
    await expect.poll(() => part('klein')?.getClientRects().length ?? 0).toBeGreaterThan(0)
    const svg = tile.shadowRoot!.querySelector<SVGSVGElement>('.lintje-treemap__svg')!
    await expect
      .poll(() => Math.abs(svg.getBoundingClientRect().width - svg.viewBox.baseVal.width))
      .toBeLessThan(1)
    const thin = part('klein')!.getBoundingClientRect()
    expect(Math.min(thin.width, thin.height)).toBeLessThan(16)
    // Just outside the thin side, on the big part beside it, within 12 px of the part's middle.
    const wide = thin.width < thin.height
    const beside = 12 - Math.min(thin.width, thin.height) / 2 - 2
    const x = wide ? thin.left - beside : thin.left + thin.width / 2
    const y = wide ? thin.top + thin.height / 2 : thin.top - beside
    const under = tile.shadowRoot!.elementFromPoint(x, y)!.closest('[data-part-id]')
    expect(under?.getAttribute('data-part-id')).toBe('zorg')
    const box = svg.getBoundingClientRect()
    await userEvent.click(svg, { position: { x: x - box.left, y: y - box.top } })
    expect(picked).toEqual(['klein'])
  })
})

// The tooltip stands at its mark and takes the pointer (WCAG 1.4.13): from the mark onto it, it
// stays with the same value; off both, it goes.
describe.each([
  {
    kind: 'line',
    mark: '.lintje-chart__svg rect[fill="transparent"]',
    title: 'di',
    chart: {
      kind: 'line',
      labels: ['ma', 'di', 'wo'],
      series: [{ label: 'Aanvragen', values: [3, 5, 4] }],
    },
  },
  {
    kind: 'pie',
    mark: '.lintje-pie-chart__segment',
    title: 'Online',
    chart: {
      kind: 'pie',
      legendTable: false,
      segments: [
        { label: 'Online', value: 12 },
        { label: 'Balie', value: 8 },
      ],
    },
  },
  {
    kind: 'heatmap',
    mark: '.lintje-heatmap__cell',
    title: 'ma · ochtend',
    chart: {
      kind: 'heatmap',
      columnLabels: ['ochtend', 'middag'],
      rowLabels: ['ma', 'di'],
      values: [
        [12, 8],
        [5, 3],
      ],
    },
  },
] satisfies { kind: string; mark: string; title: string; chart: ChartSpec }[])(
  'the tooltip of a $kind',
  ({ mark, title, chart, kind }) => {
    it('stays with the pointer on it, and goes once the pointer left both', async () => {
      const tile = document.createElement('lintje-chart')
      tile.style.display = 'block'
      tile.style.width = '600px'
      tile.data = { title: 'Aanvragen', description: `Een ${kind}.`, chart }
      document.body.append(tile)
      await tile.updateComplete
      const target = (): HTMLElement | SVGElement =>
        tile.shadowRoot!.querySelectorAll<HTMLElement | SVGElement>(mark)[kind === 'line' ? 1 : 0]!
      await expect.poll(() => target()?.getClientRects().length ?? 0).toBeGreaterThan(0)
      const tooltip = (): HTMLElement | null =>
        tile.shadowRoot!.querySelector<HTMLElement>('.lintje-chart-tooltip')
      const titleOf = (): string | undefined =>
        tooltip()?.querySelector('.lintje-chart-tooltip__title')?.textContent?.trim()
      await userEvent.hover(target())
      await expect.poll(titleOf).toBe(title)
      const before = tooltip()!.getBoundingClientRect()
      await userEvent.hover(tooltip()!)
      await new Promise((resolve) => setTimeout(resolve, 400))
      expect(titleOf()).toBe(title)
      // It stood still: at its mark, not at the pointer.
      expect(tooltip()!.getBoundingClientRect().left).toBe(before.left)
      await userEvent.unhover(tooltip()!)
      await expect.poll(tooltip).toBeNull()
    })
  },
)

describe('the tooltip on a narrow heatmap', () => {
  it('stands clear of the cell the arrow keys reach, under or over it', async () => {
    const tile = document.createElement('lintje-chart')
    tile.style.display = 'block'
    tile.style.width = '300px'
    tile.data = {
      title: 'Drukte',
      description: 'Drukte per dag.',
      chart: {
        kind: 'heatmap',
        rowLabels: ['ma', 'di', 'wo', 'do', 'vr'],
        columnLabels: ['8', '9', '10'],
        values: Array.from({ length: 5 }, () => [4, 8, 6]),
        unit: 'aanvragen',
      },
    }
    document.body.append(tile)
    await tile.updateComplete
    const all = (selector: string): Element[] => [...tile.shadowRoot!.querySelectorAll(selector)]
    await expect.poll(() => all('.lintje-heatmap__slot').length).toBe(15)
    await frames()
    tile.shadowRoot!.querySelector<HTMLElement>('.lintje-heatmap__grid')!.focus()
    await userEvent.keyboard('{Home}{ArrowRight}')
    await expect.poll(() => all('.lintje-chart-tooltip').length).toBe(1)
    await frames()
    const area = tile.shadowRoot!.querySelector('[data-tooltip-anchor]')!.getBoundingClientRect()
    const cell = all('.lintje-heatmap__slot')[1]!.getBoundingClientRect()
    const box = all('.lintje-chart-tooltip')[0]!.getBoundingClientRect()
    const middle = cell.left + cell.width / 2
    expect(all('.lintje-chart-tooltip')[0]!.textContent).toContain('9')
    // Neither side has room for it.
    expect(middle + 12 + box.width).toBeGreaterThan(area.right)
    expect(middle - 12 - box.width).toBeLessThan(area.left)
    expect(box.top >= cell.bottom || box.bottom <= cell.top).toBe(true)
  })
})

describe('a heatmap in its modal', () => {
  it('takes the first Escape for its tooltip, and the modal stays open', async () => {
    const tile = document.createElement('lintje-chart')
    tile.data = {
      title: 'Drukte',
      description: 'Maandagochtend is het drukst.',
      expandable: true,
      chart: {
        kind: 'heatmap',
        columnLabels: ['ochtend', 'middag'],
        rowLabels: ['ma', 'di'],
        values: [
          [12, 8],
          [5, 3],
        ],
      },
    }
    document.body.append(tile)
    await tile.updateComplete
    const tileEl = tile.shadowRoot!.querySelector('lintje-tile')!
    await expect
      .poll(() => tileEl.shadowRoot?.querySelector('lintje-icon-button[label="Vergroot"]'))
      .toBeTruthy()
    tileEl.shadowRoot!.querySelector<HTMLElement>('lintje-icon-button[label="Vergroot"]')!.click()
    const modal = (): Element | null => tile.shadowRoot!.querySelector('lintje-modal')
    const cell = (): HTMLElement | null =>
      modal()?.querySelector<HTMLElement>('.lintje-heatmap__cell') ?? null
    await expect.poll(() => cell()?.getClientRects().length ?? 0).toBeGreaterThan(0)
    await userEvent.hover(cell()!)
    const tooltip = (): Element | null => modal()!.querySelector('.lintje-chart-tooltip')
    await expect.poll(tooltip).not.toBeNull()
    await userEvent.keyboard('{Escape}')
    await expect.poll(tooltip).toBeNull()
    expect(modal()!.hasAttribute('open') || (modal() as unknown as { open: boolean }).open).toBe(
      true,
    )
    await userEvent.keyboard('{Escape}')
    await expect
      .poll(() => (modal() as unknown as { open: boolean } | null)?.open ?? false)
      .toBe(false)
  })
})

// Chromium's own box: a focused SVG element with a tabindex gets it even without
// `:focus-visible`. WebKit does not focus an SVG element on a click.
describe.runIf(server.browser === 'chromium')('a clickable mark', () => {
  it('draws no box when the pointer chooses it, and its ring when the keyboard reaches it', async () => {
    const tile = await mount()
    const mark = slice(tile)!
    await userEvent.click(mark)
    expect(mark.matches(':focus')).toBe(true)
    expect(getComputedStyle(mark).outlineStyle).toBe('none')
    mark.blur()
    await userEvent.keyboard('{Shift}')
    mark.focus()
    expect(mark.matches(':focus-visible')).toBe(true)
    expect(getComputedStyle(mark).outlineStyle).toBe('none')
    expect(getComputedStyle(mark).filter).not.toBe('none')
  })
})

describe('the image of a chart', () => {
  async function place(data: LintjeChart['data'], width: number): Promise<LintjeChart> {
    const tile = document.createElement('lintje-chart')
    tile.style.display = 'block'
    tile.style.width = `${width}px`
    tile.data = data
    document.body.append(tile)
    await tile.updateComplete
    await expect.poll(() => drawing(tile)?.getClientRects().length ?? 0).toBeGreaterThan(0)
    // The drawing settles on its measured width a frame later.
    await frames(2)
    await tile.updateComplete
    return tile
  }

  const drawing = (tile: LintjeChart) =>
    tile.shadowRoot!.querySelector<SVGSVGElement>('.lintje-chart__svg, .lintje-pie-chart__svg')

  /** What renderChart drew in the tile: the image's root. */
  const chartOf = (tile: LintjeChart): Element =>
    tile.shadowRoot!.querySelector(
      'lintje-tile > .lintje-chart-wrap, lintje-tile > .lintje-pie-chart',
    )!

  /** The image's own text, apart from the drawing's, with where it stands. */
  const texts = (image: SVGSVGElement) =>
    [...image.querySelectorAll('text')]
      .filter((text) => text.closest('svg') === image)
      .map((text) => ({ text, content: text.textContent ?? '', y: Number(text.getAttribute('y')) }))

  const at = (image: SVGSVGElement, content: string) => {
    const found = texts(image).find((text) => text.content.includes(content))
    expect(found, content).toBeDefined()
    return found!
  }

  /** The drawing in the image; a legend's marker is an `<svg>` too. */
  const nested = (image: SVGSVGElement) =>
    image.querySelector<SVGSVGElement>('.lintje-chart__svg, .lintje-pie-chart__svg')!

  const line = () =>
    place(
      {
        title: 'Aanvragen per week',
        description: 'Online stijgt, de balie blijft gelijk.',
        chart: {
          kind: 'line',
          labels: ['wk 1', 'wk 2', 'wk 3', 'wk 4'],
          axisTitle: 'Aanvragen',
          series: [
            { label: 'Online', values: [4, 6, 5, 7] },
            { label: 'Balie', values: [3, 2, 4, 3] },
          ],
          events: [
            { index: 1, label: 'Nieuw formulier' },
            { index: 3, label: 'Storing bij het loket' },
          ],
        },
      },
      600,
    )

  /** The chart's width with the tile's padding and its 1 px edge on both sides. */
  const framed = (root: Element) =>
    root.getBoundingClientRect().width +
    2 * parseFloat(getComputedStyle(root).getPropertyValue('--tile-pad-x')) +
    2

  it('has the tile around it: the title and subtitle above, the footnote under', async () => {
    const tile = await line()
    const image = chartImage(chartOf(tile), {
      title: 'Aanvragen per week',
      subtitle: 'Per kanaal',
      footnote: 'Bron: fictieve demogegevens',
    })
    const title = at(image, 'Aanvragen per week')
    const subtitle = at(image, 'Per kanaal')
    expect(title.y).toBeLessThan(subtitle.y)
    expect(subtitle.y).toBeLessThan(at(image, 'Online').y)
    expect(at(image, 'Bron: fictieve demogegevens').y).toBeGreaterThan(
      at(image, 'Storing bij het loket').y,
    )
    // The title stands in the tile's padding, not against the image's edge.
    const pad = parseFloat(getComputedStyle(chartOf(tile)).getPropertyValue('--tile-pad-x'))
    expect(Number(title.text.getAttribute('x'))).toBeGreaterThanOrEqual(pad)
    // The frame is laid out off screen and gone again.
    const scope = chartOf(tile).getRootNode() as ShadowRoot
    expect([...scope.children].filter((child) => child.localName === 'div')).toHaveLength(0)
  })

  it('has the legend above the drawing, the axis title and the events under it', async () => {
    const tile = await line()
    const root = chartOf(tile)
    const image = chartImage(root)
    // As wide as the chart, and the last x label that stands past it.
    const width = root.getBoundingClientRect().width
    expect(Number(image.getAttribute('width'))).toBeGreaterThanOrEqual(Math.floor(width))
    expect(Number(image.getAttribute('width'))).toBeLessThan(width + 24)
    const top = Number(nested(image).getAttribute('y'))
    const bottom = top + Number(nested(image).getAttribute('height'))
    for (const name of ['Online', 'Balie']) expect(at(image, name).y).toBeLessThan(top)
    expect(at(image, 'Aanvragen').y).toBeGreaterThan(at(image, 'Online').y)
    expect(at(image, 'Aanvragen').y).toBeLessThan(top)
    for (const event of ['Nieuw formulier', 'Storing bij het loket']) {
      expect(at(image, event).y).toBeGreaterThan(bottom)
    }
    // Each event has its numbered square, a box of its own.
    expect(at(image, '1').y).toBeGreaterThan(bottom)
    expect(at(image, '2').y).toBeGreaterThan(bottom)
    // Controls stay off: no tooltip, no status line, no box around a legend button.
    expect(image.querySelector('.lintje-chart-tooltip, [role="status"]')).toBeNull()
    expect(nested(image).querySelector('.lintje-chart__hover-point')).toBeNull()
  })

  it('shows a series switched off in the legend as the legend does, and not in the drawing', async () => {
    const tile = await line()
    const lines = (image: SVGSVGElement) =>
      nested(image).querySelectorAll('.lintje-chart__line:not(.lintje-chart__line--casing)').length
    expect(lines(chartImage(chartOf(tile)))).toBe(2)
    const balie = [...tile.shadowRoot!.querySelectorAll('.lintje-legend__button')].find((button) =>
      button.textContent?.includes('Balie'),
    ) as HTMLButtonElement
    balie.click()
    await tile.updateComplete
    const image = chartImage(chartOf(tile))
    expect(lines(image)).toBe(1)
    expect(at(image, 'Balie').text.getAttribute('text-decoration')).toBe('line-through')
    expect(at(image, 'Online').text.hasAttribute('text-decoration')).toBe(false)
  })

  it('has a pie’s legend table, with its columns, under the pie where the screen has it there', async () => {
    const tile = await place(
      {
        title: 'Aanvragen per regio',
        description: 'Noord 12, Zuid 8.',
        chart: {
          kind: 'pie',
          segments: [
            { label: 'Noord', value: 12 },
            { label: 'Zuid', value: 8 },
          ],
        },
      },
      360,
    )
    const image = chartImage(chartOf(tile))
    const bottom =
      Number(nested(image).getAttribute('y')) + Number(nested(image).getAttribute('height'))
    for (const content of ['AANTAL', '%', 'Noord', 'Zuid', 'Totaal', '20']) {
      expect(at(image, content).y).toBeGreaterThan(bottom)
    }
  })

  it('is drawn on the surface and in the text colours of the mode the reader looks in', async () => {
    document.documentElement.dataset.mode = 'dark'
    const tile = await line()
    const image = chartImage(chartOf(tile))
    const legend = tile.shadowRoot!.querySelector('.lintje-legend__label')!
    expect(image.querySelector(':scope > rect')?.getAttribute('fill')).toBe(
      getComputedStyle(chartOf(tile)).getPropertyValue('--color-bg-surface').trim(),
    )
    expect(at(image, 'Online').text.getAttribute('fill')).toBe(getComputedStyle(legend).color)
  })

  it.each(['light', 'dark'])(
    'becomes a PNG twice the size of the chart in the modal, in %s',
    { retry: 2, timeout: 30000 },
    async (mode) => {
      document.documentElement.dataset.mode = mode
      const tile = await line()
      tile
        .shadowRoot!.querySelector('lintje-tile')!
        .dispatchEvent(new CustomEvent('lintje-tile-expand'))
      const modal = tile.shadowRoot!.querySelector('lintje-modal')!
      await expect
        .poll(() => modal.querySelector('.lintje-chart__svg')?.getClientRects().length ?? 0)
        .toBeGreaterThan(0)
      await frames(2)
      const saved = vi.spyOn(URL, 'createObjectURL')
      const names: string[] = []
      vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
        this: HTMLAnchorElement,
      ) {
        names.push(this.download)
      })
      modal.dispatchEvent(new CustomEvent('lintje-download-png'))
      // Encoding the PNG can lag far behind on a busy runner, beside other test frames.
      await expect.poll(() => names, { timeout: 15000 }).toEqual(['aanvragen-per-week.png'])
      const blob = saved.mock.calls[0][0] as Blob
      expect(blob.type).toBe('image/png')
      const picture = await createImageBitmap(blob)
      const width = framed(modal.querySelector('.lintje-chart-wrap')!)
      expect(picture.width).toBeGreaterThanOrEqual(2 * Math.floor(width))
      expect(picture.width).toBeLessThan(2 * (width + 24))
    },
  )
})

describe('a pie without a legend table', () => {
  it('takes the focus from Tab, with the ring of every drawing', async () => {
    const tile = document.createElement('lintje-chart')
    tile.data = {
      title: 'Aanvragen per kanaal',
      description: 'Online 12, balie 8.',
      chart: {
        kind: 'pie',
        legendTable: false,
        segments: [
          { label: 'Online', value: 12 },
          { label: 'Balie', value: 8 },
        ],
      },
    }
    document.body.append(tile)
    await tile.updateComplete
    const drawing = tile.shadowRoot!.querySelector<SVGSVGElement>('.lintje-pie-chart__svg')!
    await expect.poll(() => drawing.getClientRects().length).toBeGreaterThan(0)
    // Past the tile's own controls, if any, to the drawing.
    for (let i = 0; i < 6 && tile.shadowRoot!.activeElement !== drawing; i++) {
      await userEvent.keyboard(TAB)
    }
    expect(tile.shadowRoot!.activeElement).toBe(drawing)
    expect(drawing.matches(':focus-visible')).toBe(true)
    const probe = document.createElement('span')
    probe.style.color = 'var(--color-focus)'
    tile.shadowRoot!.append(probe)
    const focus = getComputedStyle(probe).color
    probe.remove()
    const ring = getComputedStyle(drawing)
    await expect.poll(() => ring.outlineColor).toBe(focus)
    expect(ring.outlineStyle).toBe('solid')
    expect(ring.outlineWidth).toBe('3px')
    await expect
      .poll(() => tile.shadowRoot!.querySelector('.lintje-chart-tooltip__title')?.textContent)
      .toBe('Online')
  })
})

// A key fills as faintly as its own drawing: the forecast's open bar and a histogram's
// translucent set each keep their opacity.
describe('the fill of a key', () => {
  const keyOpacity = async (chart: ChartSpec, shape: string): Promise<string> => {
    const tile = document.createElement('lintje-chart')
    tile.data = { title: 'Aanvragen', description: 'Aanvragen per jaar.', chart }
    document.body.append(tile)
    await tile.updateComplete
    const marker = () => tile.shadowRoot!.querySelector(`.lintje-legend__marker--${shape}`)
    await expect.poll(marker).not.toBeNull()
    return getComputedStyle(marker()!, '::before').opacity
  }

  it('keeps a forecast bar’s open key at the opacity of its bar', async () => {
    const opacity = await keyOpacity(
      { kind: 'bar', labels: ['2024', '2025', '2026'], values: [10, 12, 14], forecastFrom: 2 },
      'open',
    )
    expect(opacity).toBe('0.14')
  })

  it('gives a histogram’s translucent set the opacity of its fill', async () => {
    const opacity = await keyOpacity(
      {
        kind: 'histogram',
        fill: 'translucent',
        bins: [
          { from: 0, to: 2, count: 4 },
          { from: 2, to: 4, count: 7 },
        ],
      },
      'translucent',
    )
    expect(opacity).toBe('0.25')
  })
})

// A chart on a slide that a host scales to the screen: the drawing keeps the layout's width,
// and the tooltip stands at its mark on the screen.
describe('a chart in a scaled container', () => {
  const GROUPED: ChartSpec = {
    kind: 'grouped-bar',
    labels: ['Noord', 'Oost', 'Zuid'],
    series: [
      { label: 'Dit jaar', values: [30, 20, 10] },
      { label: 'Vorig jaar', values: [25, 15, 12] },
    ],
  }

  async function scaled(
    scale: number,
    chart: ChartSpec = GROUPED,
    by: 'transform' | 'zoom' | 'own zoom' = 'transform',
    frameWidth = 1081,
  ): Promise<LintjeChart> {
    const frame = document.createElement('div')
    frame.style.width = `${frameWidth}px`
    const tile = document.createElement('lintje-chart')
    if (by === 'transform') {
      frame.style.transform = `scale(${scale})`
      frame.style.transformOrigin = '0 0'
    } else if (by === 'zoom') frame.style.zoom = String(scale)
    else {
      tile.style.display = 'block'
      tile.style.zoom = String(scale)
    }
    tile.data = {
      title: 'Aanvragen per regio',
      description: 'Noord, Oost en Zuid, dit jaar en vorig jaar.',
      chart,
    }
    frame.append(tile)
    document.body.append(frame)
    await tile.updateComplete
    return tile
  }

  const drawing = (tile: LintjeChart): SVGSVGElement | null =>
    tile.shadowRoot!.querySelector<SVGSVGElement>('svg.lintje-chart__svg')
  const width = (tile: LintjeChart): number => drawing(tile)?.viewBox.baseVal.width ?? 0

  /** The width once it has stood still for three polls: the chart has measured itself. */
  async function settledWidth(tile: LintjeChart): Promise<number> {
    await expect.poll(() => drawing(tile)?.getClientRects().length ?? 0).toBeGreaterThan(0)
    const seen: number[] = []
    await expect
      .poll(() => {
        seen.push(width(tile))
        const [a, b, c] = seen.slice(-3)
        return c !== undefined && a === b && b === c
      })
      .toBe(true)
    return seen.at(-1)!
  }

  it('draws at the width it has at scale 1', async () => {
    const expected = await settledWidth(await scaled(1))
    document.body.replaceChildren()
    for (const scale of [0.625, 1.125, 1.5]) {
      const tile = await scaled(scale)
      expect(await settledWidth(tile), `at scale ${scale}`).toBe(expected)
      document.body.replaceChildren()
    }
  })

  /**
   * Where the tooltip of the first category stands from the drawing's corner, on the screen.
   * Measured from the drawing, not from the category's box: Firefox counts more in an svg
   * group's box than the bars, so its middle is not the category's.
   */
  async function tooltipOffset(
    scale: number,
    by: 'transform' | 'zoom' | 'own zoom' = 'transform',
    frameWidth = 1081,
  ): Promise<{ x: number; y: number }> {
    const tile = await scaled(scale, GROUPED, by, frameWidth)
    await settledWidth(tile)
    const group = tile.shadowRoot!.querySelectorAll('.lintje-chart__bar-group')[0]!
    const bars = group.getBoundingClientRect()
    const at = { clientX: bars.left + bars.width / 2, clientY: bars.top + bars.height / 2 }
    group.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, ...at }))
    const tooltip = (): HTMLElement | null =>
      tile.shadowRoot!.querySelector<HTMLElement>('.lintje-chart-tooltip')
    // The tooltip is placed in the frame after it renders: read it once it stands still.
    const seen: string[] = []
    await expect
      .poll(() => {
        const box = tooltip()?.getBoundingClientRect()
        seen.push(box ? `${box.left},${box.top}` : '')
        const [a, b, c] = seen.slice(-3)
        return Boolean(c) && a === b && b === c
      })
      .toBe(true)
    const box = tooltip()!.getBoundingClientRect()
    const corner = drawing(tile)!.getBoundingClientRect()
    document.body.replaceChildren()
    return { x: box.left - corner.left, y: box.top - corner.top }
  }

  it.each([0.625, 1.5])(
    'stands the tooltip where it stands at scale 1, scaled with the slide, at scale %s',
    async (scale) => {
      const plain = await tooltipOffset(1)
      const offset = await tooltipOffset(scale)
      expect(Math.abs(offset.x - plain.x * scale)).toBeLessThan(2)
      expect(Math.abs(offset.y - plain.y * scale)).toBeLessThan(2)
    },
  )

  // CSS `zoom` magnifies the layout itself: an ancestor's zoom draws the same chart larger, the
  // element's own zoom draws the chart of its own, narrower width larger.
  it('draws at the width of its layout under a zoom of 1.5, on an ancestor and on itself', async () => {
    const plain = await settledWidth(await scaled(1))
    document.body.replaceChildren()
    const narrow = await settledWidth(await scaled(1, GROUPED, 'transform', Math.round(1081 / 1.5)))
    document.body.replaceChildren()
    const zoomed = await settledWidth(await scaled(1.5, GROUPED, 'zoom'))
    document.body.replaceChildren()
    const own = await settledWidth(await scaled(1.5, GROUPED, 'own zoom'))
    // Within a pixel: the zoomed layout's width is rounded.
    expect(Math.abs(zoomed - plain)).toBeLessThanOrEqual(1)
    expect(Math.abs(own - narrow)).toBeLessThanOrEqual(1)
  })

  it.each([
    ['on an ancestor', 'zoom'],
    ['on itself', 'own zoom'],
  ] as const)('stands the tooltip at its mark under a zoom of 1.5 %s', async (_, by) => {
    const width = by === 'zoom' ? 1081 : Math.round(1081 / 1.5)
    const plain = await tooltipOffset(1, 'transform', width)
    const offset = await tooltipOffset(1.5, by)
    expect(Math.abs(offset.x - plain.x * 1.5)).toBeLessThan(2)
    expect(Math.abs(offset.y - plain.y * 1.5)).toBeLessThan(2)
  })

  it('stands the tooltip of a heatmap cell at the cell, at scale 1.5', async () => {
    const tile = await scaled(1.5, {
      kind: 'heatmap',
      columnLabels: ['ochtend', 'middag'],
      rowLabels: ['ma', 'di'],
      values: [
        [12, 8],
        [5, 3],
      ],
    })
    const cell = (): HTMLElement =>
      tile.shadowRoot!.querySelector<HTMLElement>('.lintje-heatmap__cell')!
    await expect.poll(() => cell().getClientRects().length).toBeGreaterThan(0)
    const box = cell().getBoundingClientRect()
    const middle = { clientX: box.left + box.width / 2, clientY: box.top + box.height / 2 }
    cell().dispatchEvent(new MouseEvent('mousemove', { bubbles: true, ...middle }))
    const tooltip = (): HTMLElement | null =>
      tile.shadowRoot!.querySelector<HTMLElement>('.lintje-chart-tooltip')
    await expect.poll(tooltip).not.toBeNull()
    // Right of the middle of the cell, in the slide's px.
    await expect
      .poll(() => Math.abs(tooltip()!.getBoundingClientRect().left - (middle.clientX + 12 * 1.5)))
      .toBeLessThan(2)
  })

  it('takes a click beside a bar for that bar, at scale 1.5', async () => {
    const tile = await scaled(1.5, {
      kind: 'grouped-bar',
      labels: ['Noord', 'Oost'],
      series: [
        {
          label: 'Dit jaar',
          values: [1, 30],
          links: [
            { id: 'noord', href: '?regio=noord' },
            { id: 'oost', href: '?regio=oost' },
          ],
        },
      ],
    })
    const picked: string[] = []
    tile.addEventListener('lintje-mark-select', (event) => {
      event.preventDefault()
      picked.push(String((event as CustomEvent<{ id: string | null }>).detail.id))
    })
    await settledWidth(tile)
    const bar = tile.shadowRoot!.querySelector('[data-mark-id="noord"]')!.getBoundingClientRect()
    const hit = tile.shadowRoot!.querySelector<SVGRectElement>('.lintje-chart__hit')!
    // 10 px above the sliver of a bar on the slide, 15 on the screen: within half of --h-target.
    const at = { clientX: bar.left + bar.width / 2, clientY: bar.top - 15 }
    hit.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true, ...at }))
    expect(picked).toEqual(['noord'])
  })
})

// Measured text in a measured width: the names under the axis are whole, or the element says so.
describe('bars without their name', () => {
  const names = [
    'Utrecht Centraal Station',
    'Amersfoort',
    'Zwolle',
    'Deventer',
    'Apeldoorn',
    'Arnhem',
    'Nijmegen',
    'Ede',
  ]

  /** The names not drawn, and what the element says of them. */
  const state = (tile: LintjeChart) => {
    const drawn = new Set(
      [...tile.shadowRoot!.querySelectorAll('.lintje-chart__axis-label')].map((label) =>
        label.textContent!.trim(),
      ),
    )
    return {
      missing: names.filter((name) => !drawn.has(name)).length,
      said: tile.thinnedLabels.length,
      attribute: tile.hasAttribute('data-labels-thinned'),
    }
  }

  it('follow the width, in the attribute and in the names', async () => {
    const tile = document.createElement('lintje-chart')
    tile.style.display = 'block'
    tile.style.width = '620px'
    tile.data = {
      title: 'Aanvragen per loket',
      description: 'Aanvragen per loket.',
      chart: { kind: 'bar', labels: names, values: [41, 26, 19, 17, 22, 24, 23, 14] },
    }
    document.body.append(tile)
    const dropped = { missing: 4, said: 4, attribute: true }
    const whole = { missing: 0, said: 0, attribute: false }
    await expect.poll(() => state(tile)).toEqual(dropped)
    tile.style.width = '1200px'
    await expect.poll(() => state(tile)).toEqual(whole)
    tile.style.width = '620px'
    await expect.poll(() => state(tile)).toEqual(dropped)
  })

  it('are told at the real width once a hidden chart shows', async () => {
    const tile = document.createElement('lintje-chart')
    tile.style.width = '1200px'
    tile.style.display = 'none'
    tile.data = {
      title: 'Aanvragen per loket',
      description: 'Aanvragen per loket.',
      chart: { kind: 'bar', labels: names, values: [41, 26, 19, 17, 22, 24, 23, 14] },
    }
    document.body.append(tile)
    await tile.updateComplete
    tile.style.display = 'block'
    await frames(2)
    await tile.updateComplete
    expect(state(tile)).toEqual({ missing: 0, said: 0, attribute: false })
  })
})

describe('a chosen source of a sankey on a phone', () => {
  afterEach(async () => {
    delete document.documentElement.dataset.styleVersion
    await page.viewport(1440, 900)
    await expect.poll(() => window.innerWidth).toBe(1440)
  })

  for (const style of ['classic', 'new']) {
    it(`keeps its line inside the focus ring, ${style}`, async () => {
      if (style === 'new') document.documentElement.dataset.styleVersion = 'new'
      const tile = document.createElement('lintje-chart')
      tile.data = {
        title: 'Aanvragen',
        description: 'Van ingediend naar besluit.',
        selectedId: 'web',
        chart: {
          kind: 'sankey',
          label: 'Aanvragen',
          steps: [
            {
              label: 'Ingediend',
              nodes: [
                { id: 'web', label: 'Website', href: '?via=web' },
                { id: 'balie', label: 'Balie', href: '?via=balie' },
              ],
            },
            { label: 'Besluit', nodes: [{ id: 'ja', label: 'Toegekend' }] },
          ],
          flows: [
            { from: 'web', to: 'ja', value: 70 },
            { from: 'balie', to: 'ja', value: 30 },
          ],
        },
      }
      document.body.append(tile)
      await tile.updateComplete
      await page.viewport(390, 844)
      await expect.poll(() => window.innerWidth).toBe(390)
      const heads = () => [
        ...tile.shadowRoot!.querySelectorAll<HTMLElement>('.lintje-sankey__source-head'),
      ]
      await expect.poll(() => heads().length).toBe(2)
      const line = (head: Element) => getComputedStyle(head, '::after').borderTopWidth
      const reach = (head: Element) => -Number.parseFloat(getComputedStyle(head, '::after').top)
      const ring = () => Number.parseFloat(getComputedStyle(heads()[0]).outlineOffset)
      expect(line(heads()[0])).toBe('2px')
      expect(reach(heads()[0])).toBe(4)
      await tabTo(tile, () => heads()[0])
      expect(tile.shadowRoot!.activeElement).toBe(heads()[0])
      expect(getComputedStyle(heads()[0]).outlineColor).toBe(colourIn(tile, '--color-focus'))
      expect(line(heads()[0])).toBe('2px')
      expect(ring()).toBeGreaterThan(reach(heads()[0]))
      // The other one has the ring and no line.
      await userEvent.keyboard(TAB)
      expect(tile.shadowRoot!.activeElement).toBe(heads()[1])
      expect(getComputedStyle(heads()[1], '::after').content).toBe('none')
    })
  }
})

describe('a tile that loads again', () => {
  afterEach(async () => {
    delete document.documentElement.dataset.styleVersion
    await page.viewport(1440, 900)
    await expect.poll(() => window.innerWidth).toBe(1440)
  })

  const labels = ['ma', 'di', 'wo']
  const charts: Record<string, ChartSpec> = {
    line: { kind: 'line', labels, series: [{ label: 'Aanvragen', values: [3, 5, 4] }] },
    radar: {
      kind: 'radar',
      axes: ['Tijdig', 'Volledig', 'Juist', 'Bereikbaar', 'Helder'],
      max: 10,
      series: [{ label: 'Nu', values: [7, 8, 6, 5, 7] }],
    },
    'horizontal-bar': {
      kind: 'horizontal-bar',
      rows: labels.map((label, i) => ({ label, value: i + 2 })),
      threshold: 3,
    },
    heatmap: {
      kind: 'heatmap',
      columnLabels: labels,
      rowLabels: ['a', 'b'],
      values: [labels.map((_, i) => i), labels.map((_, i) => i)],
    },
  }

  for (const style of ['classic', 'new']) {
    for (const [kind, chart] of Object.entries(charts)) {
      it(`keeps its height under a title over two lines, ${kind}, ${style}`, async () => {
        if (style === 'new') document.documentElement.dataset.styleVersion = 'new'
        await page.viewport(390, 844)
        await expect.poll(() => window.innerWidth).toBe(390)
        const tile = document.createElement('lintje-chart')
        const title = () =>
          tile
            .shadowRoot!.querySelector('lintje-tile')!
            .shadowRoot!.querySelector('.lintje-tile__title')!
        const height = () => tile.getBoundingClientRect().height
        tile.style.display = 'block'
        tile.data = { title: 'Aanvragen per loket', description: 'Aanvragen.', chart }
        document.body.append(tile)
        await tile.updateComplete
        await document.fonts.ready
        await frames(3)
        // Words are added until the title has just wrapped beside its buttons.
        const line = title().getBoundingClientRect().height
        for (let i = 0; i < 40 && title().getBoundingClientRect().height < 1.5 * line; i++) {
          tile.data = { ...tile.data, title: `${tile.data.title} n` }
          await tile.updateComplete
          await frames()
        }
        expect(title().getBoundingClientRect().height).toBeCloseTo(2 * line, 0)
        const ready = height()
        for (const state of ['loading', 'ready', 'loading'] as const) {
          tile.data = { ...tile.data, state }
          await tile.updateComplete
          await frames(2)
          expect(Math.abs(height() - ready), state).toBeLessThanOrEqual(1)
        }
        // The room is the buttons', not a height: a wider tile takes its title back to one line.
        await page.viewport(760, 844)
        await expect.poll(() => window.innerWidth).toBe(760)
        await frames(2)
        expect(title().getBoundingClientRect().height).toBeCloseTo(line, 0)
      })
    }
  }
})
