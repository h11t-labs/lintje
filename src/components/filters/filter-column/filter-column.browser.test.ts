/**
 * The column's promises in a real layout: no form changes height when a choice is made, the
 * results beside it never move for the line above them, and that line stays one line, with what
 * does not fit behind "+n". A column that fits the window sticks; a taller one does not. The
 * focus never drops to the page when the line rearranges under it.
 */
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import { deepActiveElement } from '../../../core/focus'
import { setHostConfig } from '../../../core/host-config'
import './filter-column'
import type { LintjeFilterColumn } from './filter-column'
import type { FilterColumnData, FilterDefinition, FilterValue } from '../../../types'
import { frames } from '../../../core/test-frames'

const OWNERS = [
  'Dienst Vergunningen',
  'Directie Toezicht',
  'Team AI-diensten',
  'Team Dataplatform',
  'Team Financiën',
  'Team HR-informatie',
  'Team Vastgoed',
  'Team Loketten',
]

const options = (labels: string[]) =>
  labels.map((label, index) => ({ value: `v${index}`, label, count: index + 1 }))

/** Every kind, each with the value a reader might choose for it. */
const FORMS: [FilterDefinition, FilterValue][] = [
  [
    { key: 'zoek', label: 'Zoeken', kind: 'text', value: '', default: '', placeholder: 'Titel' },
    'document',
  ],
  [
    {
      key: 'soort',
      label: 'Soort',
      kind: 'multiselect',
      value: [],
      default: [],
      options: options(['Dataproducten', 'AI-diensten', 'Dashboards']),
    },
    ['v0'],
  ],
  [
    {
      key: 'eigenaar',
      label: 'Eigenaar',
      kind: 'multiselect',
      value: [],
      default: [],
      options: options(OWNERS),
    },
    // The five rows that stand there in rest.
    ['v3', 'v4', 'v5', 'v6', 'v7'],
  ],
  [
    {
      key: 'indeling',
      label: 'Indeling',
      kind: 'tree',
      value: [],
      default: [],
      options: [
        {
          value: 'bv',
          label: 'Directie Bedrijfsvoering',
          count: 5,
          children: options(['Team Financiën', 'Team HR-informatie']),
        },
      ],
    },
    ['v1'],
  ],
  [
    {
      key: 'thema',
      label: 'Thema',
      kind: 'tags',
      value: [],
      default: [],
      options: options(['Documenten', 'Personeel', 'Taal', 'Organisatie']),
    },
    ['v1'],
  ],
  [
    {
      key: 'toegang',
      label: 'Toegang',
      kind: 'select',
      value: '',
      default: '',
      options: [{ value: '', label: 'Alle', count: 12 }, ...options(['Met', 'Zonder'])],
    },
    'v0',
  ],
  [
    {
      key: 'kanaal',
      label: 'Kanaal',
      kind: 'segmented',
      value: 'alle',
      default: 'alle',
      options: [
        { value: 'alle', label: 'Alle' },
        { value: 'web', label: 'Web' },
        { value: 'balie', label: 'Balie' },
      ],
    },
    'web',
  ],
  [
    {
      key: 'favoriet',
      label: 'Favorieten',
      kind: 'toggle',
      value: false,
      default: false,
      options: [{ value: 'ja', label: 'Mijn favorieten', count: 2 }],
    },
    true,
  ],
  [
    {
      key: 'minstens',
      label: 'Gebruikers, minstens',
      kind: 'number',
      value: null,
      default: null,
      min: 0,
      step: 10,
    },
    100,
  ],
  [
    {
      key: 'wachttijd',
      label: 'Wachttijd',
      kind: 'slider',
      value: 10,
      default: 10,
      steps: [1, 2, 5, 10],
      unit: 'werkdagen',
    },
    2,
  ],
  [
    {
      key: 'gebruikers',
      label: 'Gebruikers',
      kind: 'range',
      value: [0, 5],
      default: [0, 5],
      steps: [0, 50, 100, 250, 500, 1000],
      distribution: [2, 2, 3, 2, 3],
    },
    [2, 4],
  ],
  [
    {
      key: 'bijgewerkt',
      label: 'Bijgewerkt',
      kind: 'date-range',
      value: { from: null, to: null },
      default: { from: null, to: null },
      presets: [{ label: 'Laatste 7 dagen', from: '2026-09-26', to: '2026-10-02', count: 8 }],
    },
    { from: '2026-09-01', to: '2026-09-30' },
  ],
]

/** Every element inside, through every shadow root. */
function deep(root: ParentNode, found: Element[] = []): Element[] {
  for (const element of root.querySelectorAll('*')) {
    found.push(element)
    if (element.shadowRoot) deep(element.shadowRoot, found)
  }
  return found
}

/** The element and everything it draws are done, and the line has been measured. */
async function settled(element: LintjeFilterColumn): Promise<void> {
  for (let round = 0; round < 3; round += 1) {
    await element.updateComplete
    await Promise.all(
      deep(element.shadowRoot!).map(
        (inner) => (inner as Partial<LintjeFilterColumn>).updateComplete,
      ),
    )
    await frames(2)
  }
}

async function mount(
  data: FilterColumnData,
  width?: number,
  into: HTMLElement = document.body,
): Promise<LintjeFilterColumn> {
  const element = document.createElement('lintje-filter-column')
  element.data = data
  element.innerHTML = '<div class="results" style="height: 1200px">Resultaten</div>'
  if (width) element.style.width = `${width}px`
  into.append(element)
  await settled(element)
  return element
}

const heights = (element: LintjeFilterColumn): Record<string, number> =>
  Object.fromEntries(
    Array.from(
      element.shadowRoot!.querySelectorAll<HTMLElement>('.lintje-filter-column__group'),
      (group) => [group.dataset.key, group.getBoundingClientRect().height],
    ),
  )

const line = (element: LintjeFilterColumn): HTMLElement =>
  element.shadowRoot!.querySelector('.lintje-filter-column__line')!

// A label that fits its row in RijksSans wraps in the fallback: the font arriving between two
// measurements changes a height. `fonts.ready` does not wait for a font no text has asked for yet.
beforeAll(async () => {
  await document.fonts.load('400 16px RijksSans')
})

afterEach(async () => {
  document.body.replaceChildren()
  await page.viewport(1440, 900)
})

describe('lintje-filter-column in a real layout', () => {
  it('keeps every form as high after a choice as in rest', async () => {
    await page.viewport(1440, 900)
    const filters = FORMS.map(([filter]) => filter)
    const element = await mount({ filters, count: '12 producten' })
    const rest = heights(element)
    expect(Object.keys(rest)).toHaveLength(FORMS.length)
    element.data = {
      filters: FORMS.map(([filter, value]) => ({ ...filter, value })),
      count: '1 van 12 producten',
    }
    // The long list with one match of five: its room stays.
    element.queries = { 'column:eigenaar': 'hr' }
    await settled(element)
    const chosen = heights(element)
    for (const [key, height] of Object.entries(rest)) {
      expect(chosen[key], `${key} changes height`).toBeCloseTo(height, 0)
    }
    const rows = element.shadowRoot!.querySelector(
      '.lintje-filter-column__group[data-key="eigenaar"] lintje-checkbox-group',
    ) as HTMLElement & { options: unknown[] }
    expect(rows.options).toHaveLength(1)
    // All five chosen and no search: the room unchanged.
    element.queries = {}
    await settled(element)
    expect(heights(element).eigenaar).toBeCloseTo(rest.eigenaar!, 0)
  })

  for (const width of [1440, 1024]) {
    it(`keeps the results where they are with no chip, one and six at ${width} px`, async () => {
      await page.viewport(width, 900)
      const [, kind, , , tags] = FORMS.map(([filter]) => filter)
      const chips: FilterValue[][] = [
        [[], []],
        [['v0'], []],
        [
          ['v0', 'v1', 'v2'],
          ['v0', 'v1', 'v2'],
        ],
      ]
      const element = await mount({ filters: [kind!, tags!], count: '12 producten' })
      const results = element.querySelector('.results')!
      const tops: number[] = []
      for (const [first, second] of chips) {
        element.data = {
          filters: [
            { ...kind!, value: first! },
            { ...tags!, value: second! },
          ],
          count: '3 van 12 producten',
        }
        await settled(element)
        tops.push(results.getBoundingClientRect().top - element.getBoundingClientRect().top)
      }
      expect(tops[1]).toBe(tops[0])
      expect(tops[2]).toBe(tops[0])
    })
  }

  it('keeps the line on one line, with "+n" holding the chips that do not fit', async () => {
    await page.viewport(1024, 900)
    const [, , owner] = FORMS.map(([filter]) => filter)
    const all = owner!.options!.map((option) => option.value)
    const element = await mount({
      filters: [{ ...owner!, value: all }],
      count: '8 van 12 producten',
    })
    const row = line(element)
    const visible = Array.from(
      row.querySelectorAll<HTMLElement>(':scope > :not(.is-overflow, .is-spare, lintje-popover)'),
    )
    const behind = row.querySelectorAll(':scope > .lintje-filter-column__chip.is-overflow')
    const more = row.querySelector<HTMLElement>('.lintje-filter-column__more')!
    expect(behind.length).toBeGreaterThan(1)
    expect(more.classList.contains('is-spare')).toBe(false)
    expect(more.textContent?.trim()).toBe(`+${behind.length}`)
    expect(more.getAttribute('aria-label')).toBe(`+${behind.length}, nog ${behind.length} filters`)
    // One line: every visible part on the same row, inside the line's own box.
    const box = row.getBoundingClientRect()
    for (const part of visible) {
      const rect = part.getBoundingClientRect()
      expect(rect.top).toBeGreaterThanOrEqual(box.top - 0.5)
      expect(rect.bottom).toBeLessThanOrEqual(box.bottom + 0.5)
      expect(rect.right).toBeLessThanOrEqual(box.right + 0.5)
    }
    // The count stays on the line, never behind "+n".
    expect(visible.some((part) => part.classList.contains('lintje-filter-column__count'))).toBe(
      true,
    )
    const shown = visible.filter((part) => part.classList.contains('lintje-filter-column__chip'))
    expect(shown.length + behind.length).toBe(all.length)
    // As high as the line with no chip.
    const empty = await mount({ filters: [owner!], count: '12 producten' })
    expect(row.getBoundingClientRect().height).toBe(line(empty).getBoundingClientRect().height)
  })

  it('puts one chip wider than the line behind "+1"', async () => {
    await page.viewport(1024, 900)
    const [, kind] = FORMS.map(([filter]) => filter)
    const long =
      'Een soort met een naam die veel langer is dan de regel boven de resultaten breed is'
    const element = await mount(
      {
        filters: [{ ...kind!, options: [{ value: 'lang', label: long }], value: ['lang'] }],
        count: '1 van 12 producten',
      },
      600,
    )
    const more = line(element).querySelector<HTMLElement>('.lintje-filter-column__more')!
    expect(more.textContent?.trim()).toBe('+1')
    expect(line(element).scrollWidth).toBeLessThanOrEqual(line(element).clientWidth + 1)
  })

  it('keeps a long list as high with a name too long for its row', async () => {
    await page.viewport(1440, 900)
    const long = 'Directie Bedrijfsvoering en Informatievoorziening Rijk'
    const owners = (value: string[]): FilterDefinition => ({
      key: 'eigenaar',
      label: 'Eigenaar',
      kind: 'multiselect',
      value,
      default: [],
      // The long name counts most: it stands first.
      options: [long, ...OWNERS.slice(0, 7)].map((label, index) => ({
        value: label,
        label,
        count: 8 - index,
      })),
    })
    const [, kind] = FORMS.map(([filter]) => filter)
    const element = await mount({ filters: [owners([]), kind!], count: '12 producten' })
    const rest = heights(element).eigenaar!
    element.data = { filters: [owners([long]), kind!], count: '1 van 12 producten' }
    await settled(element)
    const label = element
      .shadowRoot!.querySelector('lintje-checkbox-group')!
      .shadowRoot!.querySelector('lintje-checkbox')!
      .shadowRoot!.querySelector<HTMLElement>('.lintje-choice__label')!
    expect(label.textContent).toContain(long)
    expect(label.scrollWidth).toBeGreaterThan(label.clientWidth)
    expect(heights(element).eigenaar).toBeCloseTo(rest, 0)
  })

  it('opens a long list in place, and brings its button back into view when it folds', async () => {
    await page.viewport(1440, 600)
    const labels = Array.from({ length: 40 }, (_, index) => `Loket ${index + 1}`)
    const office: FilterDefinition = {
      key: 'loket',
      label: 'Loket',
      kind: 'multiselect',
      value: [],
      default: [],
      options: options(labels),
    }
    const [, kind] = FORMS.map(([filter]) => filter)
    const element = await mount({ filters: [office, kind!], count: '12 producten' })
    const rest = heights(element).loket!
    const button = (): HTMLElement =>
      element
        .shadowRoot!.querySelector('lintje-checkbox-group')!
        .shadowRoot!.querySelector('.lintje-checkbox-group__more')!
    button().click()
    await settled(element)
    expect(heights(element).loket! - rest).toBeCloseTo(35 * 40, 0)
    // A choice in the whole list moves nothing. `v3` counts low: it stands far past the first five.
    element.data = { filters: [{ ...office, value: ['v3'] }, kind!], count: '4 producten' }
    await settled(element)
    expect(heights(element).loket! - rest).toBeCloseTo(35 * 40, 0)
    button().scrollIntoView({ block: 'center' })
    button().click()
    await settled(element)
    // Folded, the choice keeps its row, under the dots.
    const folded = heights(element).loket!
    expect(folded - rest).toBeGreaterThan(40)
    expect(folded - rest).toBeLessThan(80)
    const gap = element
      .shadowRoot!.querySelector('lintje-checkbox-group')!
      .shadowRoot!.querySelector('.lintje-checkbox-group__gap')!
    expect(gap.getBoundingClientRect().height).toBeGreaterThan(0)
    // Unchecked, it goes back behind the button.
    element
      .shadowRoot!.querySelector('lintje-checkbox-group')!
      .shadowRoot!.querySelector<HTMLElement>('lintje-checkbox[data-value="v3"]')!
      .shadowRoot!.querySelector('input')!
      .click()
    element.data = { filters: [office, kind!], count: '12 producten' }
    await settled(element)
    expect(heights(element).loket).toBeCloseTo(rest, 0)
    const { top, bottom } = button().getBoundingClientRect()
    expect(top).toBeGreaterThanOrEqual(0)
    expect(bottom).toBeLessThanOrEqual(600)
    window.scrollTo(0, 0)
  })

  it('starts its first group level with the first result, with and without chips', async () => {
    await page.viewport(1440, 900)
    const [, kind] = FORMS.map(([filter]) => filter)
    const tops = (element: LintjeFilterColumn) => [
      element
        .shadowRoot!.querySelector<HTMLElement>('.lintje-filter-column__group')!
        .getBoundingClientRect().top,
      element.querySelector('.results')!.getBoundingClientRect().top,
    ]
    // Below the top of the page, where the sticky column still lies in its own place.
    const rest = await mount({ filters: [kind!], count: '12 producten' })
    rest.style.marginTop = '100px'
    expect(tops(rest)[0]).toBeCloseTo(tops(rest)[1]!, 0)
    rest.remove()
    const chosen = await mount({ filters: [{ ...kind!, value: ['v0'] }], count: '5 producten' })
    chosen.style.marginTop = '100px'
    expect(chosen.shadowRoot!.querySelector('.lintje-filter-column__chip')).not.toBeNull()
    expect(tops(chosen)[0]).toBeCloseTo(tops(chosen)[1]!, 0)
    chosen.remove()
    const bare = await mount({ filters: [kind!], count: '12 producten', heading: false })
    bare.style.marginTop = '100px'
    expect(tops(bare)[0]).toBeCloseTo(tops(bare)[1]!, 0)
  })

  it('sticks while it fits the window, and scrolls with the page when taller', async () => {
    await page.viewport(1440, 900)
    const [, kind] = FORMS.map(([filter]) => filter)
    const short = await mount({ filters: [kind!], count: '12 producten' })
    const column = (element: LintjeFilterColumn) =>
      element.shadowRoot!.querySelector<HTMLElement>('.lintje-filter-column__filters')!
    expect(getComputedStyle(column(short)).position).toBe('sticky')
    short.remove()
    const tall = await mount({
      filters: FORMS.map(([filter]) => filter),
      count: '12 producten',
    })
    expect(column(tall).getBoundingClientRect().height).toBeGreaterThan(900)
    expect(getComputedStyle(column(tall)).position).toBe('static')
    // The results shrink beside the column, so a list reflows by its own width.
    const results = tall.shadowRoot!.querySelector<HTMLElement>('.lintje-filter-column__results')!
    expect(results.getBoundingClientRect().left).toBeGreaterThan(
      column(tall).getBoundingClientRect().right,
    )
  })

  it('measures the room of an inner scroller the host names, not the window', async () => {
    await page.viewport(1440, 900)
    const scroller = document.createElement('div')
    scroller.style.cssText = 'height: 300px; overflow: auto'
    document.body.append(scroller)
    setHostConfig({ scrollRoot: () => scroller })
    try {
      const [, kind, owner] = FORMS.map(([filter]) => filter)
      const element = await mount({ filters: [kind!, owner!], count: '12 producten' }, 0, scroller)
      const column = element.shadowRoot!.querySelector<HTMLElement>(
        '.lintje-filter-column__filters',
      )!
      expect(column.offsetHeight).toBeGreaterThan(300)
      expect(column.offsetHeight).toBeLessThan(900)
      expect(getComputedStyle(column).position).toBe('static')
    } finally {
      setHostConfig({ scrollRoot: () => document.scrollingElement as HTMLElement | null })
    }
  })

  it("keeps the column and the results still while a date field's calendar is open", async () => {
    await page.viewport(1440, 900)
    const period = FORMS.at(-1)![0]
    const element = await mount({ filters: [period], count: '12 producten' })
    const column = element.shadowRoot!.querySelector<HTMLElement>('.lintje-filter-column__filters')!
    const results = element.querySelector('.results')!
    const before = [column.getBoundingClientRect().height, results.getBoundingClientRect().top]
    const field = column.querySelector('lintje-date-input')!
    field.shadowRoot!.querySelector<HTMLElement>('.lintje-date-input__toggle')!.click()
    await settled(element)
    const panel = field
      .shadowRoot!.querySelector('lintje-popover')!
      .shadowRoot!.querySelector<HTMLElement>('.lintje-popover')!
    const box = panel.getBoundingClientRect()
    expect(box.height).toBeGreaterThan(0)
    expect([column.getBoundingClientRect().height, results.getBoundingClientRect().top]).toEqual(
      before,
    )
    // Wider than the column, it lies over the results, not clipped behind them.
    const right = column.getBoundingClientRect().right
    expect(box.right).toBeGreaterThan(right)
    const over = document.elementFromPoint((right + box.right) / 2, box.top + box.height / 2)
    expect(over).toBe(element)
  })
})

describe('lintje-filter-column: the search of a long list', () => {
  it.each(['cross', 'Escape'])('shows every option again after a clear by %s', async (way) => {
    document.body.innerHTML = '<lintje-filter-column></lintje-filter-column>'
    const element = document.querySelector<LintjeFilterColumn>('lintje-filter-column')!
    const options = OWNERS.map((label) => ({ value: label, label }))
    element.data = {
      filters: [
        {
          key: 'eigenaar',
          label: 'Eigenaar',
          kind: 'multiselect',
          value: [],
          default: [],
          options,
        },
      ],
    }
    await frames()
    const long = element.shadowRoot!.querySelector('.lintje-filter-column__long')!
    const field = long.querySelector('lintje-text-input')!
    const shown = () => long.querySelector('lintje-checkbox-group')!.options!.length
    expect(shown()).toBe(OWNERS.length)
    field.focus()
    await userEvent.keyboard('toezicht')
    await expect.poll(shown).toBe(1)
    if (way === 'cross') {
      await userEvent.click(field.shadowRoot!.querySelector('.lintje-text-input__clear')!)
    } else {
      await userEvent.keyboard('{Escape}')
    }
    await expect.poll(shown).toBe(OWNERS.length)
    expect(field.value).toBe('')
  })
})

describe('lintje-filter-column: the focus while the line rearranges', () => {
  const KIND = FORMS[1]![0]
  const clears = (element: LintjeFilterColumn) =>
    Array.from(
      line(element).querySelectorAll<HTMLElement>(
        ':scope > .lintje-filter-column__chip:not(.is-overflow) .lintje-filter-column__chip-clear',
      ),
    )
  const more = (element: LintjeFilterColumn) =>
    line(element).querySelector<HTMLElement>('.lintje-filter-column__more')!

  it('hands the focus to "+n" when its chip goes behind it', async () => {
    await page.viewport(1440, 900)
    const element = await mount({
      filters: [{ ...KIND, value: ['v0', 'v1', 'v2'] }],
      count: '3 van 12 producten',
    })
    expect(element.overflow).toBe(0)
    clears(element).at(-1)!.focus()
    element.style.width = '560px'
    await settled(element)
    expect(element.overflow).toBeGreaterThan(0)
    expect(deepActiveElement()).toBe(more(element))
  })

  it('hands the focus from "+n" to the last chip when every chip fits again', async () => {
    await page.viewport(1440, 900)
    const element = await mount(
      { filters: [{ ...KIND, value: ['v0', 'v1', 'v2'] }], count: '3 van 12 producten' },
      560,
    )
    expect(element.overflow).toBeGreaterThan(0)
    more(element).focus()
    element.style.width = ''
    await settled(element)
    expect(element.overflow).toBe(0)
    expect(deepActiveElement()).toBe(clears(element).at(-1))
  })

  it('picks the focus after a removed chip from the line as it is now', async () => {
    await page.viewport(1440, 900)
    const long = 'Een soort met een lange naam die veel plaats op de regel neemt'
    const filter: FilterDefinition = {
      ...KIND,
      options: [{ value: 'lang', label: long }, ...options(['Een', 'Twee', 'Drie'])],
      value: ['lang', 'v0', 'v1', 'v2'],
    }
    const element = await mount({ filters: [filter], count: '4 van 12 producten' })
    // Narrow until two chips stand behind "+n"; without the long one, all three fit.
    for (let width = 1100; width > 400 && element.overflow < 2; width -= 10) {
      element.style.width = `${width}px`
      await settled(element)
    }
    expect(element.overflow).toBeGreaterThanOrEqual(2)
    clears(element)[0]!.focus()
    await userEvent.keyboard('{Enter}')
    await settled(element)
    expect(element.overflow).toBe(0)
    expect(deepActiveElement()).toBe(clears(element)[0])
  })
})
