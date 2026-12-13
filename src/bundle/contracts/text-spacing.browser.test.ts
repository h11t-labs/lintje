/**
 * The reader's own text spacing and default font (WCAG 1.4.12, 1.4.4): with line height 1.5,
 * paragraph spacing 2 em, letter spacing 0.12 em and word spacing 0.16 em, no text is cut off and
 * none lies over other text. A style sheet in the document does not reach a shadow root, so the
 * spacing is adopted in every root, as a reader's own sheet reaches every element.
 */
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { page, server } from 'vitest/browser'
import '../../components/charts/chart/chart'
import '../../components/charts/kpi/kpi'
import '../../components/charts/kpi-row/kpi-row'
import '../../components/content/code/code'
import '../../components/content/log-viewer/log-viewer'
import '../../components/filters/filter-zone/filter-zone'
import '../../components/forms/stepper/stepper'
import '../../components/frame/shell/shell'
import '../../components/inputs/time-input/time-input'
import '../../components/tables/person-group/person-group'
import '../../components/tables/sortable-list/sortable-list'
import type { ChartData, ChartSpec, KpiGauge, Person } from '../../types'
import { frames } from '../../core/test-frames'

const SPACING = new CSSStyleSheet()
SPACING.replaceSync(`
  * { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; }
  p { margin-bottom: 2em !important; }
`)

/** The spacing in `root` and in every open shadow root under it, once. */
function space(root: Document | ShadowRoot = document): void {
  if (!root.adoptedStyleSheets.includes(SPACING)) {
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, SPACING]
  }
  for (const element of root.querySelectorAll('*')) {
    if (element.shadowRoot) space(element.shadowRoot)
  }
}

interface Row {
  name: string
  /** The element with its data, not yet on the page, and the block it stands in. */
  create: () => { element: HTMLElement; room?: HTMLElement }
  /**
   * The spacing is there before the element first draws, as a reader's own style sheet is: what
   * the element measures as it draws takes it in. Otherwise it comes after, as a bookmarklet's.
   */
  early?: boolean
  /** Waits for the element's own layout before the faults are read. */
  settle?: (element: HTMLElement, room: HTMLElement) => Promise<void>
  /** What is cut off or lies over other text; empty while the text stays whole. */
  faults: (element: HTMLElement) => string[]
}

/* Helpers ----------------------------------------------------------------- */

/** A block on the page for an element to sit in. */
function room(width: number): HTMLElement {
  const block = document.createElement('div')
  block.style.width = `${width}px`
  return block
}

/** Every match under a root, through each open shadow root. */
function all(root: ParentNode, selector: string, found: Element[] = []): Element[] {
  for (const element of root.querySelectorAll('*')) {
    if (element.matches(selector)) found.push(element)
    if (element.shadowRoot) all(element.shadowRoot, selector, found)
  }
  return found
}

const box = (element: Element): DOMRect => element.getBoundingClientRect()

const cut = (text: Element): boolean => text.scrollWidth > text.clientWidth

const middle = (rect: DOMRect): number => rect.top + rect.height / 2

/** The box of the first line of a text. */
function firstLine(text: Element): DOMRect {
  const range = document.createRange()
  range.selectNodeContents(text)
  return range.getClientRects()[0]!
}

/**
 * The box of a horizontal text in a drawing at its own scale. Firefox pads the box of an SVG text
 * on every side, past its glyphs and their spacing: there its length says how wide it is.
 */
function textBox(text: SVGTextContentElement): DOMRect {
  const rect = box(text)
  if (server.browser !== 'firefox') return rect
  const width = text.getComputedTextLength()
  return new DOMRect(rect.x + (rect.width - width) / 2, rect.y, width, rect.height)
}

/** Within `outer`, to `slack` px; `sides` picks which edges count. */
function within(
  element: Element,
  outer: Element,
  sides: 'x' | 'y' | 'xy' = 'xy',
  slack = 0.5,
): boolean {
  const a = box(element)
  const b = box(outer)
  const x = a.left >= b.left - slack && a.right <= b.right + slack
  const y = a.top >= b.top - slack && a.bottom <= b.bottom + slack
  return sides === 'x' ? x : sides === 'y' ? y : x && y
}

/**
 * How far a text in a drawing sticks out of `outer`, past what engines differ in: a canvas
 * measures a pixel off what svg draws.
 */
const DRAWN = 2
function outside(text: Element, outer: Element): string {
  const a = box(text)
  const b = box(outer)
  return `${Math.round(Math.max(b.left - a.left, a.right - b.right, b.top - a.top, a.bottom - b.bottom))} px`
}

/** A row's height around a text: the text with the row's padding and border, or its least. */
function hugging(row: Element, text: Element): number {
  const style = getComputedStyle(row)
  const edges = ['paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth'] as const
  const around = edges.reduce((sum, edge) => sum + parseFloat(style[edge]), 0)
  // `auto` reads as no minimum.
  return Math.max(parseFloat(style.minHeight) || 0, box(text).height + around)
}

/** Texts side by side that touch or cross, by the text of the first. */
function overlapping(texts: Element[]): string[] {
  const sorted = [...texts].sort((a, b) => box(a).left - box(b).left)
  return sorted.flatMap((text, i) => {
    const next = sorted[i + 1]
    return next && box(text).right > box(next).left + DRAWN
      ? [`${text.textContent!.trim()} by ${Math.round(box(text).right - box(next).left)} px`]
      : []
  })
}

/**
 * The characters of a code block that its language label covers, at the start and at the end
 * of the block's sideways scroll.
 */
function underLabel(element: HTMLElement): string[] {
  const label = box(all(element.shadowRoot!, '.lintje-code__language')[0]!)
  const pre = all(element.shadowRoot!, 'pre')[0] as HTMLElement
  const covered: string[] = []
  for (const scroll of [0, pre.scrollWidth]) {
    pre.scrollLeft = scroll
    const view = box(pre)
    const walker = document.createTreeWalker(pre, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node as Text
      for (let i = 0; i < text.data.length; i++) {
        const range = document.createRange()
        range.setStart(text, i)
        range.setEnd(text, i + 1)
        for (const c of range.getClientRects()) {
          const seen = c.right > view.left && c.left < view.right
          const under =
            c.right > label.left &&
            c.left < label.right &&
            c.bottom > label.top &&
            c.top < label.bottom
          if (seen && under && text.data[i]!.trim()) covered.push(text.data[i]!)
        }
      }
    }
  }
  return covered.length ? [`${covered.length} characters: ${covered.join('')}`] : []
}

/** Waits for a chart to draw inside its room: its first drawing is at a default width. */
async function drawn(element: HTMLElement, block: HTMLElement): Promise<void> {
  await expect
    .poll(() => all(element.shadowRoot!, '.lintje-chart__svg')[0]?.getBoundingClientRect().width)
    .toBeLessThanOrEqual(block.clientWidth)
  await frames()
}

function chart(spec: ChartSpec, width: number): () => { element: HTMLElement; room: HTMLElement } {
  return () => {
    const data: ChartData = {
      title: 'Aanvragen',
      description: 'Aanvragen van een fictieve dienst.',
      state: 'ready',
      chart: spec,
    }
    return {
      element: Object.assign(document.createElement('lintje-chart'), { data }),
      room: room(width),
    }
  }
}

const MONTHS = [
  'januari',
  'februari',
  'maart',
  'april',
  'mei',
  'juni',
  'juli',
  'augustus',
  'september',
  'oktober',
  'november',
  'december',
].map((month) => `${month} 2026`)

/** Makes the room of a stepper as wide as its row needs, lines at their least. */
async function fitStepper(element: HTMLElement, block: HTMLElement): Promise<void> {
  const list = all(element.shadowRoot!, '.lintje-stepper__list')[0] as HTMLElement
  let slack = 0
  for (const line of all(list, '.lintje-stepper__line') as HTMLElement[]) {
    slack += line.offsetWidth - (parseFloat(getComputedStyle(line).minWidth) || 0)
  }
  block.style.width = `${Math.ceil(list.scrollWidth - slack) + 2}px`
  await frames(2)
  expect(list.classList.contains('lintje-stepper__list--row'), 'a row without the spacing').toBe(
    true,
  )
  expect(within(list.lastElementChild!, list, 'x'), 'whole without the spacing').toBe(true)
}

/** Rects that cross, past `slack` px. */
const crossing = (a: DOMRect, b: DOMRect, slack = 0.5): boolean =>
  a.left < b.right - slack &&
  b.left < a.right - slack &&
  a.top < b.bottom - slack &&
  b.top < a.bottom - slack

/** A KPI with its figure on a half arc, in a tile `width` px wide. */
function gauged(
  value: string,
  gauge: KpiGauge,
  width: number,
  suffix?: string,
): () => { element: HTMLElement; room: HTMLElement } {
  return () => ({
    element: Object.assign(document.createElement('lintje-kpi'), {
      label: 'Behandeld',
      value,
      suffix,
      gauge,
    }),
    room: room(width),
  })
}

/**
 * The figure of a gauge stands whole in the arc's mouth or clear of the arc, and touches neither
 * the label nor the scale's numbers.
 */
function gaugeFaults(element: HTMLElement): string[] {
  const root = element.shadowRoot!
  const value = box(all(root, '.lintje-gauge__frame > .lintje-kpi__value')[0]!)
  const svg = box(all(root, '.lintje-gauge__svg')[0]!)
  // The mouth: the band's inner edge, 52 of the drawing's 168 units, around its base line.
  const mouth = (52 / 168) * svg.width + DRAWN
  const centre = svg.left + svg.width / 2
  const inMouth =
    value.bottom <= svg.bottom + DRAWN &&
    [value.left, value.right].every((x) => Math.hypot(x - centre, value.top - svg.bottom) <= mouth)
  const clear = value.bottom <= svg.top + DRAWN || value.top >= svg.bottom - DRAWN
  return [
    ...(inMouth || clear ? [] : ['the figure crosses the arc']),
    ...(crossing(value, box(all(root, '.lintje-kpi__label')[0]!))
      ? ['the figure over the label']
      : []),
    ...all(root, '.lintje-gauge__label')
      .filter((label) => crossing(value, box(label)))
      .map((label) => `the figure over "${label.textContent!.trim()}"`),
  ]
}

/** A person group whose "+n" holds `more`, at `size`. */
function personGroup(more: number, size: 'small' | 'medium'): Row {
  return {
    name: `lintje-person-group :: "+${more}" at ${size}`,
    create: () => {
      const people: Person[] = Array.from({ length: more + 3 }, (_, i) => ({
        name: `Persoon ${i + 1}`,
        initials: 'P',
      }))
      return {
        element: Object.assign(document.createElement('lintje-person-group'), { people, size }),
      }
    },
    faults: (element) =>
      all(element.shadowRoot!, '.lintje-person-group__more').flatMap((circle) => {
        const initials = all(circle, '.lintje-avatar__initials')[0]!
        return within(initials, circle, 'x') ? [] : [`${initials.textContent} cut off`]
      }),
  }
}

/* Rows -------------------------------------------------------------------- */

const ROWS: Row[] = [
  personGroup(12, 'small'),
  personGroup(123, 'small'),
  personGroup(999, 'medium'),
  {
    name: 'lintje-sortable-list :: a row with a checkbox',
    create: () => ({
      element: Object.assign(document.createElement('lintje-sortable-list'), {
        label: 'Kolommen',
        checkable: true,
        items: [
          { id: 'a', label: 'Datum van de laatste wijziging door de behandelaar', checked: true },
          { id: 'b', label: 'Loket', checked: true },
          { id: 'c', label: 'Status van de aanvraag bij het loket', checked: false },
        ],
      }),
      room: room(280),
    }),
    faults: (element) => {
      const rows = all(element.shadowRoot!, '.lintje-sortable-list__row')
      return rows.flatMap((row, i) => {
        const label = all(row, '.lintje-choice__label')[0]!
        const check = all(row, '.lintje-choice__box')[0]!
        const next = rows[i + 1]
        return [
          ...(within(label, row, 'y') ? [] : [`label ${i + 1} outside its row`]),
          ...(next && box(row).bottom > box(next).top + 0.5 ? [`row ${i + 1} over the next`] : []),
          ...(Math.abs(middle(box(check)) - middle(firstLine(label))) < 2
            ? []
            : [`box ${i + 1} off the first line`]),
          ...(Math.abs(box(row).height - hugging(row, label)) < 1
            ? []
            : [`row ${i + 1} not as tall as its text`]),
        ]
      })
    },
  },
  {
    name: 'lintje-shell :: group heading in the open side menu',
    create: () => ({
      element: Object.assign(document.createElement('lintje-shell'), {
        data: {
          name: 'Vergunningen',
          layout: 'side',
          menu: 'pinned',
          navigation: [
            { label: 'Overzicht', href: '#overzicht', icon: 'functioneel-home' },
            {
              label: 'Instellingen van de organisatie',
              links: [{ label: 'Gebruikers', href: '#gebruikers', icon: 'functioneel-document' }],
            },
          ],
        },
      }),
    }),
    faults: (element) => {
      const nav = all(element.shadowRoot!, '.lintje-nav')[0]!
      return all(nav, '.lintje-nav__section-label').flatMap((label) =>
        cut(label) || !within(label, nav, 'x') ? [label.textContent!.trim()] : [],
      )
    },
  },
  {
    name: 'lintje-log-viewer :: source of a line',
    create: () => ({
      element: Object.assign(document.createElement('lintje-log-viewer'), {
        data: {
          title: 'Importlog',
          entries: [
            {
              id: 'a',
              time: '14:03:27.118',
              level: 'info',
              source: 'scheduler',
              message: 'Import gestart',
            },
          ],
        },
      }),
      room: room(900),
    }),
    faults: (element) =>
      all(element.shadowRoot!, '.lintje-log-viewer__source').flatMap((source) =>
        cut(source) ? [source.textContent!.trim()] : [],
      ),
  },
  {
    name: 'lintje-code :: a long first line beside the language',
    create: () => ({
      element: Object.assign(document.createElement('lintje-code'), {
        language: 'json',
        text: '{"omschrijving": "inclusief alle gesloten loketten en de wachttijden", "n": 1}',
      }),
      room: room(320),
    }),
    faults: underLabel,
  },
  {
    name: 'lintje-code :: a long first line beside the language, wrapped',
    create: () => ({
      element: Object.assign(document.createElement('lintje-code'), {
        language: 'python',
        wrap: true,
        text: 'wachttijden = {loket: mediaan(metingen) for loket, metingen in groepeer(per_loket).items()}',
      }),
      room: room(480),
    }),
    faults: underLabel,
  },
  {
    name: 'lintje-chart :: axes of a line chart',
    early: true,
    settle: drawn,
    create: chart(
      {
        kind: 'line',
        labels: MONTHS,
        unit: 'aanvragen',
        series: [
          {
            label: 'Aanvragen',
            values: [
              1_180_000, 1_204_000, 1_236_000, 1_198_000, 1_250_000, 1_221_000, 1_174_000,
              1_163_000, 1_241_000, 1_247_000, 1_212_000, 1_189_000,
            ],
          },
        ],
      },
      640,
    ),
    faults: (element) => {
      const svg = all(element.shadowRoot!, '.lintje-chart__svg')[0]!
      const x = [...svg.querySelectorAll(':scope > text.lintje-chart__axis-label')]
      const y = [...svg.querySelectorAll(':scope > g > text.lintje-chart__axis-label')]
      return [
        ...overlapping(x).map((label) => `x label "${label}" over the next`),
        ...y
          .filter((label) => !within(label, svg, 'x', DRAWN))
          .map((label) => `y label "${label.textContent!.trim()}" out by ${outside(label, svg)}`),
      ]
    },
  },
  {
    name: 'lintje-chart :: names of a sankey',
    early: true,
    settle: drawn,
    create: chart(
      {
        kind: 'sankey',
        label: 'Aanvragen',
        steps: [
          { label: 'Ingediend', nodes: [{ id: 'in', label: 'Aanvragen' }] },
          {
            label: 'Volledigheid',
            nodes: [
              { id: 'compleet', label: 'Compleet' },
              { id: 'onvolledig', label: 'Onvolledig' },
            ],
          },
          {
            label: 'Uitkomst',
            nodes: [
              { id: 'toegekend', label: 'Toegekend' },
              { id: 'afgewezen', label: 'Afgewezen' },
              { id: 'ingetrokken', label: 'Ingetrokken' },
            ],
          },
        ],
        flows: [
          { from: 'in', to: 'compleet', value: 7400 },
          { from: 'in', to: 'onvolledig', value: 2600 },
          { from: 'compleet', to: 'toegekend', value: 5200 },
          { from: 'compleet', to: 'afgewezen', value: 1300 },
          { from: 'compleet', to: 'ingetrokken', value: 900 },
          { from: 'onvolledig', to: 'afgewezen', value: 700 },
          { from: 'onvolledig', to: 'ingetrokken', value: 1300 },
        ],
      },
      560,
    ),
    faults: (element) => {
      const svg = all(element.shadowRoot!, '.lintje-chart__svg')[0]!
      const { left, right } = box(svg)
      return [...svg.querySelectorAll<SVGTextElement>('.lintje-sankey__label text')].flatMap(
        (text) => {
          const at = textBox(text)
          const out = Math.max(left - at.left, at.right - right)
          return out > DRAWN ? [`"${text.textContent!.trim()}" out by ${Math.round(out)} px`] : []
        },
      )
    },
  },
  {
    name: 'lintje-chart :: labels in a treemap',
    early: true,
    settle: drawn,
    create: chart(
      {
        kind: 'treemap',
        label: 'Uitgaven',
        unit: 'mld euro',
        parts: [
          { label: 'Sociale zekerheid', value: 110.7 },
          { label: 'Zorg', value: 98.4 },
          { label: 'Onderwijs', value: 48.6 },
          { label: 'Gemeenten', value: 38.2 },
          { label: 'Economie', value: 22.3 },
          { label: 'Infrastructuur', value: 16.9 },
          { label: 'Klimaat', value: 12.5 },
          { label: 'Wonen', value: 10.3 },
        ],
      },
      560,
    ),
    faults: (element) => {
      const areas = all(element.shadowRoot!, '.lintje-treemap__group .lintje-treemap__area')
      const labels = all(element.shadowRoot!, '.lintje-treemap__labels .lintje-treemap__label')
      return labels.flatMap((label) => {
        const x = Number(label.getAttribute('x'))
        const y = Number(label.getAttribute('y'))
        const area = areas.find((rect) => {
          const left = Number(rect.getAttribute('x'))
          const top = Number(rect.getAttribute('y'))
          const right = left + Number(rect.getAttribute('width'))
          const bottom = top + Number(rect.getAttribute('height'))
          return x >= left && x < right && y > top && y <= bottom
        })
        return area && within(label, area, 'xy', DRAWN)
          ? []
          : [`"${label.textContent!.trim()}" out by ${area ? outside(label, area) : '?'}`]
      })
    },
  },
  {
    name: 'lintje-stepper :: the last step',
    create: () => ({
      element: Object.assign(document.createElement('lintje-stepper'), {
        label: 'Stappen van de aanvraag',
        steps: [
          { label: 'Gegevens', state: 'done' },
          { label: 'Bijlagen toevoegen', state: 'current' },
          { label: 'Controleren', state: 'next' },
          { label: 'Versturen', state: 'next' },
        ],
      }),
      room: room(1200),
    }),
    // Just wide enough for the row: the spacing then makes the labels wider, not the element.
    settle: fitStepper,
    faults: (element) => {
      const list = all(element.shadowRoot!, '.lintje-stepper__list')[0]!
      const last = list.lastElementChild!
      return list.classList.contains('lintje-stepper__list--row') && !within(last, list, 'x')
        ? ['the last step cut off']
        : []
    },
  },
  {
    name: 'lintje-kpi :: a long figure on a half arc',
    create: gauged('1.180', { max: 1240, target: 1240, targetLabel: 'norm' }, 320, 'van 1.240'),
    faults: gaugeFaults,
  },
  {
    name: 'lintje-kpi :: a long figure over a target in the middle of a half arc',
    create: gauged('1.180', { max: 1240, target: 620, targetLabel: 'norm' }, 320, 'van 1.240'),
    faults: gaugeFaults,
  },
  {
    name: 'lintje-kpi :: a short figure in the mouth of a half arc',
    create: gauged('118%', { max: 120, target: 100 }, 240),
    faults: gaugeFaults,
  },
]

/* The contract ------------------------------------------------------------ */

beforeAll(async () => {
  document.documentElement.lang = 'nl'
  document.body.style.margin = '0'
  // The side menu stands pinned open from 1440 px.
  await page.viewport(1440, 900)
  // WebKit resizes the frame after `viewport()` resolves.
  while (window.innerWidth !== 1440) await frames()
  // A chart measures its labels in the font as loaded; before that, in the fallback.
  await Promise.all(
    ['400 12px RijksSans', '700 12px RijksSans'].map((font) => document.fonts.load(font)),
  )
})

afterEach(() => {
  document.adoptedStyleSheets = document.adoptedStyleSheets.filter((sheet) => sheet !== SPACING)
  document.documentElement.style.fontSize = ''
  document.body.replaceChildren()
})

describe('text with the reader’s spacing', () => {
  for (const row of ROWS) {
    it(row.name, async () => {
      const { element, room: block = document.body } = row.create()
      if (block !== document.body) document.body.append(block)
      block.append(element)
      if (row.early) space()
      await (element as HTMLElement & { updateComplete?: Promise<unknown> }).updateComplete
      await frames()
      await row.settle?.(element, block)
      // Again once the element has drawn: its parts have their own roots by now.
      space()
      await expect.poll(() => row.faults(element), { timeout: 2000 }).toEqual([])
    })
  }
})

describe('the count of a person group without the spacing', () => {
  // "+n" grows only where its number does not fit: "+12" stays a circle, "+123" is a pill.
  for (const [more, size, circle] of [
    [12, 'small', true],
    [123, 'small', false],
    [999, 'medium', false],
  ] as const) {
    it(`"+${more}" at ${size} is ${circle ? 'a circle' : 'a pill'}`, async () => {
      const { element } = personGroup(more, size).create()
      document.body.append(element)
      await (element as HTMLElement & { updateComplete: Promise<unknown> }).updateComplete
      await frames()
      const { width, height } = box(all(element.shadowRoot!, '.lintje-person-group__more')[0]!)
      if (circle) expect(width).toBeCloseTo(height, 1)
      else expect(width).toBeGreaterThan(height)
    })
  }
})

describe('text at a larger default font', () => {
  it('lintje-time-input holds a time at 20 px', async () => {
    document.documentElement.style.fontSize = '20px'
    const input = Object.assign(document.createElement('lintje-time-input'), {
      label: 'Tijd',
      value: '14:35',
    })
    document.body.append(input)
    await input.updateComplete
    const control = input.shadowRoot!.querySelector<HTMLInputElement>(
      '.lintje-time-input__control',
    )!
    const style = getComputedStyle(control)
    const edges = ['borderLeftWidth', 'paddingLeft', 'paddingRight', 'borderRightWidth'] as const
    const available =
      box(control).width - edges.reduce((sum, edge) => sum + parseFloat(style[edge]), 0)
    const context = document.createElement('canvas').getContext('2d')!
    context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
    const sizes = [box(input).width, box(control).width, ...edges.map((edge) => style[edge])]
    expect(context.measureText(control.value).width, sizes.join(' ')).toBeLessThanOrEqual(available)
  })

  it('lintje-filter-zone grows its open header around the hint at 32 px', async () => {
    document.documentElement.style.fontSize = '32px'
    const zone = Object.assign(document.createElement('lintje-filter-zone'), {
      total: 4,
      open: true,
      modified: 1,
      sentence: [{ text: 'Je ziet: alles', emphasis: false }],
    })
    const block = room(768)
    document.body.append(block)
    block.append(zone)
    await zone.updateComplete
    space()
    await frames()
    const header = all(zone.shadowRoot!, '.lintje-filter-bar__header')[0]!
    const hint = all(zone.shadowRoot!, '.lintje-filter-bar__hint')[0]!
    expect(within(hint, header, 'y')).toBe(true)
  })

  it('lintje-kpi keeps the figure of a half arc clear of the arc and its label at 32 px', async () => {
    document.documentElement.style.fontSize = '32px'
    for (const make of [
      gauged('1.180', { max: 1240, target: 1240, targetLabel: 'norm' }, 480, 'van 1.240'),
      gauged('118%', { max: 120, target: 100 }, 240),
      gauged('118%', { max: 120, target: 60, targetLabel: 'norm' }, 320),
    ]) {
      const { element, room: block } = make()
      document.body.append(block)
      block.append(element)
      await (element as HTMLElement & { updateComplete: Promise<unknown> }).updateComplete
      await expect.poll(() => gaugeFaults(element), { timeout: 2000 }).toEqual([])
    }
    // Back at the default font the short figure returns to the mouth.
    document.documentElement.style.fontSize = ''
    const short = all(document.body, 'lintje-kpi')[1]!
    await expect
      .poll(() =>
        all(short.shadowRoot!, '.lintje-gauge__frame')[0]!.classList.contains('is-figure-above'),
      )
      .toBe(false)
    // A tile moved in the DOM keeps measuring: at 32 px its figure goes above again.
    const moved = room(240)
    document.body.append(moved)
    moved.append(short)
    document.documentElement.style.fontSize = '32px'
    await expect
      .poll(() =>
        all(short.shadowRoot!, '.lintje-gauge__frame')[0]!.classList.contains('is-figure-above'),
      )
      .toBe(true)
  })

  it('lintje-kpi-row wraps its tiles at 32 px instead of cutting a word off', async () => {
    document.documentElement.style.fontSize = '32px'
    const block = room(900)
    const row = Object.assign(document.createElement('lintje-kpi-row'), {
      data: {
        kpis: [
          { label: 'Afgehandelde aanvragen', value: '148.230' },
          { label: 'Gemiddelde wachttijd', value: '11 min' },
          { label: 'Afwijzingen', value: 37 },
          { label: 'Bezetting loketten', value: '92%' },
          { label: 'Loketten met complete gegevens', value: 13, suffix: 'van 15' },
        ],
      },
    })
    document.body.append(block)
    block.append(row)
    await row.updateComplete
    await frames()
    const kpis = all(row.shadowRoot!, 'lintje-kpi')
    const texts = kpis.map((kpi) => all(kpi.shadowRoot!, '.lintje-kpi__label, .lintje-kpi__value'))
    expect(texts.flat()).toHaveLength(10)
    // The row wraps: the last tile stands under the first.
    expect(box(kpis.at(-1)!).top).toBeGreaterThan(box(kpis[0]!).bottom)
    const faults = (): string[] =>
      kpis.flatMap((kpi, i) => {
        const tile = box(kpi)
        return texts[i]!.filter((text) => box(text).right > tile.right + 0.5 || cut(text)).map(
          (text) => text.textContent!.trim(),
        )
      })
    await expect.poll(faults, { timeout: 2000 }).toEqual([])
  })
})
