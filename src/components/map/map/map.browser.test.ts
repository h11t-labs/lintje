/**
 * The map's focus in a browser: a ring the map area would clip, a mark the overlays would hide
 * (WCAG 2.4.7, 2.4.11), the tooltip of the keyboard's mark, drawing with the keyboard and a thin
 * flow's target (2.1.1, 2.5.8). happy-dom lays nothing out, and Leaflet pans with an animation.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { cdp, commands, page, server, userEvent } from 'vitest/browser'
import './map'
import '../../overlays/modal/modal'
import { TOOL_HINTS } from '../../shared/charts/map-chart/map-chart'
import { TAB } from '../../../core/test-keys'
import type { MapData } from '../../../types'
import { frames } from '../../../core/test-frames'

declare module 'vitest/browser' {
  interface BrowserCommands {
    emulateForcedColors: (on: boolean) => Promise<void>
  }
}

type MapElement = HTMLElement & { data: MapData; updateComplete: Promise<unknown> }

// Groningen, the north-east corner of the country, where the zoom buttons stand.
const CORNER = { id: 'gro', label: 'Groningen', value: 4, lon: 7.15, lat: 53.45 }
const MIDDLE = { id: 'utr', label: 'Utrecht', value: 12, lon: 5.12, lat: 52.09 }
const SOUTH = { id: 'maa', label: 'Maastricht', value: 8, lon: 5.69, lat: 50.85 }

const BASEMAP = { kind: 'wms' as const, url: 'https://wms.invalid/', layers: 'x', attribution: 'x' }

async function mount(extra: Partial<MapData> = {}, width = 320): Promise<MapElement> {
  // Narrow, so the country fills the width and its corner reaches the overlays.
  const frame = document.createElement('div')
  frame.style.width = `${width}px`
  const element = document.createElement('lintje-map') as MapElement
  element.data = {
    variant: 'points',
    geo: 'netherlands',
    values: [MIDDLE, CORNER, SOUTH],
    unit: 'aantal',
    description: 'Loketten in Nederland.',
    ...extra,
  } as MapData
  frame.append(element)
  document.body.append(frame)
  await element.updateComplete
  // The map builds once its box is measured, a frame later.
  await expect
    .poll(() => root(element).querySelectorAll('[data-mark-id]').length)
    .toBeGreaterThan(0)
  await frames()
  return element
}

const root = (element: MapElement): ShadowRoot => element.shadowRoot!
const mark = (element: MapElement, id: string): Element =>
  root(element).querySelector(`[data-mark-id="${id}"]`)!
const zoomButtons = (element: MapElement): DOMRect =>
  root(element).querySelector('.lintje-map-chart__zoom')!.getBoundingClientRect()

/** The focus layer over the drawing, and the copy of the focused mark in it. */
const focusLayer = (element: MapElement): Element =>
  root(element).querySelector('.lintje-map-chart__focus')!
const copy = (element: MapElement): Element | null =>
  focusLayer(element).querySelector('.is-focused')

/** A colour token as the browser resolves it, through a probe in the map's own root. */
function resolved(element: MapElement, token: string): string {
  const probe = document.createElement('i')
  probe.style.color = `var(${token})`
  root(element).append(probe)
  const colour = getComputedStyle(probe).color
  probe.remove()
  return colour
}

/** Whether `later` comes after `earlier` in the document, so svg paints it over. */
const paintsOver = (later: Node, earlier: Node): boolean =>
  Boolean(earlier.compareDocumentPosition(later) & Node.DOCUMENT_POSITION_FOLLOWING)

function overlaps(a: DOMRect, b: DOMRect): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
}

function inside(a: DOMRect, b: DOMRect): boolean {
  return a.left >= b.left && a.right <= b.right && a.top >= b.top && a.bottom <= b.bottom
}

/** Focus as the keyboard gives it: a key first, so the browser draws the ring. */
async function keyboardFocus(element: Element): Promise<void> {
  await userEvent.keyboard('{Shift}')
  ;(element as HTMLElement).focus()
}

afterEach(() => document.body.replaceChildren())

describe('the map', () => {
  it('moves a mark the keyboard reaches out from under the zoom buttons', async () => {
    const element = await mount()
    expect(overlaps(mark(element, 'gro').getBoundingClientRect(), zoomButtons(element))).toBe(true)
    await keyboardFocus(mark(element, 'gro'))
    await expect
      .poll(() => overlaps(mark(element, 'gro').getBoundingClientRect(), zoomButtons(element)))
      .toBe(false)
    const area = root(element).querySelector('.lintje-map-chart__area')!.getBoundingClientRect()
    expect(inside(mark(element, 'gro').getBoundingClientRect(), area)).toBe(true)
  })

  it.each([0.625, 1.5])(
    'moves a mark the keyboard reaches out from under the zoom buttons, at scale %s',
    async (scale) => {
      const element = await mount()
      // A host that scales the map, as a slide does; Leaflet's pan is in the layout's px.
      const frame = element.parentElement!
      frame.style.transform = `scale(${scale})`
      frame.style.transformOrigin = '0 0'
      await frames()
      expect(overlaps(mark(element, 'gro').getBoundingClientRect(), zoomButtons(element))).toBe(
        true,
      )
      await keyboardFocus(mark(element, 'gro'))
      await expect
        .poll(() => overlaps(mark(element, 'gro').getBoundingClientRect(), zoomButtons(element)))
        .toBe(false)
      const area = root(element).querySelector('.lintje-map-chart__area')!.getBoundingClientRect()
      expect(inside(mark(element, 'gro').getBoundingClientRect(), area)).toBe(true)
    },
  )

  it('draws the ring of the map itself inside it, where the area does not clip it', async () => {
    const element = await mount()
    const container = root(element).querySelector<HTMLElement>('.leaflet-container')!
    await keyboardFocus(container)
    // A layer over the panes, inside the map: an outline would lie under them.
    await expect.poll(() => getComputedStyle(container, '::after').outlineStyle).toBe('solid')
    expect(getComputedStyle(container, '::after').outlineWidth).toBe('3px')
    expect(getComputedStyle(container, '::after').outlineOffset).toBe('-3px')
    expect(getComputedStyle(container, '::after').zIndex).toBe('1000')
  })

  it('lays a focused point over a later point that covers it, and keeps the focus on it', async () => {
    // Two points on one spot: the first is drawn first, the second over it.
    const element = await mount({
      values: [MIDDLE, { ...MIDDLE, id: 'utr-2', label: 'Utrecht 2', value: 10 }],
    })
    const first = mark(element, 'utr') as SVGElement
    await keyboardFocus(first)
    await expect.poll(() => copy(element)).not.toBeNull()
    const ring = copy(element)!.querySelector('.lintje-map-chart__point-ring')!
    expect(paintsOver(ring, mark(element, 'utr-2'))).toBe(true)
    expect(getComputedStyle(ring).stroke).toBe(resolved(element, '--color-focus'))
    expect(getComputedStyle(ring).strokeWidth).toBe('8px')
    // The copy is only drawn: no button, no stop, nothing a reader hears.
    expect(copy(element)!.hasAttribute('tabindex')).toBe(false)
    expect(copy(element)!.hasAttribute('data-mark-id')).toBe(false)
    expect(focusLayer(element).getAttribute('aria-hidden')).toBe('true')
    expect(root(element).activeElement).toBe(first)
    first.blur()
    await expect.poll(() => copy(element)).toBeNull()
  })

  it('leaves the page in the middle of a zoom without an error', async () => {
    const element = await mount()
    // Vitest only fails the run on an uncaught error; the test hears it itself.
    const errors: unknown[] = []
    const record = (event: ErrorEvent): void => {
      errors.push(event.error)
      event.preventDefault()
    }
    window.addEventListener('error', record)
    try {
      root(element).querySelector<HTMLButtonElement>('.lintje-map-chart__zoom-button')!.click()
      // Leaflet starts the animation a frame later and ends it on a 250 ms timer.
      await frames()
      element.remove()
      await new Promise((resolve) => setTimeout(resolve, 400))
    } finally {
      window.removeEventListener('error', record)
    }
    expect(errors).toEqual([])
  })
})

describe('the overview', () => {
  const overviewOf = (element: MapElement): HTMLElement | null =>
    root(element).querySelector<HTMLElement>('.lintje-overview')
  const shown = (element: MapElement): boolean => overviewOf(element) !== null
  const zoomIn = (element: MapElement): void =>
    root(element).querySelector<HTMLButtonElement>('.lintje-map-chart__zoom-button')!.click()

  it('stands bottom right once zoomed in, over the scale bar, and goes on the reset', async () => {
    const element = await mount({}, 640)
    expect(shown(element)).toBe(false)
    zoomIn(element)
    await expect.poll(() => shown(element)).toBe(true)
    const overview = overviewOf(element)!
    expect(overview.getAttribute('aria-hidden')).toBe('true')
    expect(overview.querySelector('button, [tabindex]')).toBeNull()
    // The PNG is the drawing's svg in Leaflet's pane, which the overview stands outside.
    expect(overview.closest('.leaflet-container')).toBeNull()
    const scale = root(element)
      .querySelector('.lintje-map-chart__scale-bar')!
      .getBoundingClientRect()
    const box = overview.getBoundingClientRect()
    expect(box.height).toBe(100)
    expect(box.bottom).toBeLessThanOrEqual(scale.top)
    expect(overlaps(box, zoomButtons(element))).toBe(false)
    root(element)
      .querySelector<HTMLButtonElement>(
        '.lintje-map-chart__zoom-button[aria-label="Kaart terugzetten"]',
      )
      ?.click()
    await expect.poll(() => shown(element)).toBe(false)
  })

  it('goes once zoomed all the way out, also on a map that opened on its data', async () => {
    const element = await mount(
      { fit: 'data', values: [MIDDLE, { ...MIDDLE, id: 'zst', lon: 5.24 }] },
      640,
    )
    await expect.poll(() => shown(element)).toBe(true)
    const out = root(element).querySelector<HTMLButtonElement>(
      '.lintje-map-chart__zoom-button[aria-label="Uitzoomen"]',
    )!
    // Leaflet glides a quarter second per step and drops a click in the middle of one.
    for (let step = 0; step < 6; step++) {
      out.click()
      await new Promise((resolve) => setTimeout(resolve, 350))
    }

    await expect.poll(() => shown(element)).toBe(false)
  })

  it('goes where a click on it lands, and its frame follows', async () => {
    const element = await mount({}, 640)
    zoomIn(element)
    zoomIn(element)
    await expect.poll(() => shown(element)).toBe(true)
    const frame = (): DOMRect =>
      overviewOf(element)!.querySelector('.lintje-overview__frame')!.getBoundingClientRect()
    await frames()
    const box = overviewOf(element)!.getBoundingClientRect()
    const before = frame()
    // The corner of the overview furthest from the frame.
    const x = before.left - box.left > box.right - before.right ? box.left + 4 : box.right - 4
    const y = before.top - box.top > box.bottom - before.bottom ? box.top + 4 : box.bottom - 4
    await userEvent.click(overviewOf(element)!, {
      position: { x: x - box.left, y: y - box.top },
    })
    await frames()
    const after = frame()
    const centre = (rect: DOMRect) => ({
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    })
    expect(Math.hypot(centre(after).x - x, centre(after).y - y)).toBeLessThan(
      Math.hypot(centre(before).x - x, centre(before).y - y),
    )
  })

  it('is not there when the host switches it off, nor on a phone', async () => {
    const off = await mount({ controls: { overview: false } }, 640)
    zoomIn(off)
    await frames()
    expect(overviewOf(off)).toBeNull()
    off.parentElement!.remove()
    await page.viewport(390, 844)
    try {
      await expect.poll(() => window.innerWidth).toBe(390)
      const phone = await mount({}, 390)
      zoomIn(phone)
      await frames()
      expect(overviewOf(phone)).toBeNull()
    } finally {
      await page.viewport(1440, 900)
    }
  })

  it('keeps a mark the keyboard reaches clear of it', async () => {
    // Zoomed in one step round the middle, this mark lands under the overview of a map just
    // wide enough for it.
    const under = { id: 'und', label: 'Onder', value: 3, lon: 5.98, lat: 51.73 }
    const element = await mount({ values: [MIDDLE, under] }, 380)
    zoomIn(element)
    await expect.poll(() => shown(element)).toBe(true)
    await new Promise((resolve) => setTimeout(resolve, 400))
    const overview = (): DOMRect => overviewOf(element)!.getBoundingClientRect()
    expect(overlaps(mark(element, 'und').getBoundingClientRect(), overview())).toBe(true)
    await keyboardFocus(mark(element, 'und'))
    await expect
      .poll(() => overlaps(mark(element, 'und').getBoundingClientRect(), overview()))
      .toBe(false)
  })
})

// Chromium's own box: a focused SVG element with a tabindex gets it even without
// `:focus-visible`. WebKit does not focus an SVG element on a click.
describe.runIf(matchMedia('(hover: hover)').matches)('the tooltip on a narrow map', () => {
  it('stands clear of a mark with room on neither side, and stays under the pointer', async () => {
    const element = await mount()
    const target = mark(element, 'utr')
    const tooltip = (): Element | null => root(element).querySelector('.lintje-chart-tooltip')
    await userEvent.hover(target)
    await expect.poll(tooltip).not.toBeNull()
    // Longer than the grace of the pointer: a tooltip that left it would be gone.
    await new Promise((resolve) => setTimeout(resolve, 600))
    const area = root(element).querySelector('[data-tooltip-anchor]')!.getBoundingClientRect()
    const point = target.getBoundingClientRect()
    const box = tooltip()!.getBoundingClientRect()
    // Neither side has room for it.
    const middle = point.left + point.width / 2
    expect(middle + 12 + box.width).toBeGreaterThan(area.right)
    expect(middle - 12 - box.width).toBeLessThan(area.left)
    expect(overlaps(box, point)).toBe(false)
    expect(box.top).toBeGreaterThanOrEqual(area.top)
    expect(box.bottom).toBeLessThanOrEqual(area.bottom)
  })

  it.skipIf(server.browser !== 'chromium')(
    'comes at its first place without a glide, which would cross the pointer',
    async () => {
      const motion = (value: string): Promise<unknown> =>
        cdp().send('Emulation.setEmulatedMedia', {
          features: [{ name: 'prefers-reduced-motion', value }],
        })
      await motion('no-preference')
      try {
        const element = await mount()
        const glides: string[] = []
        root(element).addEventListener('transitionrun', (event) => {
          if ((event.target as Element).matches('.lintje-chart-tooltip'))
            glides.push((event as TransitionEvent).propertyName)
        })
        await userEvent.hover(mark(element, 'utr'))
        await expect.poll(() => root(element).querySelector('.lintje-chart-tooltip')).not.toBeNull()
        await new Promise((resolve) => setTimeout(resolve, 300))
        expect(glides).toEqual([])
      } finally {
        // Back to what every browser test runs with.
        await motion('reduce')
      }
    },
  )
})

describe.runIf(server.browser === 'chromium')('a mark the pointer chose', () => {
  it('draws no box around a clicked point', async () => {
    const element = await mount()
    await userEvent.click(mark(element, 'utr'))
    expect(mark(element, 'utr').matches(':focus')).toBe(true)
    expect(getComputedStyle(mark(element, 'utr')).outlineStyle).toBe('none')
    expect(copy(element)).toBeNull()
  })

  it('draws no box around a clicked area of the geometry, and its ring when the keyboard reaches it', async () => {
    const element = await mount({
      variant: 'choropleth',
      values: [{ id: 'NL', label: 'Nederland', value: 5 }],
    })
    const area = mark(element, 'NL') as SVGElement
    await userEvent.click(area)
    expect(area.matches(':focus')).toBe(true)
    expect(getComputedStyle(area).outlineStyle).toBe('none')
    const ring = area.querySelector('.lintje-map-chart__polygon-ring')!
    expect(getComputedStyle(ring).stroke).toBe('none')
    area.blur()
    await keyboardFocus(area)
    await expect.poll(() => getComputedStyle(area).outlineStyle).toBe('none')
    expect(getComputedStyle(ring).stroke).not.toBe('none')
  })
})

describe('a stacked map', () => {
  // A small area in the north-east corner, under the zoom buttons, with the points over it.
  const CORNER_ZONE = {
    id: 'zone',
    label: 'Zone noordoost',
    value: 6,
    polygon: [
      [6.9, 53.3],
      [7.2, 53.3],
      [7.2, 53.5],
      [6.9, 53.5],
    ] as [number, number][],
  }
  const stacked = (): Promise<MapElement> =>
    mount({
      variant: 'plots',
      values: [],
      plots: [
        { variant: 'polygons', unit: 'meldingen', values: [CORNER_ZONE] },
        { variant: 'points', values: [MIDDLE, SOUTH] },
      ],
    })

  it('moves an area the keyboard reaches out from under the zoom buttons', async () => {
    const element = await stacked()
    expect(overlaps(mark(element, 'zone').getBoundingClientRect(), zoomButtons(element))).toBe(true)
    await keyboardFocus(mark(element, 'zone'))
    await expect
      .poll(() => overlaps(mark(element, 'zone').getBoundingClientRect(), zoomButtons(element)))
      .toBe(false)
  })

  it('rings a focused area around its shape, in the focus colour', async () => {
    const element = await stacked()
    await keyboardFocus(mark(element, 'zone'))
    const ring = mark(element, 'zone').querySelector('.lintje-map-chart__polygon-ring')!
    // 3 px outside the 1 px gap the shape's edge leaves in the surface: 2 × 3 + 2.
    await expect.poll(() => getComputedStyle(ring).strokeWidth).toBe('8px')
    expect(getComputedStyle(ring).stroke).not.toBe('none')
    expect(getComputedStyle(mark(element, 'zone')).outlineStyle).toBe('none')
  })

  it('lays the ring of a focused area over the area that shares its edge', async () => {
    const WEST = {
      id: 'west',
      label: 'Zone west',
      value: 3,
      polygon: [
        [5.0, 52.0],
        [5.6, 52.0],
        [5.6, 52.5],
        [5.0, 52.5],
      ] as [number, number][],
    }
    const EAST = {
      ...WEST,
      id: 'east',
      label: 'Zone oost',
      value: 9,
      polygon: [
        [5.6, 52.0],
        [6.2, 52.0],
        [6.2, 52.5],
        [5.6, 52.5],
      ] as [number, number][],
    }
    const element = await mount({ variant: 'polygons', values: [WEST, EAST] })
    const west = mark(element, 'west')
    await keyboardFocus(west)
    await expect.poll(() => copy(element)).not.toBeNull()
    const ring = copy(element)!.querySelector('.lintje-map-chart__polygon-ring')!
    expect(ring.getAttribute('d')).toBe(
      west.querySelector('.lintje-map-chart__polygon-ring')!.getAttribute('d'),
    )
    // Nothing drawn after the copy: the east zone and every other mark lie under it.
    expect(paintsOver(ring, mark(element, 'east'))).toBe(true)
    expect(getComputedStyle(ring).stroke).toBe(resolved(element, '--color-focus'))
    expect(getComputedStyle(ring).strokeWidth).toBe('8px')
    expect(root(element).activeElement).toBe(west)
  })

  it('takes Tab through the layers in the order they are stacked', async () => {
    const element = await stacked()
    const ids = [...root(element).querySelectorAll('[tabindex="0"][data-mark-id]')].map((node) =>
      node.getAttribute('data-mark-id'),
    )
    expect(ids).toEqual(['zone', 'utr', 'maa'])
  })
})

describe('the map on a basemap', () => {
  const ready = async (element: MapElement): Promise<void> => {
    await expect.poll(() => root(element).querySelectorAll('[data-mark-id]').length).toBe(3)
  }

  it.each([
    ['the classic style', null],
    ['the new style', 'new'],
  ])('lifts the scale bar, hint and selection over a two-line credit, in %s', async (_, style) => {
    await page.viewport(390, 844)
    await expect.poll(() => window.innerWidth).toBe(390)
    if (style) document.documentElement.dataset.styleVersion = style
    try {
      const element = await mount(
        {
          basemap: {
            ...BASEMAP,
            attribution: '© OpenStreetMap contributors, via terrestris, met de luchtfoto van PDOK',
          },
          selectedId: 'utr',
          controls: { rect: true },
        },
        390,
      )
      await ready(element)
      const scale = root(element).querySelector('.lintje-map-chart__scale-bar')!
      const credit = root(element).querySelector('.leaflet-control-attribution')!
      const selection = root(element).querySelector('.lintje-map-chart__selection')!
      await expect.poll(() => credit.getBoundingClientRect().height).toBeGreaterThan(24)
      expect(overlaps(scale.getBoundingClientRect(), credit.getBoundingClientRect())).toBe(false)
      expect(overlaps(scale.getBoundingClientRect(), zoomButtons(element))).toBe(false)
      expect(overlaps(selection.getBoundingClientRect(), credit.getBoundingClientRect())).toBe(
        false,
      )
      // A tool in hand shows its hint, the short one for a finger, along the bottom.
      root(element).querySelector<HTMLButtonElement>('.lintje-map-chart__tool')!.click()
      const hint = (): Element | null => root(element).querySelector('.lintje-map-chart__hint')
      await expect.poll(hint).not.toBeNull()
      const box = hint()!.getBoundingClientRect()
      expect(overlaps(box, credit.getBoundingClientRect())).toBe(false)
      expect(overlaps(box, scale.getBoundingClientRect())).toBe(false)
      expect(overlaps(box, zoomButtons(element))).toBe(false)
      // The keyboard's hint is longer and wraps; it stays clear of the zoom buttons too.
      await keyboardFocus(root(element).querySelector<HTMLElement>('.leaflet-container')!)
      await expect.poll(() => hint()?.textContent?.trim()).toBe(TOOL_HINTS.rect.keys)
      const keys = hint()!.getBoundingClientRect()
      expect(overlaps(keys, credit.getBoundingClientRect())).toBe(false)
      expect(overlaps(keys, scale.getBoundingClientRect())).toBe(false)
      expect(overlaps(keys, zoomButtons(element))).toBe(false)
      const layers = root(element).querySelector('.lintje-map-chart__layers')
      if (layers) expect(overlaps(keys, layers.getBoundingClientRect())).toBe(false)
    } finally {
      delete document.documentElement.dataset.styleVersion
      await page.viewport(1440, 900)
    }
  })

  it('draws the ring of the focused map inside it', async () => {
    const element = await mount({ basemap: BASEMAP })
    await ready(element)
    const container = root(element).querySelector<HTMLElement>('.leaflet-container')!
    await keyboardFocus(container)
    // A layer over the panes, inside the map: an outline would lie under them.
    await expect.poll(() => getComputedStyle(container, '::after').outlineStyle).toBe('solid')
    expect(getComputedStyle(container, '::after').outlineWidth).toBe('3px')
    expect(getComputedStyle(container, '::after').outlineOffset).toBe('-3px')
    expect(getComputedStyle(container, '::after').zIndex).toBe('1000')
  })

  it('draws a focused flow at full strength, also beside the chosen one', async () => {
    const element = await mount({
      basemap: BASEMAP,
      variant: 'flows',
      destination: { lon: 4.9, lat: 52.37, label: 'Amsterdam' },
      selectedId: 'utr',
    })
    await ready(element)
    const flow = mark(element, 'maa')
    await expect.poll(() => getComputedStyle(flow).opacity).toBe('0.22')
    await keyboardFocus(flow)
    await expect.poll(() => getComputedStyle(flow).opacity).toBe('1')
  })

  it('rings a focused flow of the smallest width 3 px outside a 1 px gap, in its own colour', async () => {
    const element = await mount({
      basemap: BASEMAP,
      variant: 'flows',
      destination: { lon: 4.9, lat: 52.37, label: 'Amsterdam' },
      values: [MIDDLE, CORNER, { ...SOUTH, value: 0 }],
    })
    await ready(element)
    const flow = mark(element, 'maa')
    await keyboardFocus(flow)
    const line = flow.querySelector('.lintje-map-chart__flow-line')!
    const ring = flow.querySelector('.lintje-map-chart__flow-ring')!
    const gap = flow.querySelector('.lintje-map-chart__flow-gap')!
    await expect.poll(() => getComputedStyle(ring).strokeWidth).toBe('9px')
    // A line of 1 px, a gap of 1 px either side, and 3 px of ring outside that.
    expect(getComputedStyle(line).strokeWidth).toBe('1px')
    expect(getComputedStyle(gap).strokeWidth).toBe('3px')
    expect(getComputedStyle(ring).stroke).toBe(resolved(element, '--color-focus'))
    expect(getComputedStyle(gap).stroke).toBe(resolved(element, '--color-bg-surface'))
    expect(getComputedStyle(line).stroke).toBe(resolved(element, '--color-chart-default'))
    // Its opacity fades in over the hover duration, also under reduced motion.
    await expect.poll(() => getComputedStyle(flow).opacity).toBe('1')
    // Its copy lies over every other flow.
    await expect.poll(() => copy(element)).not.toBeNull()
    expect(paintsOver(copy(element)!, mark(element, 'gro'))).toBe(true)
    expect(getComputedStyle(copy(element)!).opacity).toBe('1')
  })

  it('keeps the focused mark across a render: the map is built once', async () => {
    const element = await mount({ basemap: BASEMAP })
    await ready(element)
    const before = mark(element, 'gro')
    await keyboardFocus(before)
    ;(element as unknown as { requestUpdate(): void }).requestUpdate()
    await element.updateComplete
    await frames()
    expect(mark(element, 'gro')).toBe(before)
    expect(root(element).activeElement).toBe(before)
  })

  it('pans a mark the keyboard reaches out from under the zoom buttons', async () => {
    const element = await mount({ basemap: BASEMAP })
    await ready(element)
    await expect
      .poll(() => overlaps(mark(element, 'gro').getBoundingClientRect(), zoomButtons(element)))
      .toBe(true)
    await keyboardFocus(mark(element, 'gro'))
    await expect
      .poll(() => overlaps(mark(element, 'gro').getBoundingClientRect(), zoomButtons(element)))
      .toBe(false)
  })

  it('pans a mark the zoomed view has clipped off into the view', async () => {
    const element = await mount({ basemap: BASEMAP })
    await ready(element)
    const zoomIn = root(element).querySelector<HTMLButtonElement>('.lintje-map-chart__zoom-button')!
    zoomIn.click()
    zoomIn.click()
    zoomIn.click()
    const container = root(element).querySelector('.leaflet-container')!
    const maastricht = mark(element, 'maa')
    await expect
      .poll(() => inside(maastricht.getBoundingClientRect(), container.getBoundingClientRect()))
      .toBe(false)
    await keyboardFocus(maastricht)
    await expect
      .poll(() => inside(maastricht.getBoundingClientRect(), container.getBoundingClientRect()))
      .toBe(true)
  })
})

describe('the map and the keyboard', () => {
  const tooltip = (element: MapElement): HTMLElement | null =>
    root(element).querySelector<HTMLElement>('.lintje-chart-tooltip')
  const tool = (element: MapElement): HTMLButtonElement =>
    root(element).querySelector<HTMLButtonElement>('.lintje-map-chart__tool')!
  const surface = (element: MapElement): HTMLElement =>
    root(element).querySelector<HTMLElement>('.leaflet-container')!

  it('shows the tooltip of the mark the keyboard reaches, at the mark, and hides it after', async () => {
    const element = await mount()
    const utrecht = mark(element, 'utr') as SVGElement
    await keyboardFocus(utrecht)
    await expect.poll(() => tooltip(element)?.textContent).toContain('Utrecht')
    expect(tooltip(element)!.textContent).toContain('12')
    const at = utrecht.getBoundingClientRect()
    const box = tooltip(element)!.getBoundingClientRect()
    expect(Math.abs(box.top - (at.top + at.height / 2))).toBeLessThan(24)
    utrecht.blur()
    await expect.poll(() => tooltip(element)).toBeNull()
  })

  it('sets the two corners of a rectangle with Enter at the middle of the view', async () => {
    // An area stands already: it goes at the first Enter, and the host hears once, at the end.
    const element = await mount({
      controls: { rect: true },
      selectedArea: {
        kind: 'lasso',
        ring: [
          [5.0, 52.0],
          [5.4, 52.0],
          [5.4, 52.3],
          [5.0, 52.3],
        ],
      },
    })
    const panel = (): Element | null => root(element).querySelector('.lintje-map-chart__selection')
    expect(panel()).not.toBeNull()
    const areas: { area: { kind: string; ring: unknown[] } }[] = []
    element.addEventListener('lintje-area-select', (event) =>
      areas.push((event as CustomEvent).detail),
    )
    tool(element).click()
    await element.updateComplete
    await keyboardFocus(surface(element))
    const cross = root(element).querySelector('.lintje-map-chart__crosshair')!
    await expect.poll(() => getComputedStyle(cross).display).toBe('block')
    await userEvent.keyboard('{Enter}')
    await expect.poll(panel).toBeNull()
    // The arrows move the map 80 px under the cross; the rectangle runs on to it. Leaflet takes
    // no arrow while it still pans from the last one.
    const draft = (): DOMRect | undefined =>
      root(element).querySelector('.lintje-map-chart__region--draft')?.getBoundingClientRect()
    /** The size of the draft, once it has stood still for two polls: the pan has ended. */
    const still = (side: 'width' | 'height') => {
      const seen: number[] = []
      return () => {
        seen.push(Math.round(draft()?.[side] ?? 0))
        const [a, b, c] = seen.slice(-3)
        return a === b && b === c ? (c ?? 0) : 0
      }
    }
    await userEvent.keyboard('{ArrowRight}')
    await expect.poll(still('width')).toBeGreaterThan(40)
    await userEvent.keyboard('{ArrowDown}')
    await expect.poll(still('height')).toBeGreaterThan(40)
    await userEvent.keyboard('{Enter}')
    await expect.poll(() => areas.length).toBe(1)
    expect(areas[0]!.area.kind).toBe('lasso')
    expect(areas[0]!.area.ring).toHaveLength(4)
    await expect.poll(panel).not.toBeNull()
  })

  it('takes Escape smallest first, with the pointer and the keys, and gives the tool button the focus', async () => {
    const element = await mount({ controls: { circle: true, rect: true } })
    const on = (): boolean => tool(element).classList.contains('is-pressed')
    const hint = (): string | undefined =>
      root(element).querySelector('.lintje-map-chart__hint')?.textContent?.trim()
    const draft = (): Element | null => root(element).querySelector('.lintje-map-chart__draft > *')
    const pick = async (name: string): Promise<void> => {
      await userEvent.click(tool(element))
      const row = await expect
        .poll(() =>
          [...root(element).querySelectorAll<HTMLElement>('.lintje-menu__row')].find((each) =>
            each.textContent?.includes(name),
          ),
        )
        .toBeTruthy()
      void row
      await userEvent.click(
        [...root(element).querySelectorAll<HTMLElement>('.lintje-menu__row')].find((each) =>
          each.textContent?.includes(name),
        )!,
      )
      await expect.poll(on).toBe(true)
    }

    // The pointer: the circle's middle with a click, then Escape twice.
    await pick('Cirkel')
    expect(hint()).toBe(TOOL_HINTS.circle.pointer)
    const box = surface(element).getBoundingClientRect()
    await userEvent.click(surface(element), {
      position: { x: box.width / 2, y: box.height / 2 },
    })
    await expect.poll(draft).not.toBeNull()
    // The focus is still on the tool button: its name tip costs no Escape of its own.
    await userEvent.keyboard('{Escape}')
    await expect.poll(draft).toBeNull()
    expect(on()).toBe(true)
    await userEvent.keyboard('{Escape}')
    await expect.poll(on).toBe(false)
    expect(root(element).activeElement).toBe(tool(element))

    // The keys: the map's keyboard focus says how, Enter sets the middle, Escape twice.
    await pick('Cirkel')
    // On from the tool button to the map with the keyboard, as a reader does: the buttons stand
    // before the map. A pointer's last click would keep a scripted focus from its ring in WebKit.
    for (let i = 0; i < 40 && root(element).activeElement !== surface(element); i++)
      await userEvent.keyboard(TAB)
    expect(root(element).activeElement).toBe(surface(element))
    await expect.poll(hint).toBe(TOOL_HINTS.circle.keys)
    await userEvent.keyboard('{Enter}')
    await expect.poll(draft).not.toBeNull()
    await userEvent.keyboard('{Escape}')
    await expect.poll(draft).toBeNull()
    expect(on()).toBe(true)
    await userEvent.keyboard('{Escape}')
    await expect.poll(on).toBe(false)
    expect(root(element).activeElement).toBe(tool(element))
  })

  it('leaves an Escape in a dialog over it to the dialog, with a tool in hand', async () => {
    const element = await mount({ controls: { rect: true } })
    tool(element).click()
    await element.updateComplete
    const modal = document.createElement('lintje-modal') as HTMLElement & {
      open: boolean
      heading: string
      updateComplete: Promise<unknown>
    }
    modal.heading = 'Venster'
    modal.innerHTML = '<button type="button">Verder</button>'
    let closed = 0
    modal.addEventListener('lintje-close', () => closed++)
    document.body.append(modal)
    modal.open = true
    await modal.updateComplete
    modal.querySelector('button')!.focus()
    await userEvent.keyboard('{Escape}')
    expect(closed).toBe(1)
    expect(tool(element).classList).toContain('is-pressed')
  })

  it('takes a click 10 px beside a flow of 1 px', async () => {
    const element = await mount({
      basemap: BASEMAP,
      variant: 'flows',
      destination: { lon: 4.9, lat: 52.37, label: 'Amsterdam' },
      values: [MIDDLE, CORNER, { ...SOUTH, value: 0 }],
    })
    await expect.poll(() => root(element).querySelectorAll('[data-mark-id]').length).toBe(3)
    const flow = mark(element, 'maa')
    const line = flow.querySelector<SVGPathElement>('.lintje-map-chart__flow-line')!
    expect(getComputedStyle(line).strokeWidth).toBe('1px')
    // The middle of the line on screen, and the direction across it there.
    const length = line.getTotalLength()
    const matrix = line.getScreenCTM()!
    const onScreen = (at: number): DOMPoint => line.getPointAtLength(at).matrixTransform(matrix)
    const middle = onScreen(length / 2)
    const ahead = onScreen(length / 2 + 1)
    const along = Math.hypot(ahead.x - middle.x, ahead.y - middle.y)
    const [nx, ny] = [-(ahead.y - middle.y) / along, (ahead.x - middle.x) / along]
    const beside = root(element).elementFromPoint(middle.x + nx * 10, middle.y + ny * 10)
    expect(beside?.closest('[data-mark-id]')).toBe(flow)
    const chosen: unknown[] = []
    element.addEventListener('lintje-mark-select', (event) => chosen.push(event))
    beside!.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))
    expect(chosen).toHaveLength(1)
  })
})

describe('an emphasised area of the geometry', () => {
  // Gelderland and Utrecht first: their neighbours are drawn after them, over their edge.
  const PROVINCES: MapData['values'] = [
    { id: 'NL-GE', label: 'Gelderland', value: 9 },
    { id: 'NL-UT', label: 'Utrecht', value: 4 },
    { id: 'NL-NB', label: 'Noord-Brabant', value: 6 },
    { id: 'NL-ZH', label: 'Zuid-Holland', value: 7 },
    { id: 'NL-NH', label: 'Noord-Holland', value: 8 },
    { id: 'NL-FL', label: 'Flevoland', value: 2 },
    { id: 'NL-OV', label: 'Overijssel', value: 5 },
    { id: 'NL-LI', label: 'Limburg', value: 3 },
  ]
  const provinces = (extra: Partial<MapData> = {}): Promise<MapElement> =>
    mount({ variant: 'choropleth', geo: 'provinces', values: PROVINCES, ...extra }, 640)
  const shape = (element: MapElement, id: string): SVGPathElement =>
    mark(element, id).querySelector('.lintje-map-chart__polygon-shape')!

  /** The lifted outline of an area: a copy of its shape over every mark of the drawing. */
  function outlineOver(element: MapElement, id: string, state: string): SVGPathElement {
    const lifted = focusLayer(element).querySelector(`.lintje-map-chart__polygon.${state}`)!
    const outline = lifted.querySelector<SVGPathElement>('.lintje-map-chart__polygon-shape')!
    expect(outline.getAttribute('d')).toBe(shape(element, id).getAttribute('d'))
    for (const other of root(element).querySelectorAll('.lintje-map-chart__data [data-mark-id]'))
      expect(paintsOver(outline, other), other.getAttribute('data-mark-id')!).toBe(true)
    // The outline alone: the fill stays the drawing's, and no ring or hatch is drawn again.
    expect(getComputedStyle(outline).fill).toBe('none')
    expect(getComputedStyle(lifted.querySelector('.lintje-map-chart__polygon-ring')!).display).toBe(
      'none',
    )
    expect(lifted.hasAttribute('data-mark-id')).toBe(false)
    return outline
  }

  /** A point inside an area where the pointer reaches it, not a neighbour or a gap. */
  function pointIn(element: MapElement, id: string): { x: number; y: number } {
    const target = shape(element, id)
    const box = target.getBoundingClientRect()
    for (let step = 0; step < 400; step++) {
      // Out from the middle of the box, in a widening square.
      const ring = Math.floor(Math.sqrt(step))
      const x = box.left + box.width / 2 + ((step % 7) - 3) * ring * 3
      const y = box.top + box.height / 2 + ((Math.floor(step / 7) % 7) - 3) * ring * 3
      if (root(element).elementFromPoint(x, y) === target)
        return { x: x - box.left, y: y - box.top }
    }
    throw new Error(`no point inside ${id}`)
  }

  afterEach(async () => {
    delete document.documentElement.dataset.mode
    await userEvent.unhover(document.body)
  })

  it.each(['light', 'dark'])(
    'lays the outline of the area under the pointer over its neighbours, in %s',
    async (mode) => {
      document.documentElement.dataset.mode = mode
      const element = await provinces()
      // Without the lift, Utrecht and Brabant would cover half of Gelderland's edge.
      expect(paintsOver(mark(element, 'NL-UT'), mark(element, 'NL-GE'))).toBe(true)
      expect(paintsOver(mark(element, 'NL-NB'), mark(element, 'NL-GE'))).toBe(true)
      await userEvent.hover(shape(element, 'NL-GE'), { position: pointIn(element, 'NL-GE') })
      await expect
        .poll(() => focusLayer(element).querySelector('.lintje-map-chart__polygon.is-hovered'))
        .not.toBeNull()
      const outline = outlineOver(element, 'NL-GE', 'is-hovered')
      expect(getComputedStyle(outline).stroke).toBe(resolved(element, '--color-text-primary'))
      expect(getComputedStyle(outline).strokeWidth).toBe('1.5px')
      // The pointer moves on: the outline goes with it.
      await userEvent.hover(shape(element, 'NL-OV'), { position: pointIn(element, 'NL-OV') })
      await expect
        .poll(() =>
          focusLayer(element)
            .querySelector('.is-hovered .lintje-map-chart__polygon-shape')
            ?.getAttribute('d'),
        )
        .toBe(shape(element, 'NL-OV').getAttribute('d'))
      expect(focusLayer(element).querySelectorAll('.is-hovered')).toHaveLength(1)
    },
  )

  it.each(['light', 'dark'])(
    'lays the outline of a chosen area over its neighbours, in %s',
    async (mode) => {
      document.documentElement.dataset.mode = mode
      const element = await provinces({ selectedId: 'NL-UT' })
      await expect.poll(() => mark(element, 'NL-UT').classList.contains('is-selected')).toBe(true)
      const outline = outlineOver(element, 'NL-UT', 'is-selected')
      expect(getComputedStyle(outline).stroke).toBe(resolved(element, '--color-text-primary'))
      expect(getComputedStyle(outline).strokeWidth).toBe('2px')
      // Only what stands out is lifted: the neighbours stay in the drawing alone.
      expect(focusLayer(element).children).toHaveLength(1)
    },
  )

  it('lays the ring of a focused chosen area on top, once', async () => {
    const element = await provinces({ selectedId: 'NL-UT' })
    await keyboardFocus(mark(element, 'NL-UT'))
    await expect.poll(() => copy(element)).not.toBeNull()
    // Its focus copy is the whole mark and stands in for the chosen one.
    expect(focusLayer(element).children).toHaveLength(1)
    const ring = copy(element)!.querySelector('.lintje-map-chart__polygon-ring')!
    expect(getComputedStyle(ring).stroke).toBe(resolved(element, '--color-focus'))
    ;(mark(element, 'NL-UT') as SVGElement).blur()
    await expect.poll(() => copy(element)).toBeNull()
    outlineOver(element, 'NL-UT', 'is-selected')
  })

  // Playwright emulates forced colours in Chromium.
  it.runIf(server.browser === 'chromium')(
    'outlines a chosen area in CanvasText over its neighbours with forced colours',
    async () => {
      await commands.emulateForcedColors(true)
      try {
        const element = await provinces({ selectedId: 'NL-UT' })
        await expect.poll(() => focusLayer(element).children.length).toBe(1)
        const outline = outlineOver(element, 'NL-UT', 'is-selected')
        const probe = document.createElement('i')
        probe.style.color = 'CanvasText'
        document.body.append(probe)
        expect(getComputedStyle(outline).stroke).toBe(getComputedStyle(probe).color)
      } finally {
        await commands.emulateForcedColors(false)
      }
    },
  )
})

describe('the legend above the map', () => {
  afterEach(async () => {
    delete document.documentElement.dataset.styleVersion
    await page.viewport(1440, 900)
    await expect.poll(() => window.innerWidth).toBe(1440)
  })

  /** Four layers, so the fourth folds away; the third has series beside its key. */
  const layered = (width: number): Promise<MapElement> => {
    const layer = (label: string) => ({
      variant: 'points' as const,
      label,
      values: [MIDDLE, SOUTH],
    })
    return mount(
      {
        variant: 'plots',
        values: [],
        plots: [
          layer('Loketten'),
          layer('Balies'),
          {
            ...layer('Posten'),
            seriesLabels: { 'sky-blue': 'Op norm', 'dark-yellow': 'Boven norm' },
            values: [
              { ...MIDDLE, series: 'sky-blue' },
              { ...SOUTH, series: 'dark-yellow' },
            ],
          },
          layer('Filialen'),
        ],
      } as Partial<MapData>,
      width,
    )
  }
  const of = (element: MapElement, selector: string) =>
    element.shadowRoot!.querySelector<HTMLElement>(selector)!

  for (const style of ['classic', 'new']) {
    for (const viewport of [390, 1280]) {
      it(`unfolds from a target as high as a layer's switch, ${style} at ${viewport} px`, async () => {
        if (style === 'new') document.documentElement.dataset.styleVersion = 'new'
        const element = await layered(340)
        await page.viewport(viewport, 900)
        await expect.poll(() => window.innerWidth).toBe(viewport)
        await frames()
        const more = of(element, '.lintje-map-legend__more')
        const layer = of(element, '.lintje-map-legend__layer')
        const target = (button: Element) => getComputedStyle(button, '::after').height
        expect(target(more)).toBe(target(layer))
        expect(Number.parseFloat(target(more))).toBe(48)
        // Only the target grows; the line itself stays as high as a line of text.
        expect(more.getBoundingClientRect().height).toBe(24)
      })

      it(`leaves no divider where the series wrap, ${style} at ${viewport} px`, async () => {
        if (style === 'new') document.documentElement.dataset.styleVersion = 'new'
        const element = await layered(340)
        await page.viewport(viewport, 900)
        await expect.poll(() => window.innerWidth).toBe(viewport)
        const key = of(element, '.lintje-map-legend__keys:has(> .lintje-legend) > *')
        const series = of(element, '.lintje-map-legend__keys > .lintje-legend')
        const seen: Record<string, number> = { beside: 0, under: 0 }
        for (let width = 280; width <= (viewport === 390 ? 370 : 700); width += 7.5) {
          element.parentElement!.style.width = `${width}px`
          await frames()
          const a = key.getBoundingClientRect()
          const b = series.getBoundingClientRect()
          const first = series.querySelector('.lintje-legend__item')!.getBoundingClientRect()
          const under = b.top >= a.bottom
          seen[under ? 'under' : 'beside']++
          expect(getComputedStyle(series).borderLeftWidth).toBe('1px')
          // What is clipped away is not hit either.
          const hit = element.shadowRoot!.elementFromPoint(b.left + 0.5, b.top + b.height / 2)
          expect(hit === series, `${width} px`).toBe(!under)
          if (under) expect(first.left).toBeCloseTo(a.left, 1)
          else {
            expect(b.left - a.right).toBeCloseTo(16, 1)
            expect(first.left - b.left).toBeCloseTo(17, 1)
          }
        }
        expect(seen.under).toBeGreaterThan(0)
        if (viewport === 1280) expect(seen.beside).toBeGreaterThan(0)
      })
    }
  }
})
