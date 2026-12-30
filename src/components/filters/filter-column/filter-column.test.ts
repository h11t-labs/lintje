/**
 * The filter column draws each kind of filter as its control in the column, commits a change at
 * once with every filter's value, and keeps the line above the results: chips, "Filters wissen"
 * and the host's count, said when it changes. Below 768 px a button opens the sheet with a draft.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import './filter-column'
import { chipsBehind, type LintjeFilterColumn } from './filter-column'
import type { LintjeCheckboxGroup } from '../../inputs/checkbox-group/checkbox-group'
import type { FilterColumnData, FilterDefinition, FilterValue } from '../../../types'

type Values = Record<string, FilterValue>

const KIND: FilterDefinition = {
  key: 'soort',
  label: 'Soort',
  kind: 'multiselect',
  value: [],
  default: [],
  options: [
    { value: 'data', label: 'Dataproducten', count: 5 },
    { value: 'ai', label: 'AI-diensten', count: 4 },
    { value: 'dash', label: 'Dashboards', count: 3 },
  ],
}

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
const OWNER: FilterDefinition = {
  key: 'eigenaar',
  label: 'Eigenaar',
  kind: 'multiselect',
  value: [],
  default: [],
  options: OWNERS.map((label, index) => ({ value: `o${index}`, label, count: index })),
}

const ACCESS: FilterDefinition = {
  key: 'toegang',
  label: 'Toegang',
  kind: 'select',
  value: '',
  default: '',
  options: [
    { value: '', label: 'Alle', count: 12 },
    { value: 'met', label: 'Met toegang', count: 6 },
  ],
}

const FAVOURITE: FilterDefinition = {
  key: 'favoriet',
  label: 'Favorieten',
  kind: 'toggle',
  value: false,
  default: false,
  options: [{ value: 'ja', label: 'Alleen mijn favorieten', count: 2 }],
}

const UPDATED: FilterDefinition = {
  key: 'bijgewerkt',
  label: 'Bijgewerkt',
  kind: 'date-range',
  value: { from: null, to: null },
  default: { from: null, to: null },
  presets: [
    { label: 'Laatste 7 dagen', from: '2026-09-26', to: '2026-10-02', count: 8 },
    { label: 'Laatste 14 dagen', from: '2026-09-19', to: '2026-10-02', count: 10 },
  ],
}

const USERS: FilterDefinition = {
  key: 'gebruikers',
  label: 'Gebruikers',
  kind: 'range',
  value: [0, 5],
  default: [0, 5],
  steps: [0, 50, 100, 250, 500, 1000],
  distribution: [2, 2, 3, 2, 3],
}

const EVERY: FilterDefinition[] = [
  { key: 'zoek', label: 'Zoeken', kind: 'text', value: '', default: '', placeholder: 'Titel' },
  KIND,
  OWNER,
  {
    key: 'directie',
    label: 'Indeling',
    kind: 'tree',
    value: [],
    default: [],
    options: [
      {
        value: 'bv',
        label: 'Directie Bedrijfsvoering',
        children: [
          { value: 'fin', label: 'Team Financiën' },
          { value: 'hr', label: 'Team HR-informatie' },
        ],
      },
    ],
  },
  {
    key: 'thema',
    label: 'Thema',
    kind: 'tags',
    value: [],
    default: [],
    options: [
      { value: 'doc', label: 'Documenten', count: 3 },
      { value: 'taal', label: 'Taal', count: 3 },
    ],
  },
  ACCESS,
  {
    key: 'kanaal',
    label: 'Kanaal',
    kind: 'segmented',
    value: 'alle',
    default: 'alle',
    options: [
      { value: 'alle', label: 'Alle' },
      { value: 'web', label: 'Web' },
    ],
  },
  FAVOURITE,
  {
    key: 'minstens',
    label: 'Gebruikers, minstens',
    kind: 'number',
    value: null,
    default: null,
    min: 0,
    step: 10,
  },
  {
    key: 'wachttijd',
    label: 'Wachttijd',
    kind: 'slider',
    value: 10,
    default: 10,
    steps: [1, 2, 5, 10],
    unit: 'werkdagen',
  },
  USERS,
  UPDATED,
]

const frame = (): Promise<void> => new Promise((resolve) => requestAnimationFrame(() => resolve()))

interface Mounted {
  element: LintjeFilterColumn
  sent: Values[]
}

/** As a host does: it keeps the values, counts and sends them back. */
async function mount(
  filters: FilterDefinition[],
  extra: Partial<FilterColumnData> = {},
  answer = true,
): Promise<Mounted> {
  const element = document.createElement('lintje-filter-column')
  element.data = { filters, count: '12 producten', ...extra }
  const sent: Values[] = []
  element.addEventListener('lintje-values-change', (event) => {
    const values = (event as CustomEvent<Values>).detail
    sent.push(values)
    if (!answer) return
    element.data = {
      ...element.data!,
      filters: element.data!.filters.map((filter) => ({ ...filter, value: values[filter.key] })),
    }
  })
  document.body.append(element)
  await element.updateComplete
  return { element, sent }
}

const root = (element: LintjeFilterColumn): ShadowRoot => element.shadowRoot!

function group(element: LintjeFilterColumn, key: string): HTMLElement {
  return root(element).querySelector(`.lintje-filter-column__group[data-key="${key}"]`)!
}

function change(target: Element, value: unknown): void {
  target.dispatchEvent(new CustomEvent('lintje-change', { detail: { value }, bubbles: true }))
}

const chips = (element: LintjeFilterColumn): string[] =>
  Array.from(
    root(element).querySelectorAll('.lintje-filter-column__line .lintje-filter-column__chip-text'),
    (chip) => chip.textContent!.trim(),
  )

/** Checks a row as a reader does, through the group's own bookkeeping. */
function toggle(rows: LintjeCheckboxGroup, value: string): void {
  ;(rows as unknown as { toggle(values: string[], checked: boolean): void }).toggle([value], true)
}

const status = (element: LintjeFilterColumn): string =>
  root(element).querySelector('[role="status"]')!.textContent!.trim()

async function phone(element: LintjeFilterColumn): Promise<void> {
  ;(element as unknown as { mobile: { matches: boolean } }).mobile.matches = true
  element.requestUpdate()
  await element.updateComplete
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('lintje-filter-column: the forms', () => {
  it('draws each kind as its control, named by the filter', async () => {
    const { element } = await mount(EVERY)
    const control = (key: string, tag: string) => group(element, key).querySelector(tag) as never
    expect(control('zoek', 'lintje-text-input')).toMatchObject({
      label: 'Zoeken',
      type: 'search',
      commitOn: 'input',
      clearable: true,
    })
    expect(control('soort', 'lintje-checkbox-group')).toMatchObject({
      label: 'Soort',
      variant: 'lines',
      // The group's button carries the name; the control keeps it for a screen reader.
      hideLabel: true,
    })
    expect(control('thema', 'lintje-checkbox-group')).toMatchObject({ variant: 'tags' })
    const tree = control('directie', 'lintje-checkbox-group') as { options: unknown[] }
    expect(tree.options).toBe(EVERY[3].options)
    expect(control('toegang', 'lintje-radio-group')).toMatchObject({ label: 'Toegang', value: '' })
    expect(control('kanaal', 'lintje-segmented')).toMatchObject({ stacked: true, value: 'alle' })
    expect(control('favoriet', 'lintje-toggle')).toMatchObject({
      label: 'Alleen mijn favorieten',
      count: 2,
      checked: false,
    })
    expect(
      group(element, 'favoriet').querySelector('[role="group"]')?.getAttribute('aria-label'),
    ).toBe('Favorieten')
    expect(control('minstens', 'lintje-number-input')).toMatchObject({ min: 0, step: 10 })
    expect(control('wachttijd', 'lintje-range')).toMatchObject({ single: true, value: 10 })
    expect(control('gebruikers', 'lintje-range')).toMatchObject({
      from: 0,
      to: 5,
      distribution: [2, 2, 3, 2, 3],
    })
    const period = group(element, 'bijgewerkt')
    expect(period.querySelector('lintje-radio-group')).toMatchObject({ value: 'all' })
    expect(
      Array.from(period.querySelectorAll('lintje-date-input'), (input) => input.label),
    ).toEqual(['Van', 'Tot en met'])
    // Every group lies in the column; the column itself is named.
    expect(root(element).querySelectorAll('.lintje-filter-column__group')).toHaveLength(12)
    const column = root(element).querySelector('.lintje-filter-column__filters')!
    const head = root(element).querySelector('.lintje-filter-column__head')!
    expect(column.getAttribute('aria-labelledby')).toBe(head.id)
    expect(head.textContent?.trim()).toBe('Filters')
  })

  it('opens and closes a group by its name; `collapsed` starts it closed', async () => {
    const { element } = await mount([KIND, { ...OWNER, collapsed: true }])
    const button = (key: string) =>
      group(element, key).querySelector<HTMLButtonElement>('.lintje-filter-column__toggle')!
    const body = (key: string) =>
      group(element, key).querySelector<HTMLElement>('.lintje-disclosure__body')!
    expect(button('soort').getAttribute('aria-expanded')).toBe('true')
    expect(button('soort').getAttribute('aria-controls')).toBe(body('soort').id)
    expect(button('eigenaar').getAttribute('aria-expanded')).toBe('false')
    expect(group(element, 'eigenaar').classList.contains('is-open')).toBe(false)
    // Closed, the control stays drawn: a search typed in it is kept.
    expect(body('eigenaar').querySelector('lintje-checkbox-group')).not.toBeNull()

    button('eigenaar').click()
    await element.updateComplete
    expect(button('eigenaar').getAttribute('aria-expanded')).toBe('true')
    expect(group(element, 'eigenaar').classList.contains('is-open')).toBe(true)
    button('soort').click()
    await element.updateComplete
    expect(group(element, 'soort').classList.contains('is-open')).toBe(false)

    // New data reopens or recloses nothing the reader set.
    element.data = { ...element.data!, count: '3 van 12 producten' }
    await element.updateComplete
    expect(group(element, 'soort').classList.contains('is-open')).toBe(false)
    expect(group(element, 'eigenaar').classList.contains('is-open')).toBe(true)
  })

  it("hides a switch's own label under the group's button when it has no words of its own", async () => {
    const { element } = await mount([{ ...FAVOURITE, options: undefined }])
    const control = group(element, 'favoriet').querySelector('lintje-toggle')!
    expect(control).toMatchObject({ label: 'Favorieten', hideLabel: true })
  })

  it('names in a closed group how many of its choices stand', async () => {
    const { element } = await mount([{ ...KIND, value: ['data', 'ai'], collapsed: true }])
    const button = group(element, 'soort').querySelector('.lintje-filter-column__toggle')!
    expect(button.querySelector('.lintje-filter-column__chosen')?.textContent).toBe('2 gekozen')
    ;(button as HTMLButtonElement).click()
    await element.updateComplete
    expect(button.querySelector('.lintje-filter-column__chosen')).toBeNull()
  })

  it('leaves the word out on `heading: false`, and keeps the name and the room', async () => {
    const { element } = await mount([KIND], { heading: false })
    const column = root(element).querySelector('.lintje-filter-column__filters')!
    expect(root(element).querySelector('.lintje-filter-column__head')?.textContent?.trim()).toBe('')
    expect(column.getAttribute('aria-label')).toBe('Filters')
    expect(column.hasAttribute('aria-labelledby')).toBe(false)
  })

  it('draws a toggle whose words are its label without a second name', async () => {
    const { element } = await mount([{ ...FAVOURITE, options: [] }])
    const favourite = group(element, 'favoriet')
    expect(favourite.querySelector('[role="group"]')).toBeNull()
    expect(favourite.querySelector('lintje-toggle')?.label).toBe('Favorieten')
  })

  it('draws nothing for a kind that lacks its options or steps', async () => {
    const { element } = await mount([
      { ...ACCESS, options: [] },
      { ...USERS, steps: [] },
    ])
    expect(root(element).querySelectorAll('.lintje-filter-column__group')).toHaveLength(0)
  })
})

describe('lintje-filter-column: a change', () => {
  it('commits each kind with its value, and every other filter as it was', async () => {
    const { element, sent } = await mount(EVERY)
    const at = (key: string, tag: string) => group(element, key).querySelector(tag)!
    change(at('soort', 'lintje-checkbox-group'), ['dash', 'data'])
    change(at('toegang', 'lintje-radio-group'), 'met')
    change(at('favoriet', 'lintje-toggle'), true)
    change(at('gebruikers', 'lintje-range'), [2, 4])
    change(at('wachttijd', 'lintje-range'), 5)
    change(at('zoek', 'lintje-text-input'), 'document')
    change(at('minstens', 'lintje-number-input'), 100)
    change(at('directie', 'lintje-checkbox-group'), ['hr', 'fin'])
    expect(sent.map((values) => Object.keys(values).length)).toEqual(Array(8).fill(12))
    // A list follows the order of its options, whatever order the rows report.
    expect(sent[0].soort).toEqual(['data', 'dash'])
    expect(sent[1].toegang).toBe('met')
    expect(sent[2].favoriet).toBe(true)
    expect(sent[3].gebruikers).toEqual([2, 4])
    expect(sent[4].wachttijd).toBe(5)
    expect(sent[5].zoek).toBe('document')
    expect(sent[6].minstens).toBe(100)
    // A tree commits its children only.
    expect(sent[7].directie).toEqual(['fin', 'hr'])
    expect(sent[7].soort).toEqual(['data', 'dash'])
  })

  it('commits a period from a preset, from two typed dates, and back to all', async () => {
    const { element, sent } = await mount([UPDATED])
    const period = () => group(element, 'bijgewerkt')
    const radio = () => period().querySelector('lintje-radio-group')!
    const [from, to] = Array.from(period().querySelectorAll('lintje-date-input'))
    change(radio(), '1')
    await element.updateComplete
    expect(sent.at(-1)).toEqual({ bijgewerkt: { from: '2026-09-19', to: '2026-10-02' } })
    expect(radio().value).toBe('1')
    // "Eigen periode" starts from the preset that filters: nothing changes, nothing commits.
    change(radio(), 'own')
    await element.updateComplete
    expect(radio().value).toBe('own')
    expect([from.value, to.value]).toEqual(['2026-09-19', '2026-10-02'])
    expect(sent).toHaveLength(1)
    change(from, '2026-09-28')
    await element.updateComplete
    expect(sent.at(-1)).toEqual({ bijgewerkt: { from: '2026-09-28', to: '2026-10-02' } })
    expect(radio().value).toBe('own')
    expect(from.value).toBe('2026-09-28')
    // Typed dates that equal a preset check that preset.
    change(from, '2026-09-26')
    await element.updateComplete
    expect(radio().value).toBe('0')
    change(radio(), 'all')
    await element.updateComplete
    expect(sent.at(-1)).toEqual({ bijgewerkt: { from: null, to: null } })
  })

  it('keeps the date fields there in rest and after a choice', async () => {
    const { element } = await mount([UPDATED])
    expect(group(element, 'bijgewerkt').querySelectorAll('lintje-date-input')).toHaveLength(2)
    change(group(element, 'bijgewerkt').querySelector('lintje-radio-group')!, '0')
    await element.updateComplete
    const fields = group(element, 'bijgewerkt').querySelectorAll('lintje-date-input')
    expect(fields).toHaveLength(2)
    // A preset fills no field: they belong to a period of the reader's own.
    expect(Array.from(fields, (field) => field.value ?? null)).toEqual([null, null])
  })
})

describe("lintje-filter-column: the host's answer", () => {
  it("keeps the reader's choice until the host answers with other filters, as the bar does", async () => {
    const { element } = await mount([KIND], {}, false)
    change(group(element, 'soort').querySelector('lintje-checkbox-group')!, ['ai'])
    await element.updateComplete
    // The same filters again are no answer: a rerun before the host has heard the change.
    element.data = { ...element.data!, count: '12 producten' }
    await element.updateComplete
    expect(root(element).querySelector('.lintje-filter-column__chip-text')?.textContent).toBe(
      'Soort: AI-diensten',
    )
    // Another value is the answer, also when the host refuses the choice.
    element.data = {
      ...element.data!,
      filters: [{ ...KIND, value: ['data'] }],
    }
    await element.updateComplete
    expect(root(element).querySelector('.lintje-filter-column__chip-text')?.textContent).toBe(
      'Soort: Dataproducten',
    )
  })
})

describe('lintje-filter-column: the long list', () => {
  const rows = (element: LintjeFilterColumn) =>
    group(element, 'eigenaar').querySelector('lintje-checkbox-group')
  const labels = (element: LintjeFilterColumn) =>
    Array.from(
      rows(element)?.renderRoot.querySelectorAll('lintje-checkbox') ?? [],
      (row) => row.label,
    )
  const drawn = async (element: LintjeFilterColumn) => {
    await element.updateComplete
    await rows(element)?.updateComplete
  }
  const search = async (element: LintjeFilterColumn, text: string) => {
    change(group(element, 'eigenaar').querySelector('lintje-text-input')!, text)
    await drawn(element)
  }

  it('shows five rows behind a search field, the largest first', async () => {
    const { element } = await mount([OWNER])
    const field = group(element, 'eigenaar').querySelector('lintje-text-input')!
    expect(field).toMatchObject({
      hideLabel: true,
      label: 'Zoek in eigenaar',
      placeholder: 'Zoek in eigenaar',
    })
    // One line per name in the column, so the five rows keep their height.
    expect(rows(element)).toMatchObject({ hideLabel: true, label: 'Eigenaar', truncate: true })
    expect(labels(element)).toEqual([
      'Team Loketten',
      'Team Vastgoed',
      'Team HR-informatie',
      'Team Financiën',
      'Team Dataplatform',
    ])
  })

  it('searches all options', async () => {
    const { element } = await mount([OWNER])
    await search(element, 'dire')
    expect(labels(element)).toEqual(['Directie Toezicht'])
  })

  it('says so inside the room when nothing matches', async () => {
    const { element } = await mount([OWNER])
    await search(element, 'xyz')
    expect(rows(element)).toBeNull()
    expect(
      group(element, 'eigenaar').querySelector('.lintje-filter-column__rows')?.textContent,
    ).toContain('Geen resultaten voor “xyz”')
  })

  const more = (element: LintjeFilterColumn) =>
    rows(element)!.renderRoot.querySelector<HTMLElement>('.lintje-checkbox-group__more')
  const press = async (element: LintjeFilterColumn) => {
    more(element)!.click()
    await drawn(element)
  }

  it('folds on typing and counts the matches only', async () => {
    const { element } = await mount([OWNER])
    const teams = OWNERS.filter((label) => label.toLowerCase().includes('team')).length
    await press(element)
    expect(labels(element)).toHaveLength(OWNERS.length)
    await search(element, 'team')
    expect(labels(element)).toHaveLength(5)
    expect(more(element)!.textContent).toContain(`Nog ${teams - 5} tonen`)
    await search(element, 'dire')
    expect(more(element)).toBeNull()
    await search(element, '')
    expect(labels(element)).toHaveLength(5)
  })

  it('shows as many rows as `max-items` says, in every list of checkboxes', async () => {
    const children = Array.from({ length: 4 }, (_, index) => ({
      value: `k${index}`,
      label: `Kind ${index}`,
    }))
    const tree: FilterDefinition = {
      key: 'indeling',
      label: 'Indeling',
      kind: 'tree',
      value: [],
      default: [],
      options: [{ value: 'p', label: 'Directie', children }],
    }
    const { element } = await mount([OWNER, tree])
    const inTree = () =>
      group(element, 'indeling')
        .querySelector('lintje-checkbox-group')!
        .renderRoot.querySelectorAll('lintje-checkbox').length
    expect(inTree()).toBe(5)
    element.setAttribute('max-items', '3')
    await drawn(element)
    expect(labels(element)).toHaveLength(3)
    expect(more(element)!.textContent).toContain(`Nog ${OWNERS.length - 3} tonen`)
    expect(inTree()).toBe(4)
    await search(element, 'team')
    expect(labels(element)).toHaveLength(3)
  })

  it('stays open when the host answers with other counts or options', async () => {
    const { element } = await mount([OWNER])
    await press(element)
    element.data = { filters: [{ ...OWNER, value: ['o0'], options: OWNER.options!.slice(0, 7) }] }
    await drawn(element)
    expect(labels(element)).toHaveLength(7)
  })

  it('opens the sheet with every list folded, and folds them when it is wiped', async () => {
    const { element } = await mount([OWNER])
    await phone(element)
    const open = async () => {
      root(element).querySelector<HTMLElement>('.lintje-filter-column__open')!.click()
      await drawn(element)
    }
    const sheet = root(element).querySelector('lintje-filter-sheet')!
    const inSheet = () => sheet.querySelector('lintje-checkbox-group')!
    const count = async () => {
      await inSheet().updateComplete
      return inSheet().renderRoot.querySelectorAll('lintje-checkbox').length
    }
    const unfold = () =>
      inSheet().renderRoot.querySelector<HTMLElement>('.lintje-checkbox-group__more')!.click()
    await open()
    unfold()
    expect(await count()).toBe(OWNERS.length)
    sheet.dispatchEvent(new CustomEvent('lintje-filters-reset'))
    await drawn(element)
    expect(await count()).toBe(5)
    unfold()
    expect(await count()).toBe(OWNERS.length)
    element.sheetOpen = false
    await drawn(element)
    await open()
    expect(await count()).toBe(5)
  })

  it('opens the sheet with a short list folded too', async () => {
    const short: FilterDefinition = {
      ...OWNER,
      options: OWNER.options!.slice(0, 5),
    }
    const { element } = await mount([short])
    element.maxItems = 2
    await phone(element)
    const sheet = root(element).querySelector('lintje-filter-sheet')!
    const inSheet = () => sheet.querySelector('lintje-checkbox-group')!.renderRoot
    root(element).querySelector<HTMLElement>('.lintje-filter-column__open')!.click()
    await drawn(element)
    inSheet().querySelector<HTMLElement>('.lintje-checkbox-group__more')!.click()
    await drawn(element)
    expect(inSheet().querySelectorAll('lintje-checkbox')).toHaveLength(5)
    sheet.dispatchEvent(new CustomEvent('lintje-filters-reset'))
    await drawn(element)
    expect(inSheet().querySelectorAll('lintje-checkbox')).toHaveLength(2)
  })

  it('keeps a checked option the search hides', async () => {
    const { element, sent } = await mount([{ ...OWNER, value: ['o0'] }])
    await search(element, 'team')
    toggle(rows(element)!, 'o7')
    expect(sent.at(-1)!.eigenaar).toEqual(['o0', 'o7'])
  })

  it('keeps a chosen value the options lack once, however often a row changes', async () => {
    const { element, sent } = await mount([{ ...OWNER, value: ['zz', 'o0'] }])
    for (const value of ['o1', 'o2', 'o3']) {
      toggle(rows(element)!, value)
      await element.updateComplete
    }
    expect(sent.at(-1)!.eigenaar).toEqual(['o0', 'o1', 'o2', 'o3', 'zz'])
  })
})

describe('lintje-filter-column: chips behind "+n"', () => {
  const chip = (width: number) => ({ width, fixed: false })
  const fixed = (width: number) => ({ width, fixed: true })
  // "Filters wissen" and the count stay; "+n" is 33.1 px; the gap is 8 px.
  const line = (...widths: number[]) => [...widths.map(chip), fixed(118), fixed(111.1)]

  it('hides only the chip that does not fit', () => {
    expect(chipsBehind(line(174.2, 170.3), 33.1, 8, 510)).toBe(1)
  })

  it('hides none when all fit', () => {
    expect(chipsBehind(line(100, 100), 33.1, 8, 510)).toBe(0)
  })

  it('hides two when one less is not enough', () => {
    expect(chipsBehind(line(174.2, 170.3, 60), 33.1, 8, 400)).toBe(2)
  })

  it('puts one chip wider than the line behind "+1"', () => {
    expect(chipsBehind(line(600), 33.1, 8, 510)).toBe(1)
  })
})

describe('lintje-filter-column: the line', () => {
  it('holds a chip per choice and the count, "Filters wissen" from two chips', async () => {
    const { element } = await mount([KIND, ACCESS], { count: '12 producten' })
    expect(chips(element)).toEqual([])
    const line = () => root(element).querySelector('.lintje-filter-column__line')!
    expect(line().querySelector('.lintje-filter-column__count')?.textContent).toBe('12 producten')
    expect(line().querySelector('.lintje-filter-column__clear')).toBeNull()
    change(group(element, 'soort').querySelector('lintje-checkbox-group')!, ['data'])
    await element.updateComplete
    expect(chips(element)).toEqual(['Soort: Dataproducten'])
    expect(line().querySelector('.lintje-filter-column__clear')).toBeNull()
    change(group(element, 'toegang').querySelector('lintje-radio-group')!, 'met')
    await element.updateComplete
    expect(chips(element)).toEqual(['Soort: Dataproducten', 'Toegang: Met toegang'])
    expect(line().querySelector('.lintje-filter-column__clear')).not.toBeNull()
    expect(
      line().querySelector('.lintje-filter-column__chip-clear')?.getAttribute('aria-label'),
    ).toBe('Soort: Dataproducten wissen')
  })

  it('removes a chip by committing the filter without that choice', async () => {
    const { element, sent } = await mount([
      { ...KIND, value: ['data', 'ai'] },
      { ...ACCESS, value: 'met' },
    ])
    const clears = () =>
      root(element).querySelectorAll<HTMLButtonElement>(
        '.lintje-filter-column__line .lintje-filter-column__chip-clear',
      )
    clears()[0].click()
    await element.updateComplete
    expect(sent.at(-1)).toEqual({ soort: ['ai'], toegang: 'met' })
    clears()[1].click()
    await element.updateComplete
    expect(sent.at(-1)).toEqual({ soort: ['ai'], toegang: '' })
    expect(chips(element)).toEqual(['Soort: AI-diensten'])
  })

  it('shows a choice it has not heard back about yet', async () => {
    const { element } = await mount([KIND], {}, false)
    change(group(element, 'soort').querySelector('lintje-checkbox-group')!, ['ai'])
    await element.updateComplete
    expect(chips(element)).toEqual(['Soort: AI-diensten'])
  })

  it('clears every filter with "Filters wissen"', async () => {
    const { element, sent } = await mount([
      { ...KIND, value: ['data'] },
      { ...ACCESS, value: 'met' },
      { ...FAVOURITE, value: true },
    ])
    expect(chips(element)).toEqual([
      'Soort: Dataproducten',
      'Toegang: Met toegang',
      'Alleen mijn favorieten',
    ])
    root(element).querySelector<HTMLElement>('.lintje-filter-column__clear')!.click()
    await element.updateComplete
    expect(sent.at(-1)).toEqual({ soort: [], toegang: '', favoriet: false })
    expect(chips(element)).toEqual([])
  })

  it('keeps "+n" laid out and out of reach while every chip fits', async () => {
    const { element } = await mount([{ ...KIND, value: ['data'] }])
    const more = root(element).querySelector<HTMLButtonElement>('.lintje-filter-column__more')!
    expect(more.classList.contains('is-spare')).toBe(true)
    expect(more.inert).toBe(true)
  })

  it('puts the last chips behind "+n", which opens their list', async () => {
    const { element } = await mount([{ ...KIND, value: ['data', 'ai', 'dash'] }])
    element.overflow = 2
    await element.updateComplete
    const more = root(element).querySelector<HTMLButtonElement>('.lintje-filter-column__more')!
    expect(more.getAttribute('aria-label')).toBe('+2, nog 2 filters')
    expect(more.textContent?.trim()).toBe('+2')
    const behind = root(element).querySelectorAll('.lintje-filter-column__line > .is-overflow')
    expect(Array.from(behind, (chip) => chip.textContent?.trim())).toEqual([
      'Soort: AI-diensten',
      'Soort: Dashboards',
    ])
    more.click()
    await element.updateComplete
    expect(more.getAttribute('aria-expanded')).toBe('true')
    const popover = root(element).querySelector('lintje-popover')!
    expect(popover.open).toBe(true)
    expect(popover.querySelector('ul')?.getAttribute('aria-label')).toBe('Nog 2 filters')
    const listed = popover.querySelectorAll('.lintje-filter-column__chip-text')
    expect(Array.from(listed, (chip) => chip.textContent)).toEqual([
      'Soort: AI-diensten',
      'Soort: Dashboards',
    ])
    popover.dispatchEvent(new CustomEvent('lintje-close', { detail: { reason: 'outside' } }))
    await element.updateComplete
    expect(popover.open).toBe(false)
  })
})

describe('lintje-filter-column: the count', () => {
  it('says the count when it changes, not when it first comes', async () => {
    const { element } = await mount([KIND], { count: '12 producten' })
    await frame()
    expect(status(element)).toBe('')
    element.data = { ...element.data!, count: '5 van 12 producten' }
    await element.updateComplete
    await frame()
    await element.updateComplete
    expect(status(element)).toBe('5 van 12 producten')
    expect(root(element).querySelector('.lintje-filter-column__count')?.textContent).toBe(
      '5 van 12 producten',
    )
  })

  it('keeps quiet about the same count again', async () => {
    const { element } = await mount([KIND], { count: '12 producten' })
    element.data = { ...element.data!, count: '12 producten' }
    await element.updateComplete
    await frame()
    expect(status(element)).toBe('')
  })
})

describe('lintje-filter-column: below 768 px', () => {
  it('draws no column, but a button with the number of choices and the count', async () => {
    const { element } = await mount([{ ...KIND, value: ['data'] }, ACCESS])
    await phone(element)
    expect(root(element).querySelector('.lintje-filter-column__filters')).toBeNull()
    expect(chips(element)).toEqual([])
    const open = root(element).querySelector('.lintje-filter-column__open')!
    expect(open.textContent?.replace(/\s+/g, '')).toBe('Filters1')
    expect(open.querySelector('.lintje-badge--count')?.textContent?.trim()).toBe('1')
    expect(open.getAttribute('accessible-name')).toBe('Filters, 1 keuze')
    expect(root(element).querySelector('.lintje-filter-column__count')?.textContent).toBe(
      '12 producten',
    )
  })

  it('keeps an open sheet draft while the host temporarily clears data', async () => {
    const { element } = await mount([KIND])
    const data = element.data
    await phone(element)
    root(element).querySelector<HTMLElement>('.lintje-filter-column__open')!.click()
    await element.updateComplete
    const groupInSheet = () =>
      root(element).querySelector('lintje-filter-sheet')!.querySelector('lintje-checkbox-group')
    change(groupInSheet()!, ['ai'])
    await element.updateComplete
    expect(element.draft).toEqual({ soort: ['ai'] })
    element.data = null
    await element.updateComplete
    expect(groupInSheet()).toBeNull()
    element.data = data
    await element.updateComplete
    expect(element.sheetOpen).toBe(true)
    expect(groupInSheet()?.value).toEqual(['ai'])
  })

  it('opens the sheet with a draft that commits on "Toepassen" only', async () => {
    const { element, sent } = await mount([KIND, ACCESS])
    await phone(element)
    root(element).querySelector<HTMLElement>('.lintje-filter-column__open')!.click()
    await element.updateComplete
    const sheet = root(element).querySelector('lintje-filter-sheet')!
    expect(sheet.open).toBe(true)
    expect(sheet.resetLabel).toBe('Wissen')
    expect(sheet.hint).toBe('')
    expect(sheet.resetDisabled).toBe(true)
    const kind = () =>
      sheet.querySelector<LintjeCheckboxGroup>(
        '.lintje-filter-column__group[data-key="soort"] lintje-checkbox-group',
      )!
    change(kind(), ['ai'])
    await element.updateComplete
    expect(sent).toHaveLength(0)
    expect(kind().selected).toEqual(['ai'])
    // The counts stay the committed ones while the draft changes.
    expect(kind().options?.[1].count).toBe(4)
    expect(sheet.resetDisabled).toBe(false)
    sheet.dispatchEvent(new CustomEvent('lintje-filters-apply'))
    await element.updateComplete
    expect(sent).toEqual([{ soort: ['ai'], toegang: '' }])
    expect(sheet.open).toBe(false)
  })

  it('lets the open sheet follow the host, save a choice not yet applied', async () => {
    const { element, sent } = await mount([KIND, ACCESS])
    await phone(element)
    root(element).querySelector<HTMLElement>('.lintje-filter-column__open')!.click()
    await element.updateComplete
    const sheet = root(element).querySelector('lintje-filter-sheet')!
    change(sheet.querySelector('lintje-checkbox-group')!, ['ai'])
    await element.updateComplete
    element.data = { ...element.data!, filters: [KIND, { ...ACCESS, value: 'met' }] }
    await element.updateComplete
    expect(element.draft).toEqual({ soort: ['ai'], toegang: 'met' })
    sheet.dispatchEvent(new CustomEvent('lintje-filters-apply'))
    expect(sent).toEqual([{ soort: ['ai'], toegang: 'met' }])
  })

  it('drops the open dates of a period the host takes away under the sheet', async () => {
    const value = { from: '2026-09-19', to: '2026-10-02' }
    const { element, sent } = await mount([{ ...UPDATED, value }])
    await phone(element)
    root(element).querySelector<HTMLElement>('.lintje-filter-column__open')!.click()
    await element.updateComplete
    const sheet = root(element).querySelector('lintje-filter-sheet')!
    const shown = () => ({
      choice: sheet.querySelector('lintje-radio-group')!.value,
      dates: Array.from(sheet.querySelectorAll('lintje-date-input'), (field) => field.value),
    })
    change(sheet.querySelector('lintje-radio-group')!, 'own')
    await element.updateComplete
    expect(shown()).toEqual({ choice: 'own', dates: [value.from, value.to] })
    element.data = {
      ...element.data!,
      filters: [{ ...UPDATED, value: { from: null, to: null } }],
    }
    await element.updateComplete
    expect(shown().choice).toBe('all')
    expect(shown().dates.filter(Boolean)).toEqual([])
    sheet.dispatchEvent(new CustomEvent('lintje-filters-apply'))
    expect(sent).toEqual([])
  })

  it("lets a long list's names wrap in the sheet, which scrolls", async () => {
    const { element } = await mount([OWNER])
    await phone(element)
    root(element).querySelector<HTMLElement>('.lintje-filter-column__open')!.click()
    await element.updateComplete
    const rows = root(element)
      .querySelector('lintje-filter-sheet')!
      .querySelector<LintjeCheckboxGroup>('lintje-checkbox-group')!
    expect(rows.truncate).toBe(false)
  })

  it('sets the draft back with "Wissen" and drops it when the sheet closes', async () => {
    const { element, sent } = await mount([{ ...KIND, value: ['data'] }, ACCESS])
    await phone(element)
    root(element).querySelector<HTMLElement>('.lintje-filter-column__open')!.click()
    await element.updateComplete
    const sheet = root(element).querySelector('lintje-filter-sheet')!
    sheet.dispatchEvent(new CustomEvent('lintje-filters-reset'))
    await element.updateComplete
    expect(element.draft).toEqual({ soort: [], toegang: '' })
    sheet.dispatchEvent(new CustomEvent('lintje-close'))
    await element.updateComplete
    expect(sheet.open).toBe(false)
    expect(sent).toHaveLength(0)
    root(element).querySelector<HTMLElement>('.lintje-filter-column__open')!.click()
    await element.updateComplete
    expect(element.draft).toEqual({ soort: ['data'], toegang: '' })
  })
})

describe("lintje-filter-column: a period of the reader's own", () => {
  const OWN = { from: '2026-09-01', to: '2026-09-30' }
  const parts = (element: LintjeFilterColumn) => {
    const period = group(element, 'bijgewerkt')
    const [from, to] = Array.from(period.querySelectorAll('lintje-date-input'))
    return { radio: period.querySelector('lintje-radio-group')!, from: from!, to: to! }
  }

  it('names the two date fields by their filter', async () => {
    const { element } = await mount([UPDATED])
    const dates = group(element, 'bijgewerkt').querySelector('[role="group"]')!
    expect(dates.getAttribute('aria-label')).toBe('Bijgewerkt, eigen periode')
    expect(dates.querySelectorAll('lintje-date-input')).toHaveLength(2)
  })

  it('drops a period half typed when the host sets another value', async () => {
    const { element } = await mount([UPDATED])
    change(parts(element).radio, 'own')
    change(parts(element).from, '2026-09-01')
    await element.updateComplete
    expect(parts(element).radio.value).toBe('own')
    // Back in the browser: the host sets the value from the URL.
    element.data = {
      ...element.data!,
      filters: [{ ...UPDATED, value: { from: '2026-09-26', to: '2026-10-02' } }],
    }
    await element.updateComplete
    expect(parts(element).radio.value).toBe('0')
    expect(parts(element).from.value ?? null).toBeNull()
  })

  it('drops a period half typed with "Filters wissen" and with its chip', async () => {
    const { element } = await mount([
      { ...KIND, value: ['data'] },
      { ...UPDATED, value: { from: '2026-09-26', to: '2026-10-02' } },
    ])
    change(parts(element).radio, 'own')
    await element.updateComplete
    root(element).querySelector<HTMLElement>('.lintje-filter-column__clear')!.click()
    await element.updateComplete
    expect(parts(element).radio.value).toBe('all')
    expect(parts(element).from.value ?? null).toBeNull()

    const again = await mount([{ ...UPDATED, value: { from: '2026-09-26', to: '2026-10-02' } }])
    change(parts(again.element).radio, 'own')
    await again.element.updateComplete
    root(again.element)
      .querySelector<HTMLElement>('.lintje-filter-column__line .lintje-filter-column__chip-clear')!
      .click()
    await again.element.updateComplete
    expect(parts(again.element).radio.value).toBe('all')
  })

  it('stops filtering by a period once a date is emptied', async () => {
    const { element, sent } = await mount([{ ...UPDATED, value: OWN }])
    expect(parts(element).radio.value).toBe('own')
    change(parts(element).to, null)
    await element.updateComplete
    expect(sent.at(-1)).toEqual({ bijgewerkt: { from: null, to: null } })
    // The one date stays, for the reader to finish.
    expect(parts(element).radio.value).toBe('own')
    expect(parts(element).from.value).toBe('2026-09-01')
    change(parts(element).from, null)
    await element.updateComplete
    expect(sent).toHaveLength(1)
    expect(parts(element).radio.value).toBe('all')
  })

  it('bounds each date by the other and never commits a reversed period', async () => {
    const { element, sent } = await mount([UPDATED])
    change(parts(element).radio, 'own')
    change(parts(element).from, '2026-09-10')
    await element.updateComplete
    expect(parts(element).to.min).toBe('2026-09-10')
    change(parts(element).to, '2026-09-01')
    await element.updateComplete
    expect(sent).toEqual([])
    change(parts(element).to, '2026-09-20')
    await element.updateComplete
    expect(parts(element).from.max).toBe('2026-09-20')
    expect(sent).toEqual([{ bijgewerkt: { from: '2026-09-10', to: '2026-09-20' } }])
  })
})

describe('lintje-filter-column: what a host relies on', () => {
  it('sends nothing for a choice that changes nothing', async () => {
    const { element, sent } = await mount([UPDATED, ACCESS])
    change(group(element, 'bijgewerkt').querySelector('lintje-radio-group')!, 'all')
    change(group(element, 'toegang').querySelector('lintje-radio-group')!, '')
    await element.updateComplete
    expect(sent).toEqual([])
  })

  it('puts the focus on the first filter with focus(), on "Filters" below 768 px', async () => {
    const { element } = await mount([KIND, ACCESS])
    const first = group(element, 'soort').querySelector<HTMLElement>('lintje-checkbox-group')!
    const focused = vi.spyOn(first, 'focus')
    element.focus()
    expect(focused).toHaveBeenCalled()
    await phone(element)
    const open = root(element).querySelector<HTMLElement>('.lintje-filter-column__open')!
    const opened = vi.spyOn(open, 'focus')
    element.focus()
    expect(opened).toHaveBeenCalled()
  })

  it("puts the focus on a closed first group's name, not on its hidden control", async () => {
    const { element } = await mount([{ ...KIND, collapsed: true }, ACCESS])
    const name = group(element, 'soort').querySelector<HTMLElement>(
      '.lintje-filter-column__toggle',
    )!
    const focused = vi.spyOn(name, 'focus')
    element.focus()
    expect(focused).toHaveBeenCalled()
  })

  it('names "+1" in the singular, starting with what it shows', async () => {
    const { element } = await mount([{ ...KIND, value: ['data', 'ai'] }])
    element.overflow = 1
    await element.updateComplete
    const more = root(element).querySelector('.lintje-filter-column__more')!
    expect(more.getAttribute('aria-label')).toBe('+1, nog 1 filter')
  })

  it('observes the column once, and again after it is put back', async () => {
    const observe = vi.spyOn(ResizeObserver.prototype, 'observe')
    const { element } = await mount([KIND])
    const column = root(element).querySelector('.lintje-filter-column__filters')!
    const times = () => observe.mock.calls.filter(([target]) => target === column).length
    expect(times()).toBe(1)
    element.data = { ...element.data!, count: '3 producten' }
    await element.updateComplete
    expect(times()).toBe(1)
    element.remove()
    document.body.append(element)
    await element.updateComplete
    expect(times()).toBe(2)
    observe.mockRestore()
  })
})

describe('lintje-filter-column: the sheet closes', () => {
  it('on lintje-close from its sheet, not on one that bubbles from a control in it', async () => {
    const { element } = await mount([KIND, ACCESS])
    await phone(element)
    root(element).querySelector<HTMLElement>('.lintje-filter-column__open')!.click()
    await element.updateComplete
    const sheet = root(element).querySelector('lintje-filter-sheet')!
    expect(sheet.open).toBe(true)
    sheet.firstElementChild!.dispatchEvent(
      new CustomEvent('lintje-close', { detail: { reason: 'escape' }, bubbles: true }),
    )
    await element.updateComplete
    expect(sheet.open).toBe(true)
    sheet.dispatchEvent(
      new CustomEvent('lintje-close', { detail: { reason: 'button' }, bubbles: true }),
    )
    await element.updateComplete
    expect(sheet.open).toBe(false)
  })
})
