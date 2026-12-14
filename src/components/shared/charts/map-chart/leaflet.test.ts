/**
 * The map's surface: Leaflet, with the design system's own drawing in its svg. Leaflet lays a
 * map out in any box that reports a size, so the container here reports one and the projection
 * runs as in a browser; what has no layout — where a mark stands — is stubbed per test.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as L from 'leaflet'
import { LeafletSurface, type LeafletSyncOptions } from './leaflet'
import { ChartController } from '../shared/controller'
import { GEOS } from './geo'
import { REVEAL_MARGIN } from './reveal'

const BASEMAP = { kind: 'wms' as const, url: 'https://x/wms', layers: 'l', attribution: 'x' }

const DATA = {
  variant: 'points' as const,
  geo: 'netherlands' as const,
  description: 'Loketten.',
  seriesLabels: { 'dark-yellow': 'Boven norm' },
  values: [
    {
      id: 'ein',
      label: 'Eindhoven',
      value: 21,
      lon: 5.39,
      lat: 51.45,
      series: 'dark-yellow' as const,
    },
    { id: 'rtm', label: 'Rotterdam', value: 8, lon: 4.44, lat: 51.96 },
  ],
}

interface Surface {
  instance: LeafletSurface
  container: HTMLElement
  area: HTMLElement
  options: LeafletSyncOptions
}

function surface(
  options: Partial<LeafletSyncOptions> = {},
  data: unknown = DATA,
  buttons = true,
  width = 600,
): Surface {
  const instance = new LeafletSurface(new ChartController(() => {}))
  const container = document.createElement('div')
  Object.defineProperty(container, 'clientWidth', { value: width })
  Object.defineProperty(container, 'clientHeight', { value: 400 })
  // The map area: the container and, top right, the zoom buttons over it.
  const area = document.createElement('div')
  const zoom = document.createElement('div')
  zoom.className = 'lintje-map-chart__zoom'
  zoom.getBoundingClientRect = () =>
    ({ left: width - 48, right: width, top: 8, bottom: 152, width: 48, height: 144 }) as DOMRect
  area.append(container)
  if (buttons) area.append(zoom)
  document.body.append(area)
  const full: LeafletSyncOptions = {
    unit: 'min',
    active: null,
    hidden: [],
    hiddenLayers: [],
    area: null,
    chosen: [],
    tool: null,
    drawn: () => {},
    drawStart: () => {},
    drawCancel: () => {},
    stopTool: () => {},
    drag: true,
    zoom: true,
    scale: false,
    select: () => {},
    clear: () => {},
    mobile: false,
    mode: 'light',
    ...options,
  }
  instance.attach(container)
  instance.sync(data as never, full)
  return { instance, container, area, options: full }
}

const mark = (container: HTMLElement, id: string): SVGElement =>
  container.querySelector<SVGElement>(`[data-mark-id="${id}"]`)!

/** A mark at a place in the map's pixels, which happy-dom cannot measure. */
function standAt(element: Element, box: { left: number; top: number; size: number }): void {
  element.getBoundingClientRect = () =>
    ({
      left: box.left,
      top: box.top,
      right: box.left + box.size,
      bottom: box.top + box.size,
      width: box.size,
      height: box.size,
    }) as DOMRect
}

/** The focus as the keyboard gives it: happy-dom answers `:focus-visible` from the document only. */
function keyboardFocus(element: Element): void {
  Object.defineProperty(element, 'matches', {
    value: (selector: string) => selector === ':focus-visible',
  })
  element.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
}

describe('the map surface', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
  })

  it("undoes the selection on the map's own click, not on one on a mark", () => {
    const clear = vi.fn()
    const select = vi.fn()
    const { container } = surface({ clear, select })
    mark(container, 'ein').dispatchEvent(new MouseEvent('click', { bubbles: true }))
    expect(select).toHaveBeenCalledWith(expect.objectContaining({ id: 'ein' }))
    expect(clear).not.toHaveBeenCalled()
    container.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    expect(clear).toHaveBeenCalled()
  })

  it("zooms on a finger's double tap itself, and leaves a mouse's double click to Leaflet", () => {
    const tap = (target: Element, time: number, kind = 'touch'): void => {
      for (const [type, at] of [
        ['pointerdown', time],
        ['pointerup', time + 50],
      ] as const) {
        const event = new PointerEvent(type, {
          bubbles: true,
          pointerId: 1,
          pointerType: kind,
          clientX: 300,
          clientY: 200,
        })
        Object.defineProperty(event, 'timeStamp', { value: at })
        target.dispatchEvent(event)
      }
    }
    const { instance, container } = surface()
    const map = instance.map!
    const zoom = vi.spyOn(map, 'setZoomAround')
    const before = map.getZoom()
    // On a mark too: a click there stops at the mark, but the count is taken before it.
    tap(container, 1000)
    tap(mark(container, 'ein'), 1150)
    expect(zoom).toHaveBeenCalledTimes(1)
    expect(zoom.mock.calls[0]![1]).toBe(before + 1)
    // A finger leaves Leaflet's double-click zoom off, so one double tap never zooms twice.
    expect(map.doubleClickZoom.enabled()).toBe(false)
    tap(container, 2000, 'mouse')
    tap(container, 2150, 'mouse')
    expect(zoom).toHaveBeenCalledTimes(1)
    expect(map.doubleClickZoom.enabled()).toBe(true)
    instance.destroy()
  })

  it('does not zoom on a double tap while a tool draws or the zoom is off', () => {
    for (const options of [{ tool: 'lasso' as const }, { zoom: false }]) {
      const { instance, container } = surface(options)
      const zoom = vi.spyOn(instance.map!, 'setZoomAround')
      for (const time of [0, 150]) {
        for (const type of ['pointerdown', 'pointerup']) {
          const event = new PointerEvent(type, { pointerId: 1, pointerType: 'touch' })
          Object.defineProperty(event, 'timeStamp', { value: time })
          container.dispatchEvent(event)
        }
      }
      expect(zoom).not.toHaveBeenCalled()
      // A tool listens for Escape on the document; the next test shares that document.
      instance.destroy()
      document.body.innerHTML = ''
    }
  })

  it('draws every mark once, as a symbol with the shape of its series, placed by the surface', () => {
    const { container } = surface()
    const points = container.querySelectorAll('.lintje-map-chart__point')
    expect(points).toHaveLength(2)
    const ein = mark(container, 'ein')
    expect(ein.classList.contains('lintje-map-chart__symbol')).toBe(true)
    expect(ein.style.transform).toMatch(/^translate\([\d.-]+px, [\d.-]+px\) scale\(1\)$/)
    expect(ein.getAttribute('aria-label')).toBe('Eindhoven: 21 min, Boven norm')
    // A square, never a circle's arcs.
    const shape = ein.querySelector('.lintje-map-chart__point-shape')!
    expect(shape.getAttribute('d')).not.toContain(' a ')
    // The land of the geometry, under the marks.
    expect(container.querySelector('.lintje-map-chart__land')).not.toBeNull()
  })

  it('draws a point without a figure at the fixed size, hatched, never as a dot of zero', () => {
    const { container } = surface(
      {},
      {
        ...DATA,
        values: [...DATA.values, { id: 'gap', label: 'Gat', value: null, lon: 5, lat: 52 }],
      },
    )
    const gap = mark(container, 'gap')
    expect(gap.querySelector('.lintje-map-chart__point-hatch')?.getAttribute('fill')).toMatch(
      /^url\(#map-hatch-/,
    )
    // Radius 6: the shape spans 12.
    expect(gap.querySelector('.lintje-map-chart__point-shape')?.getAttribute('d')).toContain('6')
  })

  it('hatches a point without a figure on a basemap of series points, its pattern beside it', () => {
    const { container } = surface(
      {},
      {
        ...DATA,
        basemap: BASEMAP,
        values: [
          DATA.values[0],
          { id: 'gap', label: 'Gat', value: null, lon: 5, lat: 52, series: 'dark-yellow' as const },
        ],
      },
    )
    const gap = mark(container, 'gap')
    const fill = gap.querySelector('.lintje-map-chart__point-hatch')?.getAttribute('fill') ?? ''
    const [, id] = /^url\(#(.+)\)$/.exec(fill) ?? []
    expect(id).toMatch(/^map-hatch-/)
    expect(gap.closest('svg')?.querySelector(`pattern[id="${id}"]`)).not.toBeNull()
  })

  it('scales the drawing to the zoom and the symbols back, so a point keeps its size', () => {
    const { instance, container } = surface()
    const group = container.querySelector('.lintje-map-chart__data')!
    expect(group.getAttribute('transform')).toMatch(/ scale\(1\)$/)
    instance.zoomIn()
    expect(group.getAttribute('transform')).toMatch(/ scale\(2\)$/)
    expect(mark(container, 'ein').style.transform).toMatch(/ scale\(0\.5\)$/)
    expect(
      container.querySelector('.lintje-map-chart__hatch')?.getAttribute('patternTransform'),
    ).toBe('rotate(45) scale(0.5)')
  })

  it('lets a point that follows the zoom grow with the ground, within 2–28 px', () => {
    const { instance, container } = surface({}, { ...DATA, size: { zoom: true } })
    const largest = mark(container, 'ein') // 18 px: one zoom in would make it 36, so it stops at 28
    const smaller = mark(container, 'rtm') // 8/21 of the figure: well inside the band, so it doubles
    expect(largest.style.transform).toMatch(/ scale\(1\)$/)
    instance.zoomIn()
    const radius = (symbol: SVGElement) => Number(symbol.getAttribute('data-r'))
    expect(largest.style.transform).toMatch(` scale(${28 / (radius(largest) * 2)})`)
    expect(smaller.style.transform).toMatch(/ scale\(1\)$/)
    expect(radius(smaller) * 2).toBeLessThan(28)
  })

  it('draws the credit with a basemap only, and leaves the land to its tiles', () => {
    const plain = surface()
    expect(plain.container.querySelector('.leaflet-control-attribution')).toBeNull()
    expect(plain.container.querySelectorAll('.lintje-map-chart__land')).toHaveLength(1)
    const tiled = surface({}, { ...DATA, basemap: BASEMAP })
    expect(tiled.container.querySelector('.leaflet-control-attribution')?.textContent).toContain(
      'x',
    )
    expect(tiled.container.querySelectorAll('.lintje-map-chart__land')).toHaveLength(0)
    const classes = surface(
      {},
      {
        ...DATA,
        basemap: BASEMAP,
        variant: 'choropleth',
        values: [{ id: 'NL', label: 'Nederland', value: 3 }],
      },
    )
    // A choropleth's area is drawn as an area with a row, over the tiles; the land is not.
    expect(classes.container.querySelectorAll('.lintje-map-chart__land')).toHaveLength(0)
    expect(classes.container.querySelectorAll('.lintje-map-chart__polygon')).toHaveLength(1)
  })

  it('pans a mark the keyboard reaches under an overlay clear of it, by the shortest way', () => {
    const { instance, container } = surface({}, { ...DATA, values: [DATA.values[1]] })
    const rtm = mark(container, 'rtm')
    // Radius 18 around x 580: under the buttons, which start at 552.
    standAt(rtm, { left: 562, top: 2, size: 36 })
    const spy = vi.spyOn(instance.map!, 'panBy').mockReturnValue(instance.map!)
    keyboardFocus(rtm)
    expect(spy).toHaveBeenCalledTimes(1)
    const [x, y] = spy.mock.calls[0]![0] as [number, number]
    // The mark ends 8 px before the buttons.
    expect(x).toBe(54)
    expect(y).toBe(-0)
  })

  it('leaves the view alone on a focus from the pointer', () => {
    const { instance, container } = surface({}, { ...DATA, values: [DATA.values[1]] })
    const rtm = mark(container, 'rtm')
    standAt(rtm, { left: 562, top: 2, size: 36 })
    const spy = vi.spyOn(instance.map!, 'panBy')
    rtm.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
    expect(spy).not.toHaveBeenCalled()
  })
})

/** A route of three stops within one town, the last reached by an assumed stretch. */
const ROUTE = {
  variant: 'route' as const,
  geo: 'netherlands' as const,
  description: 'Een route.',
  fit: 'data' as const,
  seriesLabels: { violet: 'Bezocht' },
  values: [
    { id: 'a', label: 'Start', value: null, lon: 5.11, lat: 52.09, series: 'violet' as const },
    { id: 'b', label: 'Halverwege', value: null, lon: 5.12, lat: 52.095 },
    { id: 'c', label: 'Eind', value: null, lon: 5.13, lat: 52.088, estimated: true },
  ],
}

describe('a route', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
  })

  it('joins the stops in order, an assumed stretch dotted, under the stops', () => {
    const { container } = surface({}, ROUTE)
    const legs = [...container.querySelectorAll('.lintje-map-chart__route-leg')]
    expect(legs).toHaveLength(2)
    expect(legs.map((leg) => leg.classList.contains('is-estimated'))).toEqual([false, true])
    // An arrowhead halfway each stretch, turned along it and kept at its pixel size.
    const arrows = [...container.querySelectorAll('.lintje-map-chart__route-arrow')]
    expect(arrows).toHaveLength(2)
    expect(arrows[0].closest('.lintje-map-chart__symbol')).not.toBeNull()
    // The first stretch runs east and a little north: just above the horizontal.
    const angle = Number(/rotate\((-?[\d.]+)\)/.exec(arrows[0].getAttribute('transform')!)![1])
    expect(angle).toBeLessThan(0)
    expect(angle).toBeGreaterThan(-90)
    // The line is no mark: the stops say what it says.
    expect(container.querySelector('.lintje-map-chart__route')?.getAttribute('aria-hidden')).toBe(
      'true',
    )
    const route = container.querySelector('.lintje-map-chart__route')!
    expect(
      route.compareDocumentPosition(mark(container, 'a')) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it('leaves the arrowheads out when the host says so, on the map or on a layer', () => {
    expect(
      surface({}, { ...ROUTE, arrows: false }).container.querySelector(
        '.lintje-map-chart__route-arrow',
      ),
    ).toBeNull()
    const { geo, description, fit, values, seriesLabels } = ROUTE
    const plots = surface(
      {},
      {
        variant: 'plots',
        geo,
        description,
        fit,
        plots: [{ variant: 'route', values, seriesLabels, arrows: false }],
      },
    )
    expect(plots.container.querySelector('.lintje-map-chart__route-leg')).not.toBeNull()
    expect(plots.container.querySelector('.lintje-map-chart__route-arrow')).toBeNull()
  })

  it('draws a stop without a figure as a point, never as "geen gegevens"', () => {
    const { container } = surface({}, ROUTE)
    expect(mark(container, 'a').getAttribute('aria-label')).toBe('Start, Bezocht: punt 1 van 3')
    expect(mark(container, 'c').getAttribute('aria-label')).toBe(
      'Eind: punt 3 van 3, vanaf Halverwege: Verloop aangenomen',
    )
    expect(container.querySelector('.lintje-map-chart__point-hatch')).toBeNull()
    expect(container.querySelector('.lintje-map-chart__point-shape--empty')).toBeNull()
  })
})

describe('a map that opens on its data', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
  })

  it('opens on the marks, at street level for a town, and zooms out to the whole area', () => {
    const whole = surface({}, { ...ROUTE, fit: undefined }).instance.map!
    const { instance } = surface({}, ROUTE)
    const map = instance.map!
    expect(map.getZoom()).toBeGreaterThan(13)
    expect(map.getZoom()).toBeLessThanOrEqual(16)
    expect(map.getBounds().contains([52.09, 5.11])).toBe(true)
    expect(map.getBounds().contains([52.088, 5.13])).toBe(true)
    expect(map.getMinZoom()).toBeCloseTo(whole.getMinZoom())
    expect(map.getMaxZoom()).toBeCloseTo(map.getZoom() + 3)
    // The reset returns to the marks, not to the whole area.
    map.setZoom(map.getMinZoom(), { animate: false })
    instance.home()
    expect(map.getZoom()).toBeGreaterThan(13)
  })

  it('opens on new marks as it would afresh, after marks across the country', () => {
    const fresh = surface({}, ROUTE).instance.map!
    const wide = {
      ...ROUTE,
      values: [
        { ...ROUTE.values[0], lon: 3.6, lat: 51.4 },
        { ...ROUTE.values[1], lon: 6.9, lat: 53.3 },
      ],
    }
    const { instance, options } = surface({}, wide)
    instance.sync(ROUTE as never, options)
    expect(instance.map!.getZoom()).toBeCloseTo(fresh.getZoom())
    expect(instance.map!.getMaxZoom()).toBeCloseTo(fresh.getMaxZoom())
  })

  it('narrows its zoom without a glide, which would land after the new view on the old one', () => {
    const wide = {
      ...ROUTE,
      values: [
        { ...ROUTE.values[0], lon: 5.0, lat: 51.9 },
        { ...ROUTE.values[1], lon: 5.6, lat: 52.3 },
      ],
    }
    const fresh = surface({}, wide).instance.map!
    const { instance, options } = surface({}, ROUTE)
    // Leaflet glides a zoom of a few steps in the next frame, after the new view is set.
    const leaflet = L.Map.prototype as unknown as {
      _tryAnimatedZoom: (center: L.LatLng, zoom: number, options?: L.ZoomOptions) => boolean
    }
    const glides = vi.spyOn(leaflet, '_tryAnimatedZoom')
    instance.sync(wide as never, options)
    const glided = glides.mock.calls.filter((call) => call[2]?.animate !== false)
    glides.mockRestore()
    expect(glided).toHaveLength(0)
    expect(instance.map!.getZoom()).toBeCloseTo(fresh.getZoom())
  })

  it('opens other marks on their own home, not on the view kept for the last', () => {
    const fresh = surface({}, ROUTE).instance.map!
    const wide = { ...ROUTE, fit: undefined }
    const { instance, options, container } = surface({}, wide)
    instance.map!.setView([53, 6.5], instance.map!.getZoom() + 2, { animate: false })
    // The surface goes, while the tile loads, and comes back with other data.
    instance.attach(undefined)
    instance.attach(container)
    instance.sync(ROUTE as never, options)
    expect(instance.map!.getZoom()).toBeCloseTo(fresh.getZoom())
  })

  it('opens the marks beside the column of buttons, not under it', () => {
    const map = surface({}, ROUTE).instance.map!
    const east = map.latLngToContainerPoint([52.088, 5.13])
    // The buttons start at 552.
    expect(east.x).toBeLessThan(544)
  })

  it('opens the whole area beside the column of buttons', () => {
    const world = { ...DATA, geo: 'world' as const }
    const map = surface({}, world).instance.map!
    const [west, , east] = GEOS.world.bbox!
    const edge = map.latLngToContainerPoint([0, east])
    // The buttons start at 552, with the margin beside them.
    expect(edge.x).toBeLessThanOrEqual(552 - REVEAL_MARGIN + 0.5)
    expect(map.latLngToContainerPoint([0, west]).x).toBeGreaterThanOrEqual(8 - 0.5)
    expect(map.getMinZoom()).toBeLessThanOrEqual(map.getZoom())
    // Without the buttons the area opens close to the edge, as before.
    const bare = surface({}, world, false).instance.map!
    expect(bare.latLngToContainerPoint([0, east]).x).toBeGreaterThan(edge.x)
  })

  it('opens the whole area under the column on a map too narrow to give it up', () => {
    const world = { ...DATA, geo: 'world' as const }
    // At 300 px the column takes a fifth of the width: the area keeps its zoom, for its base map.
    const map = surface({}, world, true, 300).instance.map!
    const bare = surface({}, world, false, 300).instance.map!
    expect(map.getZoom()).toBeCloseTo(bare.getZoom(), 5)
    expect(map.getMinZoom()).toBeCloseTo(bare.getMinZoom(), 5)
  })

  it('centres a whole area that the height already keeps clear of the buttons', () => {
    const [west, , east] = GEOS.netherlands.bbox!
    const map = surface().instance.map!
    const bare = surface({}, DATA, false).instance.map!
    // The Netherlands is tall: it opens where it opened without the column, not shifted left.
    expect(map.getZoom()).toBeCloseTo(bare.getZoom(), 5)
    expect(map.latLngToContainerPoint([52, west]).x).toBeCloseTo(
      bare.latLngToContainerPoint([52, west]).x,
      1,
    )
    expect(map.latLngToContainerPoint([52, east]).x).toBeLessThanOrEqual(552 - REVEAL_MARGIN + 0.5)
  })

  it('opens on one point no deeper than street level', () => {
    const { instance } = surface({}, { ...ROUTE, values: [ROUTE.values[0]] })
    expect(instance.map!.getZoom()).toBe(16)
  })
})

describe('a mark the host chooses', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
  })

  const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))

  it('is panned to the middle when it is out of view', async () => {
    const { instance, container, options } = surface({}, { ...DATA, geo: 'world', fit: 'data' })
    const map = instance.map!
    // Zoomed in on Rotterdam, Eindhoven is out of view.
    map.setView([51.96, 4.44], map.getMaxZoom(), { animate: false })
    const spy = vi.spyOn(map, 'panBy').mockReturnValue(map)
    instance.sync({ ...DATA, geo: 'world', fit: 'data' } as never, { ...options, reveal: 'ein' })
    await frame()
    expect(spy).toHaveBeenCalledTimes(1)
    expect(document.activeElement).not.toBe(mark(container, 'ein'))
  })

  it('leaves the view alone when it is in view', async () => {
    const { instance, options } = surface()
    const spy = vi.spyOn(instance.map!, 'panBy')
    instance.sync(DATA as never, { ...options, reveal: 'rtm' })
    await frame()
    expect(spy).not.toHaveBeenCalled()
  })
})

describe('the edge of a map point', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
  })

  it('edges a light series in its dark edge, and a dark one in its own colour', () => {
    const { container } = surface(
      {},
      {
        ...DATA,
        seriesLabels: { 'mint-green': 'Licht', 'sky-blue': 'Donker' },
        values: [
          { ...DATA.values[0], series: 'mint-green' as const },
          { ...DATA.values[1], series: 'sky-blue' as const },
        ],
      },
    )
    const edge = (id: string) =>
      mark(container, id)
        .querySelector<SVGElement>('.lintje-map-chart__point-shape--series')!
        .style.getPropertyValue('--lintje-series-edge')
    expect(edge('ein')).toBe('var(--color-chart-mint-green-edge)')
    expect(edge('rtm')).toBe('')
  })
})

describe('the provinces', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
  })

  it('draws the twelve provinces, and a figure for NL-UT colours Utrecht', () => {
    const { container } = surface(
      {},
      {
        variant: 'choropleth',
        geo: 'provinces',
        description: 'Aanvragen per provincie.',
        values: [
          { id: 'NL-UT', label: 'Utrecht', value: 8 },
          { id: 'NL-GR', label: 'Groningen', value: null },
        ],
      },
    )
    expect(container.querySelectorAll('.lintje-map-chart__land')).toHaveLength(12)
    const utrecht = mark(container, 'NL-UT')
    expect(utrecht.getAttribute('aria-label')).toBe('Utrecht: 8 min')
    expect(utrecht.querySelector('.lintje-map-chart__polygon-shape')?.getAttribute('fill')).toBe(
      'var(--color-chart-seq-5)',
    )
    // Without a figure hatched, never coloured as zero; without a row plain land.
    expect(
      mark(container, 'NL-GR').querySelector('.lintje-map-chart__polygon-hatch'),
    ).not.toBeNull()
    expect(mark(container, 'NL-NH')).toBeNull()
  })
})

describe('the basemap in dark', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
  })

  /** The map's WMS layers, with the address and the layers they ask for. */
  function tiles(
    instance: LeafletSurface,
  ): { layer: L.TileLayer.WMS; url: string; layers: string }[] {
    const found: { layer: L.TileLayer.WMS; url: string; layers: string }[] = []
    instance.map!.eachLayer((layer) => {
      if (layer instanceof L.TileLayer.WMS) {
        const url = (layer as unknown as { _url: string })._url
        found.push({ layer, url, layers: layer.wmsParams.layers })
      }
    })
    return found
  }

  it('keeps the light basemap in dark without a dark one, and the same tile layer', () => {
    const data = { ...DATA, basemap: BASEMAP }
    const { instance, options } = surface({}, data)
    const [light] = tiles(instance)
    instance.sync(data as never, { ...options, mode: 'dark' })
    const after = tiles(instance)
    expect(after).toHaveLength(1)
    expect(after[0]!.layer).toBe(light!.layer)
    expect(after[0]).toMatchObject({ url: 'https://x/wms', layers: 'l' })
  })

  it('draws the dark basemap in dark and the light one in light, on the same map', () => {
    const data = {
      ...DATA,
      basemap: BASEMAP,
      basemapDark: { ...BASEMAP, url: 'https://x/dark', layers: 'd', attribution: 'y' },
    }
    const { instance, container, options } = surface({}, data)
    expect(tiles(instance)).toMatchObject([{ url: 'https://x/wms', layers: 'l' }])
    instance.zoomIn()
    const map = instance.map
    const zoom = map!.getZoom()
    const drawing = container.querySelector('.lintje-map-chart__data')
    instance.sync(data as never, { ...options, mode: 'dark' })
    expect(tiles(instance)).toMatchObject([{ url: 'https://x/dark', layers: 'd' }])
    // Only the tiles changed: the map, its view and its drawing stand.
    expect(instance.map).toBe(map)
    expect(map!.getZoom()).toBe(zoom)
    expect(container.querySelector('.lintje-map-chart__data')).toBe(drawing)
    expect(mark(container, 'ein')).not.toBeNull()
    // The credit is the dark basemap's own.
    expect(container.querySelector('.leaflet-control-attribution')?.textContent).toContain('y')
    instance.sync(data as never, { ...options, mode: 'light' })
    expect(tiles(instance)).toMatchObject([{ url: 'https://x/wms', layers: 'l' }])
    expect(container.querySelector('.leaflet-control-attribution')?.textContent).toContain('x')
  })
})
