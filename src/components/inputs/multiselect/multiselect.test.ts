/**
 * What the multi-select's popover shows: a row per option, a row per option that
 * carries no label of its own, and the message that says the search found
 * nothing. Where the popover stands is geometry and is checked in headless
 * Chrome, but *that* it draws its rows is arithmetic
 * and belongs here.
 */
import { readFileSync } from 'node:fs'
import { resolve as resolvePath } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import './multiselect'
import type { LintjeMultiselect } from './multiselect'
import type { LintjePopover } from '../../overlays/popover/popover'
import type { LintjeTextInput } from '../text-input/text-input'
import { deepActiveElement } from '../../../core/focus'
import type { FilterOption } from '../../../types'
import { loadIcon, putIcons } from '../../../icons/loader'

const options: FilterOption[] = [
  { value: 'laag', label: 'laag' },
  { value: 'gemiddeld', label: 'gemiddeld' },
  { value: 'hoog', label: 'hoog' },
]

async function mount(given: FilterOption[] = options): Promise<LintjeMultiselect> {
  const element = document.createElement('lintje-multiselect') as LintjeMultiselect
  element.label = 'Ernst'
  element.options = given
  document.body.append(element)
  await element.updateComplete
  element.open = true
  await settle(element)
  return element
}

/** Waits for the element, its popover and the search in it to draw, and for the focus to move. */
async function settle(element: LintjeMultiselect): Promise<void> {
  await element.updateComplete
  await element.renderRoot.querySelector<LitLike>('lintje-popover')?.updateComplete
  await element.renderRoot.querySelector<LitLike>('lintje-text-input')?.updateComplete
  await new Promise((resolve) => setTimeout(resolve))
}

type LitLike = HTMLElement & { updateComplete: Promise<unknown> }

const rows = (element: LintjeMultiselect): string[] =>
  [...element.renderRoot.querySelectorAll('lintje-checkbox')].map(
    (row) => row.getAttribute('label') ?? '',
  )

beforeEach(() => {
  document.body.innerHTML = ''
})

// Read from disk, not imported: vitest does not run the CSS pipeline, so an
// `?inline` import comes back empty.
const multiselectCss = readFileSync(
  resolvePath('src/components/inputs/multiselect/multiselect.css'),
  'utf8',
).replace(/\/\*[\s\S]*?\*\//g, '')

describe('lintje-multiselect popover', () => {
  it('names its option rows by a class, not by their tag (rule 24)', async () => {
    const element = await mount()
    const checkboxes = [...element.renderRoot.querySelectorAll('lintje-checkbox')]
    expect(checkboxes.length).toBeGreaterThan(0)
    for (const row of checkboxes) {
      expect(row.classList.contains('lintje-multiselect__option')).toBe(true)
    }
    expect(multiselectCss).not.toContain('lintje-checkbox')
    expect(multiselectCss).toMatch(
      /\.lintje-multiselect__option\s*\{\s*--h-target: var\(--h-option\)/,
    )
  })

  it('leaves the box of a chip to the shared chip', () => {
    const own = /\.lintje-multiselect__chip\s*\{([^}]*)\}/.exec(multiselectCss)![1]
    expect(own).not.toMatch(/padding|background|border/)
  })

  it('draws a chip and its cross as the shared ones', async () => {
    const element = await mount()
    element.value = ['laag']
    await element.updateComplete
    const chip = element.renderRoot.querySelector('.lintje-multiselect__chip')!
    expect(chip.classList.contains('lintje-chip')).toBe(true)
    expect(
      chip.querySelector('.lintje-chip__clear svg, .lintje-chip__clear .lintje-icon'),
    ).not.toBeNull()
  })

  it('draws a row for every option, under the select-all row', async () => {
    const element = await mount()
    expect(rows(element)).toEqual(['Alles selecteren', 'laag', 'gemiddeld', 'hoog'])
    expect(element.renderRoot.querySelector('.lintje-multiselect__no-results')).toBeNull()
  })

  it('falls back to the value where an option carries no label', async () => {
    const element = await mount([{ value: 'laag' } as FilterOption])
    expect(rows(element)).toEqual(['Alles selecteren', 'laag'])
  })

  it('keeps the rows the query matches', async () => {
    const element = await mount()
    element.query = 'ho'
    await element.updateComplete
    expect(rows(element)).toEqual(['Alles selecteren', 'hoog'])
  })

  it('says so when the query matches nothing', async () => {
    const element = await mount()
    element.query = 'asdf'
    await element.updateComplete
    expect(rows(element)).toEqual(['Alles selecteren'])
    const message = element.renderRoot.querySelector('.lintje-multiselect__no-results')
    expect(message?.textContent).toContain('asdf')
    expect(message?.textContent?.trim()).toBe('Geen resultaten voor “asdf”')
  })

  it('stands in lintje-popover under the field, at least as wide as the field', async () => {
    const element = await mount()
    const popover = element.renderRoot.querySelector<LintjePopover>('lintje-popover')!
    expect(popover.open).toBe(true)
    expect(popover.matchWidth).toBe(true)
    expect(popover.previousElementSibling).toBe(trigger(element))
    expect(popover.querySelector('.lintje-multiselect__popover')).not.toBeNull()
  })

  it('keeps its column inside the room the popover has, with a list of seven rows at most', () => {
    expect(multiselectCss).toContain('max-height: calc(var(--lintje-popover-space) - 2px)')
    expect(multiselectCss).toContain('max-height: calc(7 * var(--h-option) + var(--space-2))')
    expect(multiselectCss).not.toMatch(/z-index|position: fixed|260px/)
  })

  it('shows the number of options beside select-all, not in its label', async () => {
    const element = await mount()
    const all = element.renderRoot.querySelector<HTMLElement & { count?: number }>(
      'lintje-checkbox',
    )!
    expect(all.getAttribute('label')).toBe('Alles selecteren')
    expect(all.count).toBe(3)
    const option = element.renderRoot.querySelectorAll<HTMLElement & { count?: number }>(
      'lintje-checkbox',
    )[1]!
    expect(option.count).toBeUndefined()
  })
})

const trigger = (element: LintjeMultiselect): HTMLButtonElement =>
  element.renderRoot.querySelector<HTMLButtonElement>('.lintje-multiselect__field')!
const searchField = (element: LintjeMultiselect): LintjeTextInput =>
  element.renderRoot.querySelector<LintjeTextInput>('.lintje-multiselect__search-input')!
const search = (element: LintjeMultiselect): HTMLInputElement =>
  searchField(element).renderRoot.querySelector<HTMLInputElement>('input')!
/** Types into the search as a reader does: the field's own input, then its `input` event. */
async function type(element: LintjeMultiselect, text: string): Promise<void> {
  search(element).value = text
  search(element).dispatchEvent(new Event('input', { bubbles: true, composed: true }))
  await settle(element)
}
/** Escape where the focus is, down and up, as a key press goes. */
function escape(): void {
  for (const kind of ['keydown', 'keyup']) {
    ;(deepActiveElement() ?? document.body).dispatchEvent(
      new KeyboardEvent(kind, { key: 'Escape', bubbles: true, composed: true }),
    )
  }
}
const status = (element: LintjeMultiselect): string =>
  element.renderRoot.querySelector('[role="status"]')?.textContent?.trim() ?? ''

describe('lintje-multiselect for a screen reader', () => {
  it('opens a named dialog, since the popover holds a search and buttons besides the rows', async () => {
    const element = await mount()
    expect(trigger(element).getAttribute('aria-haspopup')).toBe('dialog')
    const popover = element.renderRoot.querySelector('.lintje-multiselect__popover')!
    expect(popover.getAttribute('role')).toBe('dialog')
    expect(popover.getAttribute('aria-label')).toBe('Ernst')
    expect(popover.hasAttribute('aria-multiselectable')).toBe(false)
  })

  it('names the field by its label, what it shows and the whole selection', async () => {
    const element = await mount()
    const [label, shown, value] = trigger(element).getAttribute('aria-labelledby')!.split(' ')
    expect(element.shadowRoot!.getElementById(label)?.textContent).toContain('Ernst')
    expect(element.shadowRoot!.getElementById(shown)?.closest('button')).toBe(trigger(element))
    expect(element.shadowRoot!.getElementById(value)?.textContent).toBe('niets geselecteerd')
    element.selected = ['laag', 'gemiddeld', 'hoog']
    await element.updateComplete
    expect(element.shadowRoot!.getElementById(value)?.textContent).toBe(
      '3 geselecteerd: laag, gemiddeld, hoog',
    )
  })

  it('names the count by its own id only where there is one, as its tooltip is hidden', async () => {
    const element = await mount()
    const ids = (): string[] => trigger(element).getAttribute('aria-labelledby')!.split(' ')
    const missing = (): string[] => ids().filter((id) => !element.shadowRoot!.getElementById(id))
    expect(missing()).toEqual([])
    element.value = ['laag', 'hoog']
    await element.updateComplete
    expect(missing()).toEqual([])
    const count = element.renderRoot.querySelector('.lintje-multiselect__overflow')!
    expect(ids()).toContain(count.id)
    expect(count.closest('[aria-hidden="true"]')).not.toBeNull()
    element.summary = '2 van 3'
    await element.updateComplete
    expect(missing()).toEqual([])
    expect(element.renderRoot.querySelector('lintje-tooltip')).toBeNull()
  })

  it('says the number of results, or that there is none, and the count after a choice', async () => {
    const element = await mount()
    expect(status(element)).toBe('')
    await type(element, 'ho')
    expect(status(element)).toBe('1 resultaat')
    await type(element, 'asdf')
    expect(status(element)).toBe('Geen resultaten voor “asdf”')
    const row = element.renderRoot.querySelector('lintje-checkbox')!
    row.dispatchEvent(new CustomEvent('lintje-change', { detail: { value: true } }))
    await element.updateComplete
    expect(status(element)).toBe('3 geselecteerd')
  })
})

describe('lintje-multiselect and the focus', () => {
  it('moves the focus to its search field when it opens', async () => {
    const element = await mount()
    expect(deepActiveElement()).toBe(search(element))
  })

  it('gives the focus back to the field on Escape', async () => {
    const element = await mount()
    escape()
    await settle(element)
    expect(element.open).toBe(false)
    expect(element.shadowRoot!.activeElement).toBe(trigger(element))
  })

  it('clears a typed search on the first Escape and closes on the second', async () => {
    const element = await mount()
    await type(element, 'ho')
    expect(rows(element)).toEqual(['Alles selecteren', 'hoog'])
    escape()
    await settle(element)
    expect(element.open).toBe(true)
    expect(element.query).toBe('')
    expect(rows(element)).toEqual(['Alles selecteren', 'laag', 'gemiddeld', 'hoog'])
    escape()
    await settle(element)
    expect(element.open).toBe(false)
  })

  it('brings every row back when the cross clears a search it never committed', async () => {
    const element = await mount()
    await type(element, 'ho')
    searchField(element)
      .renderRoot.querySelector<HTMLButtonElement>('.lintje-text-input__clear')!
      .click()
    await settle(element)
    expect(element.query).toBe('')
    expect(rows(element)).toEqual(['Alles selecteren', 'laag', 'gemiddeld', 'hoog'])
  })

  it('names its search after the field, as the filter column does', async () => {
    const element = await mount()
    expect(searchField(element).getAttribute('type')).toBe('search')
    expect(searchField(element).getAttribute('label')).toBe('Zoek in ernst')
    expect(searchField(element).getAttribute('placeholder')).toBe('Zoek in ernst')
  })

  it('closes when the focus lands outside, not when it moves inside, to its field or around it', async () => {
    const box = Object.assign(document.createElement('div'), { tabIndex: -1 })
    document.body.append(box)
    const element = await mount()
    box.append(element)
    element.open = true
    await settle(element)
    const outside = document.createElement('button')
    document.body.append(outside)
    trigger(element).focus()
    await settle(element)
    expect(element.open).toBe(true)
    element.renderRoot.querySelector<HTMLElement>('lintje-checkbox')!.focus()
    await settle(element)
    expect(element.open).toBe(true)
    // A press on an option's text, inside a focusable box such as the shell's main region.
    box.focus()
    await settle(element)
    expect(element.open).toBe(true)
    outside.focus()
    await settle(element)
    expect(element.open).toBe(false)
    expect(element.query).toBe('')
  })

  it('offers no select-all without options, and says there is nothing to choose', async () => {
    const element = await mount([])
    expect(rows(element)).toEqual([])
    expect(
      element.renderRoot.querySelector('.lintje-multiselect__no-results')?.textContent?.trim(),
    ).toBe('Geen waarden om te kiezen.')
  })

  it('ticks select-all only when every option is chosen, not a value outside them', async () => {
    const element = await mount()
    element.selected = ['laag', 'gemiddeld', 'elders']
    await element.updateComplete
    const all = element.renderRoot.querySelector('lintje-checkbox')!
    expect(all.hasAttribute('checked')).toBe(false)
    expect(all.hasAttribute('indeterminate')).toBe(true)
  })

  it('keeps a chosen value outside the options when select-all is ticked or unticked', async () => {
    const element = await mount()
    element.selected = ['laag', 'elders']
    const seen: string[][] = []
    element.addEventListener('lintje-change', (event) => {
      element.selected = (event as CustomEvent<{ value: string[] }>).detail.value
      seen.push(element.selected)
    })
    await element.updateComplete
    const all = (): HTMLElement => element.renderRoot.querySelector('lintje-checkbox')!
    all().dispatchEvent(new CustomEvent('lintje-change', { detail: { value: true } }))
    await element.updateComplete
    all().dispatchEvent(new CustomEvent('lintje-change', { detail: { value: false } }))
    expect(seen).toEqual([['laag', 'elders', 'gemiddeld', 'hoog'], ['elders']])
  })

  it('draws its chips from `value`, with `selected` as the old name', async () => {
    const element = await mount()
    element.value = ['laag', 'hoog']
    await settle(element)
    const chips = [...element.renderRoot.querySelectorAll('.lintje-multiselect__chip-label')]
    expect(chips.map((chip) => chip.textContent?.trim())).toEqual(['laag', 'hoog'])
    element.selected = ['gemiddeld']
    expect(element.value).toEqual(['gemiddeld'])
    expect(element.selected).toEqual(['gemiddeld'])
  })

  it('shows a chosen value outside the options as itself in its chip', async () => {
    const element = await mount()
    element.selected = ['laag', 'elders']
    await element.updateComplete
    const chips = [...element.renderRoot.querySelectorAll('.lintje-multiselect__chip-label')]
    expect(chips.map((chip) => chip.textContent?.trim())).toEqual(['laag', 'elders'])
    expect(trigger(element).title).toBe('laag, elders')
  })

  it('draws the cross of a chip as the icon, and none while turned off', async () => {
    const element = await mount()
    element.selected = ['laag']
    await element.updateComplete
    const cross = element.renderRoot.querySelector('.lintje-multiselect__chip-remove')!
    expect(cross.querySelector('svg, .lintje-icon')).not.toBeNull()
    expect(cross.textContent?.trim()).toBe('')
    element.disabled = true
    await element.updateComplete
    expect(element.renderRoot.querySelector('.lintje-multiselect__chip')).not.toBeNull()
    expect(element.renderRoot.querySelector('.lintje-multiselect__chip-remove')).toBeNull()
  })

  it('closes when it is turned off while open', async () => {
    const element = await mount()
    element.disabled = true
    await element.updateComplete
    expect(element.open).toBe(false)
    expect(element.renderRoot.querySelector('.lintje-multiselect__popover')).toBeNull()
  })

  it('stays open on a press on its own label', async () => {
    const element = await mount()
    element.renderRoot
      .querySelector('.lintje-label')!
      .dispatchEvent(new MouseEvent('mousedown', { bubbles: true, composed: true }))
    await settle(element)
    expect(element.open).toBe(true)
  })

  it('closes on a press outside without anything over the page, and forgets its search', async () => {
    const element = await mount()
    element.query = 'la'
    await element.updateComplete
    expect(element.renderRoot.querySelector('.lintje-multiselect__scrim')).toBeNull()
    document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, composed: true }))
    await settle(element)
    expect(element.open).toBe(false)
    expect(element.query).toBe('')
  })
})

describe('an icon before the label', () => {
  const PEOPLE: FilterOption[] = [
    { value: 'p:1', label: 'J. Jansen (1989)', icon: 'test-persoon' },
    {
      value: 'p:2',
      label: 'J. Jansen (1975)',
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

  const boxes = async (element: LintjeMultiselect) => {
    const all = [...element.renderRoot.querySelectorAll('lintje-checkbox')].slice(1)
    await Promise.all(all.map((box) => box.updateComplete))
    return all
  }

  it('hands the icon and the description to the row, hidden from a reader', async () => {
    const element = await mount(PEOPLE)
    const [short, described, unknown, plain] = await boxes(element)
    for (const row of [short!, described!]) {
      const svg = row.shadowRoot!.querySelector('.lintje-choice__icon svg')!
      expect(svg.getAttribute('aria-hidden')).toBe('true')
      expect(svg.getAttribute('width')).toBe('16')
    }
    expect(described!.getAttribute('hint')).toBe('Beleidsmedewerker')
    expect(unknown!.shadowRoot!.querySelector('.lintje-choice__icon')!.children).toHaveLength(0)
    expect(plain!.hasAttribute('icon')).toBe(false)
    expect(plain!.shadowRoot!.querySelector('.lintje-choice__icon')).toBeNull()
  })

  it('searches the label only: an icon name finds nothing', async () => {
    const element = await mount(PEOPLE)
    await type(element, 'persoon')
    expect(rows(element)).toEqual(['Alles selecteren'])
  })
})

describe('the arrow box', () => {
  const boxes = (element: LintjeMultiselect): Element[] => [
    ...trigger(element).querySelectorAll('.lintje-multiselect__box'),
  ]

  it('draws one box with the chevron last in the field, with chips, placeholder or summary', async () => {
    const element = await mount()
    element.open = false
    await element.updateComplete
    const check = (): void => {
      const found = boxes(element)
      expect(found).toHaveLength(1)
      expect(found[0].getAttribute('aria-hidden')).toBe('true')
      expect(found[0].querySelector('svg, .lintje-icon')).not.toBeNull()
      expect(trigger(element).lastElementChild).toBe(found[0])
    }
    check()
    element.selected = ['laag', 'hoog']
    await element.updateComplete
    check()
    element.summary = 'Twee gekozen'
    await element.updateComplete
    check()
    expect(trigger(element).querySelector('.lintje-multiselect__shown svg')).toBeNull()
  })
  it('turns the chevron up while open, as a trailing chevron does', async () => {
    const element = await mount()
    expect(boxes(element)[0].querySelector('.lintje-icon--rotate-180')).not.toBeNull()
    element.open = false
    await element.updateComplete
    expect(boxes(element)[0].querySelector('.lintje-icon--rotate-180')).toBeNull()
  })
})

describe('lintje-multiselect and the arrow keys', () => {
  async function closed(): Promise<LintjeMultiselect> {
    const element = await mount()
    element.open = false
    await settle(element)
    trigger(element).focus()
    return element
  }
  const press = (element: LintjeMultiselect, key: string, altKey = false): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', { key, altKey, bubbles: true, cancelable: true })
    trigger(element).dispatchEvent(event)
    return event
  }

  it.each([
    ['ArrowDown', false],
    ['ArrowDown', true],
    ['ArrowUp', false],
  ])('opens on %s (Alt: %s) and moves the focus to the search, as Enter does', async (key, alt) => {
    const element = await closed()
    expect(press(element, key, alt).defaultPrevented).toBe(true)
    await settle(element)
    expect(element.open).toBe(true)
    expect(deepActiveElement()).toBe(search(element))
  })

  it('does not toggle it shut while open', async () => {
    const element = await mount()
    expect(press(element, 'ArrowDown').defaultPrevented).toBe(false)
    await settle(element)
    expect(element.open).toBe(true)
  })

  it('does nothing when turned off, or on another key', async () => {
    const element = await closed()
    press(element, 'ArrowLeft')
    await settle(element)
    expect(element.open).toBe(false)
    element.disabled = true
    await element.updateComplete
    press(element, 'ArrowDown')
    await settle(element)
    expect(element.open).toBe(false)
  })
})

describe('the trigger', () => {
  it('names the popup while it is open, in its own root', async () => {
    const element = await mount()
    const id = trigger(element).getAttribute('aria-controls')!
    expect(element.shadowRoot!.getElementById(id)?.getAttribute('role')).toBe('dialog')
    element.open = false
    await settle(element)
    expect(trigger(element).hasAttribute('aria-controls')).toBe(false)
  })
})
