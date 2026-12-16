/**
 * Forced colours, as a contrast theme of Windows draws them: the reader's palette replaces every
 * colour and drops fills. What a fill said is drawn again in system colours: an edge in Highlight
 * for a button that is on, a fill in Highlight where every option is bold, a left edge in Highlight
 * for a chosen log line, the forced text colour for an icon from a file, and an edge in the text
 * colour around an icon whose surface lost its fill.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { commands } from 'vitest/browser'
import '../../components/actions/icon/icon'
import '../../components/actions/icon-button/icon-button'
import '../../components/content/log-viewer/log-viewer'
import '../../components/frame/shell/shell'
import '../../components/map/map/map'
import '../../components/inputs/checkbox-group/checkbox-group'
import '../../components/inputs/range/range'
import '../../components/filters/filter-column/filter-column'
import '../../components/filters/filter-zone/filter-zone'
import '../../components/graph/graph/graph'
import type { FilterColumnData, GraphData, LogViewerData, MapData, ShellData } from '../../types'
import { frames } from '../../core/test-frames'

declare module 'vitest/browser' {
  interface BrowserCommands {
    emulateForcedColors: (on: boolean) => Promise<void>
  }
}

type Lit = HTMLElement & { updateComplete: Promise<unknown> }

async function mount<T extends Lit>(tag: string, setup: (element: T) => void): Promise<T> {
  const element = document.createElement(tag) as T
  setup(element)
  document.body.append(element)
  await element.updateComplete
  await frames()
  return element
}

/** A system colour as the browser resolves it while forced colours are on. */
function system(name: string): string {
  const probe = document.createElement('i')
  probe.style.cssText = `forced-color-adjust: none; color: ${name}`
  document.body.append(probe)
  const colour = getComputedStyle(probe).color
  probe.remove()
  return colour
}

/** Reads `read` with forced colours on; false when the engine does not draw them (WebKit). */
async function forced<R>(read: () => R): Promise<R | false> {
  if (!CSS.supports('forced-color-adjust', 'none')) return false
  await commands.emulateForcedColors(true)
  await frames()
  try {
    return matchMedia('(forced-colors: active)').matches ? read() : false
  } finally {
    await commands.emulateForcedColors(false)
    await frames()
  }
}

/** The part of an element that draws the state, and what it should read in forced colours. */
interface Row {
  name: string
  part: () => Promise<Element>
  check: (part: Element) => void
}

const shadow = (element: Element, selector: string): Element =>
  element.shadowRoot!.querySelector(selector)!

/** An edge on every side in Highlight: what a dropped primary fill said, drawn again. */
const highlightEdge = (part: Element): void => {
  const style = getComputedStyle(part)
  expect(style.borderTopStyle).toBe('solid')
  expect(Number.parseFloat(style.borderTopWidth)).toBeGreaterThanOrEqual(1)
  expect(style.borderTopColor).toBe(system('Highlight'))
}

const MAP: MapData = {
  variant: 'points',
  geo: 'netherlands',
  values: [{ id: 'utr', label: 'Utrecht', value: 12, lon: 5.12, lat: 52.09 }],
  unit: 'aantal',
  description: 'Loketten in Nederland.',
  controls: { circle: true },
}

const SVG =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M2 2h20v20H2z"/></svg>',
  )

const ROWS: Row[] = [
  ...(['flat', 'tile'] as const).map((variant): Row => ({
    name: `lintje-icon-button ${variant}, aan`,
    part: async () => {
      const element = await mount<Lit & { active: boolean }>('lintje-icon-button', (button) => {
        button.setAttribute('variant', variant)
        button.setAttribute('icon', 'lichaam-duim-omhoog')
        button.setAttribute('label', 'Goed antwoord')
        button.active = true
      })
      return shadow(element, '.lintje-icon-button')
    },
    check: highlightEdge,
  })),
  {
    name: 'lintje-map, tekenknop aan',
    part: async () => {
      const element = await mount<Lit & { data: MapData }>('lintje-map', (map) => {
        map.style.cssText = 'display: block; width: 640px'
        map.data = MAP
      })
      await expect
        .poll(() => element.shadowRoot!.querySelector('.lintje-map-chart__tool'))
        .not.toBeNull()
      const tool = shadow(element, '.lintje-map-chart__tool') as HTMLButtonElement
      tool.click()
      await element.updateComplete
      await expect.poll(() => tool.classList.contains('is-pressed')).toBe(true)
      return tool
    },
    check: (part) => expect(getComputedStyle(part).borderTopColor).toBe(system('Highlight')),
  },
  {
    name: 'lintje-shell, gekozen weergave',
    part: async () => {
      const element = await mount<Lit & { data: ShellData; viewOpen: boolean }>(
        'lintje-shell',
        (shell) => {
          shell.data = { name: 'Dashboard', navigation: [], view: { mode: 'light' } }
        },
      )
      element.viewOpen = true
      await element.updateComplete
      return shadow(element, '.lintje-toggle-group__option.is-pressed')
    },
    // Every option is bold, so an edge alone does not single out the chosen one: it is filled.
    check: (part) => {
      const style = getComputedStyle(part)
      expect(style.backgroundColor).toBe(system('Highlight'))
      expect(style.color).toBe(system('HighlightText'))
    },
  },
  {
    name: 'lintje-log-viewer, gekozen foutregel',
    part: async () => {
      const element = await mount<Lit & { data: LogViewerData }>('lintje-log-viewer', (log) => {
        log.data = {
          title: 'Importlog',
          entries: [
            { id: 'a', time: '14:03:21', level: 'info', message: 'Batch 1 gelezen' },
            { id: 'b', time: '14:03:24', level: 'error', message: 'Timeout bij dossier D-55120' },
          ],
          selected: 'b',
        }
      })
      await expect
        .poll(() => element.shadowRoot!.querySelector('.lintje-log-viewer__row.is-selected'))
        .not.toBeNull()
      return shadow(element, '.lintje-log-viewer__row.is-selected')
    },
    // The chosen edge is a real border on the left, as in the list and the table.
    check: (part) => {
      const style = getComputedStyle(part)
      expect(style.borderLeftColor).toBe(system('Highlight'))
      expect(style.borderLeftWidth).toBe('4px')
    },
  },
  {
    name: 'lintje-icon met src',
    part: async () => {
      const element = await mount<Lit & { src: string }>('lintje-icon', (icon) => {
        icon.src = SVG
        icon.setAttribute('label', 'Eigen icoon')
      })
      return shadow(element, '.lintje-icon--file')
    },
    // The mask paints its fill; kept from the palette, that fill is the forced text colour.
    check: (part) => {
      const style = getComputedStyle(part)
      expect(style.forcedColorAdjust).toBe('none')
      expect(style.backgroundColor).toBe(getComputedStyle(part.parentElement ?? part).color)
      expect(style.backgroundColor).not.toBe(system('Canvas'))
    },
  },
  {
    name: 'lintje-checkbox-group variant="tags", gekozen tag',
    part: async () => {
      const element = await mount<Lit & { options: unknown; selected: string[] }>(
        'lintje-checkbox-group',
        (group) => {
          group.setAttribute('label', 'Thema')
          group.setAttribute('variant', 'tags')
          group.options = [
            { value: 'doc', label: 'Documenten' },
            { value: 'taal', label: 'Taal' },
          ]
          group.selected = ['doc']
        },
      )
      return shadow(element, '.lintje-checkbox-group__tag.is-selected')
    },
    // The fill is gone: the chosen tag keeps a Highlight edge and a line just inside it, where an
    // unchosen one has a CanvasText edge and no line.
    check: (part) => {
      const style = getComputedStyle(part)
      expect(style.borderTopColor).toBe(system('Highlight'))
      expect(style.outlineStyle).toBe('solid')
      expect(style.outlineColor).toBe(system('Highlight'))
      expect(Number.parseFloat(style.outlineOffset)).toBeLessThan(0)
      const other = getComputedStyle(
        part.parentElement!.querySelector('.lintje-checkbox-group__tag:not(.is-selected)')!,
      )
      expect(other.borderTopColor).toBe(system('CanvasText'))
      expect(other.outlineStyle).toBe('none')
    },
  },
  {
    name: 'lintje-range met verdeling, gekozen staven',
    part: async () => {
      const element = await mount<
        Lit & { steps: number[]; from: number; to: number; distribution: number[] }
      >('lintje-range', (range) => {
        range.setAttribute('label', 'Gebruikers')
        range.style.cssText = 'display: block; width: 400px'
        range.steps = [0, 50, 100, 250, 500, 1000]
        range.distribution = [2, 2, 3, 2, 3]
        range.from = 1
        range.to = 3
      })
      await expect
        .poll(() => element.shadowRoot!.querySelectorAll('.lintje-range__bar').length)
        .toBe(5)
      return shadow(element, '.lintje-range__distribution')
    },
    check: (part) => {
      const bars = [...part.querySelectorAll('.lintje-range__bar')]
      const fills = bars.map((bar) => getComputedStyle(bar).fill)
      expect(bars.map((bar) => bar.classList.contains('is-selected'))).toEqual([
        false,
        true,
        true,
        false,
        false,
      ])
      expect(fills).toEqual(
        bars.map((bar) =>
          system(bar.classList.contains('is-selected') ? 'Highlight' : 'CanvasText'),
        ),
      )
    },
  },
  {
    name: 'lintje-filter-column, een chip',
    part: async () => {
      const element = await mount<Lit & { data: FilterColumnData }>(
        'lintje-filter-column',
        (column) => {
          column.data = {
            filters: [
              {
                key: 'soort',
                label: 'Soort',
                kind: 'multiselect',
                value: ['data'],
                default: [],
                options: [{ value: 'data', label: 'Dataproducten' }],
              },
            ],
            count: '5 van 12 producten',
          }
        },
      )
      await expect
        .poll(() => element.shadowRoot!.querySelector('.lintje-filter-column__chip-clear svg'))
        .not.toBeNull()
      return shadow(element, '.lintje-filter-column__line > .lintje-filter-column__chip')
    },
    // Its fill is dropped; its edge carries it, and the cross keeps the text colour.
    check: (part) => {
      const style = getComputedStyle(part)
      expect(style.borderTopStyle).toBe('solid')
      expect(Number.parseFloat(style.borderTopWidth)).toBeGreaterThanOrEqual(1)
      expect(style.borderTopColor).not.toBe(system('Canvas'))
      const cross = part.querySelector('.lintje-filter-column__chip-clear svg')!
      expect(cross.getBoundingClientRect().width).toBeGreaterThan(0)
      const ink = getComputedStyle(cross).fill
      expect(ink).not.toBe('none')
      expect(ink).not.toBe(system('Canvas'))
    },
  },
  {
    name: 'lintje-graph, gekozen knoop',
    part: async () => {
      const element = await mount<Lit & { data: GraphData }>('lintje-graph', (graph) => {
        graph.style.cssText = 'display: block; width: 640px'
        graph.data = {
          title: 'Samenwerking',
          description: 'Een ministerie met twee diensten.',
          types: [{ key: 'org', label: 'Organisatie', icon: 'gebouwen-basis-kantoorgebouw' }],
          nodes: [
            { id: 'min', label: 'Ministerie van Wonen', type: 'org' },
            { id: 'a', label: 'Dienst Subsidies', type: 'org' },
            { id: 'b', label: 'Rijksdienst Gegevens', type: 'org' },
          ],
          edges: [
            { from: 'min', to: 'a' },
            { from: 'min', to: 'b' },
          ],
          selected: 'min',
        }
      })
      const node = (): Element | null =>
        element.shadowRoot!.querySelector('[data-node="min"].is-selected')
      await expect.poll(node).not.toBeNull()
      // A card carries the edge itself; a mark carries it on its glyph.
      return node()!.matches('.lintje-graph__card')
        ? node()!
        : node()!.querySelector('.lintje-graph__glyph')!
    },
    check: (part) => expect(getComputedStyle(part).borderTopColor).toBe(system('Highlight')),
  },
  {
    name: 'lintje-filter-zone, de stip',
    part: async () => {
      const element = await mount<Lit>('lintje-filter-zone', (zone) => {
        Object.assign(zone, { total: 2, modified: 1, open: false, sentence: [] })
      })
      return shadow(element, '.lintje-summary-bar__dot')
    },
    // The dot is a fill that says something changed: in the text colour, not the ground's.
    check: (part) => {
      const fill = getComputedStyle(part).backgroundColor
      expect(fill).toBe(system('CanvasText'))
      expect(fill).not.toBe(system('Canvas'))
    },
  },
  {
    name: 'lintje-icon op een kleurvlak',
    part: async () => {
      const element = await mount<Lit>('lintje-icon', (icon) => {
        icon.setAttribute('name', 'functioneel-info')
        icon.setAttribute('color', 'sky-blue')
        icon.setAttribute('label', 'Aanvraag')
      })
      await expect
        .poll(() =>
          element.shadowRoot!.querySelector('.lintje-icon-surface svg:not(.lintje-icon--pending)'),
        )
        .not.toBeNull()
      return shadow(element, '.lintje-icon-surface')
    },
    // The fill is gone: an edge in the text colour keeps the square, and the glyph is drawn in
    // that colour, not in the ground it stands on.
    check: (part) => {
      const style = getComputedStyle(part)
      expect(style.borderTopStyle).toBe('solid')
      expect(Number.parseFloat(style.borderTopWidth)).toBeGreaterThanOrEqual(1)
      expect(style.borderTopColor).toBe(system('CanvasText'))
      const glyph = getComputedStyle(part.querySelector('svg')!)
      expect(glyph.color).toBe(system('CanvasText'))
      expect(glyph.color).not.toBe(style.backgroundColor)
    },
  },
]

afterEach(async () => {
  await commands.emulateForcedColors(false)
  document.body.replaceChildren()
})

describe.each(ROWS)('$name', (row) => {
  it('draws its state again in system colours', async ({ skip }) => {
    const part = await row.part()
    const checked = await forced(() => {
      row.check(part)
      return true
    })
    if (checked === false) skip('this engine does not emulate forced colours')
  })
})
