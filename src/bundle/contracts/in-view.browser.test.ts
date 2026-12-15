/**
 * Drawing in (`data-in-view`): a chart draws in, and a KPI counts up, once it stands in view with
 * a size, also when its box gets that size while it already stands in view, as in a tab panel that
 * renders late.
 */
import { afterEach, expect, it, vi } from 'vitest'
import '../../components/charts/chart/chart'
import '../../components/charts/kpi/kpi'
import '../../components/map/map/map'
import type { ChartData, MapData } from '../../types'

type Mountable = HTMLElement & { updateComplete: Promise<unknown> }

const BAR: ChartData = {
  title: 'Aanvragen',
  description: 'Aanvragen per jaar.',
  state: 'ready',
  chart: { kind: 'bar', labels: ['2024', '2025', '2026'], values: [10, 12, 14] },
}

const ROUTE: MapData = {
  variant: 'route',
  geo: 'netherlands',
  fit: 'data',
  description: 'Route langs drie haltes.',
  values: [
    { id: 'a', label: 'A', value: null, lon: 5.12, lat: 52.09 },
    { id: 'b', label: 'B', value: null, lon: 5.45, lat: 52.2 },
    { id: 'c', label: 'C', value: null, lon: 5.9, lat: 52.35 },
  ],
}

// The map as in the report: `plain`, with its own height.
const ROWS: {
  tag: string
  properties: Record<string, unknown>
  attributes?: Record<string, string>
  /** Whether it has drawn in, where `data-in-view` does not say it. */
  drawn?: (root: ShadowRoot) => boolean
}[] = [
  { tag: 'lintje-chart', properties: { data: BAR } },
  {
    tag: 'lintje-map',
    properties: { data: ROUTE },
    attributes: { plain: '', style: 'display: block; height: 384px' },
  },
  {
    tag: 'lintje-kpi',
    properties: { label: 'Aanvragen', value: '1.284' },
    // The figure it counts with lies over the final one until the count is done.
    drawn: (root) => root.querySelector('.lintje-kpi__count-live') === null,
  },
]

afterEach(() => {
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

/** The browser of the tests asks for reduced motion, and without motion a KPI does not count. */
function allowMotion(): void {
  const real = window.matchMedia.bind(window)
  vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
    real(query.includes('prefers-reduced-motion') ? 'not all' : query),
  )
}

/** Whether `node` or a shadow root under it holds an element that has drawn in. */
function drawnIn(node: ShadowRoot): boolean {
  if (node.querySelector('[data-in-view]')) return true
  return [...node.querySelectorAll('*')].some(
    (child) => child.shadowRoot !== null && drawnIn(child.shadowRoot),
  )
}

const frames = (count: number): Promise<void> =>
  new Promise((resolve) => {
    const step = (left: number) =>
      left ? requestAnimationFrame(() => step(left - 1)) : setTimeout(resolve)
    step(count)
  })

it.each(ROWS)(
  '$tag draws in when its box gets its width in view',
  async ({ tag, properties, attributes = {}, drawn = drawnIn }) => {
    allowMotion()
    const box = document.createElement('div')
    box.style.width = '0'
    const element = document.createElement(tag) as Mountable
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value)
    Object.assign(element, properties)
    box.append(element)
    document.body.append(box)
    await element.updateComplete
    await frames(4)
    expect(drawn(element.shadowRoot!)).toBe(false)

    box.style.width = '800px'
    await expect.poll(() => drawn(element.shadowRoot!)).toBe(true)
  },
)
