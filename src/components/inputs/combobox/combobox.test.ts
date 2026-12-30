/**
 * The combobox: the filter and the bold match (arithmetic), the keyboard that moves a
 * highlight while the focus stays in the field, the remote search, and the states every
 * input shares. Where the list stands is the popover's (`overlays/popover/`).
 */
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import './combobox'
import { filterOptions, type LintjeCombobox } from './combobox'
import type { FilterOption } from '../../../types'
import { loadIcon, putIcons } from '../../../icons/loader'

const LOCATIES: FilterOption[] = [
  { value: 'v1', label: 'Vergaderzaal 1' },
  { value: 'v2', label: 'Vergaderzaal 2' },
  { value: 'a1', label: 'Ontvangsthal 1' },
]

async function mount(props: Partial<LintjeCombobox> = {}): Promise<LintjeCombobox> {
  const element = document.createElement('lintje-combobox')
  element.label = 'Locatie'
  element.options = LOCATIES
  Object.assign(element, props)
  document.body.append(element)
  await element.updateComplete
  return element
}

const field = (element: LintjeCombobox): HTMLInputElement =>
  element.renderRoot.querySelector('input')!

const rows = (element: LintjeCombobox): string[] =>
  [...element.renderRoot.querySelectorAll('[role="option"]')].map(
    (row) => row.textContent?.replace(/\s+/g, ' ').trim() ?? '',
  )

async function type(element: LintjeCombobox, text: string): Promise<void> {
  field(element).value = text
  field(element).dispatchEvent(new Event('input', { bubbles: true }))
  await element.updateComplete
}

async function press(element: LintjeCombobox, key: string): Promise<void> {
  field(element).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
  await element.updateComplete
}

function listen(element: LintjeCombobox, name = 'lintje-values-change'): unknown[] {
  const seen: unknown[] = []
  element.addEventListener(name, (event) => seen.push((event as CustomEvent).detail))
  return seen
}

beforeEach(() => {
  document.body.innerHTML = ''
})

afterEach(() => {
  vi.useRealTimers()
})

describe('the arithmetic', () => {
  it('keeps the options whose label contains the text, case-insensitive', () => {
    expect(filterOptions(LOCATIES, 'AL 1').map((option) => option.value)).toEqual(['v1', 'a1'])
    expect(filterOptions(LOCATIES, '  ')).toBe(LOCATIES)
  })
})

describe('lintje-combobox', () => {
  it('is a combobox that controls a listbox once it opens', async () => {
    const element = await mount()
    const input = field(element)
    expect(input.getAttribute('role')).toBe('combobox')
    expect(input.getAttribute('aria-expanded')).toBe('false')
    expect(input.getAttribute('aria-autocomplete')).toBe('list')
    await type(element, 'vergader')
    expect(input.getAttribute('aria-expanded')).toBe('true')
    expect(input.getAttribute('aria-controls')).toBe('lintje-combobox-list')
    expect(rows(element)).toEqual(['Vergaderzaal 1', 'Vergaderzaal 2'])
    expect(element.renderRoot.querySelector('.lintje-combobox__match')?.textContent).toBe(
      'Vergader',
    )
    expect(element.renderRoot.querySelector('[role="status"]')?.textContent).toBe('2 resultaten')
  })

  it('moves the highlight with the arrows and chooses with Enter', async () => {
    const element = await mount({ name: 'p.locatie' })
    const seen = listen(element)
    await press(element, 'ArrowDown')
    expect(element.open).toBe(true)
    expect(field(element).getAttribute('aria-activedescendant')).toBe('lintje-combobox-option-0')
    await press(element, 'ArrowDown')
    await press(element, 'End')
    expect(field(element).getAttribute('aria-activedescendant')).toBe('lintje-combobox-option-2')
    await press(element, 'Home')
    await press(element, 'ArrowDown')
    await press(element, 'Enter')
    expect(seen).toEqual([{ 'p.locatie': 'v2' }])
    expect(element.value).toBe('v2')
    expect(element.open).toBe(false)
    expect(field(element).value).toBe('Vergaderzaal 2')
  })

  it('marks the chosen option as selected', async () => {
    const element = await mount({ value: 'a1' })
    await press(element, 'ArrowDown')
    const selected = element.renderRoot.querySelector('[aria-selected="true"]')!
    expect(selected.textContent?.trim()).toBe('Ontvangsthal 1')
    expect(field(element).getAttribute('aria-activedescendant')).toBe(selected.id)
  })

  it('puts the previous value back when the popover asks to close', async () => {
    const element = await mount({ value: 'v1', name: 'p.locatie' })
    const seen = listen(element)
    await type(element, 'ontv')
    element.renderRoot
      .querySelector('lintje-popover')!
      .dispatchEvent(new CustomEvent('lintje-close', { detail: { reason: 'escape' } }))
    await element.updateComplete
    expect(element.open).toBe(false)
    expect(field(element).value).toBe('Vergaderzaal 1')
    expect(seen).toEqual([])
  })

  it('says no results for the typed words by default', async () => {
    const element = await mount()
    await type(element, 'perron')
    expect(element.renderRoot.querySelector('.lintje-combobox__empty')?.textContent).toBe(
      'Geen resultaten voor “perron”',
    )
  })

  it('says so when nothing matches, instead of an empty list', async () => {
    const element = await mount({ emptyLabel: 'Geen locatie gevonden voor' })
    await type(element, 'perron')
    expect(rows(element)).toEqual([])
    expect(element.renderRoot.querySelector('.lintje-combobox__empty')?.textContent).toBe(
      'Geen locatie gevonden voor “perron”',
    )
  })

  it('commits null when the field is emptied and left', async () => {
    const element = await mount({ value: 'v1', name: 'p.locatie' })
    const seen = listen(element)
    await type(element, '')
    field(element).dispatchEvent(new Event('blur'))
    await element.updateComplete
    expect(seen).toEqual([{ 'p.locatie': null }])
    expect(element.value).toBeNull()
  })

  it.each(['Tab', 'Enter'])('chooses nothing on %s in an emptied field', async (key) => {
    const element = await mount({ value: 'v2', name: 'p.locatie' })
    const seen = listen(element)
    await type(element, '')
    expect(field(element).hasAttribute('aria-activedescendant')).toBe(false)
    await press(element, key)
    if (key === 'Tab') field(element).dispatchEvent(new Event('blur'))
    await element.updateComplete
    expect(seen).toEqual([{ 'p.locatie': null }])
    expect(element.value).toBeNull()
    expect(element.open).toBe(false)
    expect(field(element).value).toBe('')
  })

  it('still walks the whole list with the arrows in an emptied field', async () => {
    const element = await mount({ value: 'v2', name: 'p.locatie' })
    const seen = listen(element)
    await type(element, '')
    await press(element, 'ArrowDown')
    await press(element, 'Enter')
    expect(seen).toEqual([{ 'p.locatie': 'v1' }])
  })

  it('with remote asks the host 300 ms after the last keystroke, and waits for its answer', async () => {
    vi.useFakeTimers()
    const element = await mount({ remote: true, options: [], loadingLabel: 'Locaties ophalen' })
    const searches = listen(element, 'lintje-search')
    await type(element, 'ver')
    await type(element, 'vert')
    vi.advanceTimersByTime(299)
    expect(searches).toEqual([])
    vi.advanceTimersByTime(1)
    expect(searches).toEqual([{ query: 'vert' }])
    expect(element.renderRoot.querySelector('lintje-spinner')?.getAttribute('label')).toBe(
      'Locaties ophalen',
    )
    element.options = [{ value: 'x', label: 'Iets anders' }]
    await element.updateComplete
    expect(element.renderRoot.querySelector('lintje-spinner')).toBeNull()
    // The host's answer is the list: the element does not filter it again.
    expect(rows(element)).toEqual(['Iets anders'])
  })

  it('draws a label without the term whole and unmarked, beside one that has it', async () => {
    vi.useFakeTimers()
    const element = await mount({ remote: true, options: [] })
    await type(element, 'hal')
    vi.advanceTimersByTime(300)
    element.options = [
      { value: 'p', label: 'Perron' },
      { value: 'a1', label: 'Ontvangsthal 1' },
    ]
    await element.updateComplete
    expect(rows(element)).toEqual(['Perron', 'Ontvangsthal 1'])
    const [perron, hal] = element.renderRoot.querySelectorAll('[role="option"]')
    expect(perron!.querySelector('strong')).toBeNull()
    expect(hal!.querySelector('strong')?.textContent).toBe('hal')
  })

  it('draws the error with its glyph and points at it', async () => {
    const element = await mount({ error: 'Kies een locatie', hint: 'Waar het gebeurde' })
    const message = element.renderRoot.querySelector('.lintje-field__error')!
    expect(message.querySelector('svg')).not.toBeNull()
    expect(field(element).getAttribute('aria-describedby')).toBe(message.id)
    expect(field(element).getAttribute('aria-invalid')).toBe('true')
  })

  it('leaves the tab order and stays closed when disabled', async () => {
    const element = await mount({ disabled: true, name: 'p.locatie' })
    const seen = listen(element)
    expect(field(element).disabled).toBe(true)
    element.open = true
    await element.updateComplete
    expect(element.open).toBe(false)
    ;(element as unknown as { commit(value: unknown): void }).commit('v1')
    expect(seen).toEqual([])
  })

  it('says nothing to the host without a name', async () => {
    const element = await mount()
    const seen = listen(element)
    const heard = listen(element, 'lintje-change')
    await press(element, 'ArrowDown')
    await press(element, 'Enter')
    expect(seen).toEqual([])
    expect(heard).toEqual([{ value: 'v1' }])
  })
})

describe('the option the keys stand on', () => {
  it('draws the focus ring inside the row, beside the fill of a hover', () => {
    // Read from disk: vitest does not run the CSS pipeline, so an `?inline` import is empty.
    const css = readFileSync('src/components/inputs/combobox/combobox.css', 'utf8')
    expect(css).toMatch(
      /__option\.is-active \{\s*outline: var\(--focus-width\) solid var\(--lintje-focus, var\(--color-focus\)\);\s*outline-offset: var\(--focus-inset\);/,
    )
  })
})

describe('an icon before the label', () => {
  const PEOPLE: FilterOption[] = [
    { value: 'p:1', label: 'J. Jansen (1989)', icon: 'test-persoon' },
    {
      value: 'p:2',
      label: 'J. Jansen, Directie Uitvoering en Ondersteuning, standplaats Den Haag (1975)',
      icon: 'test-persoon',
      description: 'Beleidsmedewerker',
      count: 3,
    },
    { value: 'o:1', label: 'Jansen & Zn.', icon: 'test-bestaat-niet' },
    { value: 'x', label: 'Jansen zonder icoon' },
  ]

  beforeEach(async () => {
    putIcons([
      ['test-persoon', { viewBox: '0 0 24 24', attributes: {}, body: '<path d="M0 0h24v24H0z"/>' }],
    ])
    vi.stubGlobal('fetch', async () => ({ ok: false, status: 404, text: async () => '' }))
    await loadIcon('test-bestaat-niet')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  const options = (element: LintjeCombobox): HTMLElement[] => [
    ...element.renderRoot.querySelectorAll<HTMLElement>('[role="option"]'),
  ]

  it('draws it hidden from a reader, before a short and a long label', async () => {
    const element = await mount({ options: PEOPLE })
    await press(element, 'ArrowDown')
    const [short, long] = options(element)
    for (const row of [short!, long!]) {
      const svg = row.querySelector('.lintje-combobox__icon svg')!
      expect(svg.getAttribute('aria-hidden')).toBe('true')
      expect(svg.getAttribute('width')).toBe('16')
      expect(svg.getAttribute('fill')).toBe('currentColor')
      expect(row.querySelector('.lintje-combobox__label')).not.toBeNull()
    }
    expect(rows(element)).toEqual(PEOPLE.map((option) => option.label))
  })

  it('draws nothing for a name without a file, and no box without an icon', async () => {
    const element = await mount({ options: PEOPLE })
    await press(element, 'ArrowDown')
    const [, , unknown, plain] = options(element)
    expect(unknown!.querySelector('.lintje-combobox__icon')!.children).toHaveLength(0)
    expect(plain!.querySelector('.lintje-combobox__icon')).toBeNull()
    expect(plain!.classList.contains('has-icon')).toBe(false)
    expect(plain!.textContent?.trim()).toBe('Jansen zonder icoon')
  })

  it('searches the label only: an icon name finds nothing', async () => {
    const element = await mount({ options: PEOPLE })
    await type(element, 'persoon')
    expect(rows(element)).toEqual([])
    await type(element, 'jansen (')
    expect(rows(element)).toEqual(['J. Jansen (1989)'])
    expect(options(element)[0]!.querySelector('.lintje-combobox__match')?.textContent).toBe(
      'Jansen (',
    )
  })

  it('still moves the highlight with the keys and chooses with a click', async () => {
    const element = await mount({ options: PEOPLE, value: 'p:2', name: 'persoon' })
    const seen = listen(element)
    await press(element, 'ArrowDown')
    expect(options(element)[1]!.classList.contains('is-selected')).toBe(true)
    expect(options(element)[1]!.classList.contains('is-active')).toBe(true)
    await press(element, 'ArrowUp')
    expect(options(element)[0]!.classList.contains('is-active')).toBe(true)
    options(element)[3]!.click()
    await element.updateComplete
    expect(seen).toEqual([{ persoon: 'x' }])
    expect(field(element).value).toBe('Jansen zonder icoon')
  })

  it('leaves the busy row and the empty row of a remote search as they are', async () => {
    vi.useFakeTimers()
    const element = await mount({ remote: true, options: [], emptyLabel: 'Niemand gevonden voor' })
    await type(element, 'jan')
    expect(
      element.renderRoot.querySelector('.lintje-combobox__status lintje-spinner'),
    ).not.toBeNull()
    vi.advanceTimersByTime(300)
    element.options = []
    await element.updateComplete
    expect(element.renderRoot.querySelector('.lintje-combobox__empty')?.textContent).toBe(
      'Niemand gevonden voor “jan”',
    )
    element.options = PEOPLE
    await element.updateComplete
    expect(element.renderRoot.querySelectorAll('.lintje-combobox__icon svg')).toHaveLength(2)
  })

  const chosenIcon = (element: LintjeCombobox): Element | null =>
    element.renderRoot.querySelector('.lintje-combobox__icon--chosen svg')
  const steppedIn = (element: LintjeCombobox): boolean =>
    field(element).classList.contains('has-icon')

  it('draws the chosen one in the field, hidden from a reader', async () => {
    const element = await mount({ options: PEOPLE, value: 'p:1' })
    expect(chosenIcon(element)?.closest('[aria-hidden="true"]')).not.toBeNull()
    expect(steppedIn(element)).toBe(true)
    expect(field(element).value).toBe('J. Jansen (1989)')
  })

  it('draws none in an empty field, for an option without one, or for a name without a file', async () => {
    const element = await mount({ options: PEOPLE })
    for (const value of [null, 'x', 'o:1', 'onbekend']) {
      element.value = value
      await element.updateComplete
      expect(chosenIcon(element)).toBeNull()
      expect(steppedIn(element)).toBe(false)
    }
  })

  it('takes it away while the reader types, and puts it back with the previous value', async () => {
    const element = await mount({ options: PEOPLE, value: 'p:1' })
    await type(element, 'perron')
    expect(chosenIcon(element)).toBeNull()
    expect(steppedIn(element)).toBe(false)
    await press(element, 'Escape')
    expect(field(element).value).toBe('J. Jansen (1989)')
    expect(chosenIcon(element)).not.toBeNull()
  })

  it('leaves with the value when the field is emptied', async () => {
    const element = await mount({ options: PEOPLE, value: 'p:1' })
    await type(element, '')
    field(element).dispatchEvent(new Event('blur'))
    await element.updateComplete
    expect(element.value).toBeNull()
    expect(chosenIcon(element)).toBeNull()
  })

  it('keeps the icon and label of the value when a search replaces the options', async () => {
    const element = await mount({ remote: true, options: PEOPLE, value: 'p:1' })
    element.options = [{ value: 'y', label: 'Iemand anders' }]
    await element.updateComplete
    expect(field(element).value).toBe('J. Jansen (1989)')
    expect(chosenIcon(element)).not.toBeNull()
    // Another value is not the remembered option: its icon and its label go together.
    element.value = 'z'
    await element.updateComplete
    expect(field(element).value).toBe('z')
    expect(chosenIcon(element)).toBeNull()
    // The host clears the value and puts it back, as an undo does.
    element.value = null
    await element.updateComplete
    element.value = 'p:1'
    await element.updateComplete
    expect(field(element).value).toBe('J. Jansen (1989)')
    expect(chosenIcon(element)).not.toBeNull()
  })
})

describe('the arrow box', () => {
  it('draws one box with the chevron after the field, hidden from a reader', async () => {
    const element = await mount()
    const boxes = element.renderRoot.querySelectorAll('.lintje-combobox__box')
    expect(boxes).toHaveLength(1)
    expect(boxes[0].getAttribute('aria-hidden')).toBe('true')
    expect(boxes[0].querySelector('svg, .lintje-icon')).not.toBeNull()
    expect(boxes[0].previousElementSibling).toBe(field(element))
  })
  it('turns the chevron up while open, as a trailing chevron does', async () => {
    const element = await mount()
    const turned = (): Element | null =>
      element.renderRoot.querySelector('.lintje-combobox__box .lintje-icon--rotate-180')
    expect(turned()).toBeNull()
    element.open = true
    await element.updateComplete
    expect(turned()).not.toBeNull()
    element.open = false
    await element.updateComplete
    expect(turned()).toBeNull()
  })
})

describe('the answer of a remote search', () => {
  it('starts at its first row, so Enter takes it', async () => {
    const element = await mount({ remote: true, options: [] })
    const input = element.shadowRoot!.querySelector('input')!
    input.focus()
    input.value = 'an'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await element.updateComplete
    element.options = LOCATIES
    await element.updateComplete
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
    )
    expect(element.value).toBe(LOCATIES[0].value)
  })
})
