/**
 * The checkbox group: one value list in the order of its options, told once by the group and
 * never by its rows, posted under its name, and a group as a reader hears it.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import './checkbox-group'
import '../../forms/form/form'
import { LintjeCheckboxGroup } from './checkbox-group'
import type { LintjeCheckbox } from '../checkbox/checkbox'
import { formEntries, readControl, writeControl } from '../../shared/controls'
import type { FilterOption } from '../../../types'

const OPTIONS = [
  { value: 'id', label: 'Kopie van een identiteitsbewijs' },
  { value: 'loon', label: 'Loonstrook', description: 'Van de laatste maand' },
  { value: 'huur', label: 'Huurcontract' },
]

async function mount(props: Partial<LintjeCheckboxGroup> = {}): Promise<LintjeCheckboxGroup> {
  const element = document.createElement('lintje-checkbox-group') as LintjeCheckboxGroup
  Object.assign(element, { label: 'Bijlagen', options: OPTIONS }, props)
  document.body.append(element)
  await element.updateComplete
  return element
}

const rows = (element: LintjeCheckboxGroup): LintjeCheckbox[] => [
  ...element.renderRoot.querySelectorAll<LintjeCheckbox>('lintje-checkbox'),
]

async function press(element: LintjeCheckboxGroup, index: number): Promise<void> {
  const row = rows(element)[index]
  await row.updateComplete
  row.renderRoot.querySelector<HTMLInputElement>('input')!.click()
  await element.updateComplete
}

beforeEach(() => {
  document.body.innerHTML = ''
})

describe('lintje-checkbox-group', () => {
  it('draws a row per option, checked as `selected` says, with its description under it', async () => {
    const element = await mount({ selected: ['loon'] })
    expect(rows(element).map((row) => [row.label, row.checked, row.hint ?? null])).toEqual([
      ['Kopie van een identiteitsbewijs', false, null],
      ['Loonstrook', true, 'Van de laatste maand'],
      ['Huurcontract', false, null],
    ])
    expect(rows(element).every((row) => row.name === '')).toBe(true)
  })

  it('hands the icon to a row, a parent and a child; without one the row has none', async () => {
    const element = await mount({
      options: [
        {
          value: 'team',
          label: 'Team',
          icon: 'test-team',
          children: [{ value: 'lid', label: 'Lid', icon: 'test-lid' }],
        },
        { value: 'los', label: 'Los', icon: 'test-los' },
        { value: 'zonder', label: 'Zonder icoon' },
      ],
    })
    expect(rows(element).map((row) => row.getAttribute('icon'))).toEqual([
      'test-team',
      'test-lid',
      'test-los',
      null,
    ])
  })

  it('commits the checked values in the order of the options, once, from the group', async () => {
    const element = await mount({ name: 'bijlagen', selected: ['huur'] })
    const changes: unknown[] = []
    const values: unknown[] = []
    document.body.addEventListener('lintje-change', (event) =>
      changes.push((event as CustomEvent).detail),
    )
    document.body.addEventListener('lintje-values-change', (event) =>
      values.push((event as CustomEvent).detail),
    )
    await press(element, 0)
    expect(element.selected).toEqual(['id', 'huur'])
    expect(changes).toEqual([{ value: ['id', 'huur'] }])
    expect(values).toEqual([{ bijlagen: ['id', 'huur'] }])
    await press(element, 2)
    expect(changes.at(-1)).toEqual({ value: ['id'] })
  })

  it('keeps a value the options do not hold, after them', async () => {
    const element = await mount({ selected: ['ouder'] })
    await press(element, 1)
    expect(element.selected).toEqual(['loon', 'ouder'])
  })

  it('is a group named by its label, described and marked by its message', async () => {
    const element = await mount({ error: 'Kies minstens één bijlage.' })
    const group = element.renderRoot.querySelector('[role="group"]')!
    const label = element.renderRoot.querySelector('.lintje-label')!
    expect(group.getAttribute('aria-labelledby')).toBe(label.id)
    expect(group.getAttribute('aria-describedby')).toBe('lintje-input-error')
    expect(group.getAttribute('aria-invalid')).toBe('true')
  })

  it('says nothing for required: a group cannot carry aria-required', async () => {
    const element = await mount({ required: true })
    expect(element.hasAttribute('required')).toBe(true)
    expect(element.renderRoot.querySelector('[aria-required]')).toBeNull()
  })

  it('disables every row, and its label then focuses nothing', async () => {
    const element = await mount({ disabled: true })
    await Promise.all(rows(element).map((row) => row.updateComplete))
    const natives = rows(element).map((row) => row.renderRoot.querySelector('input')!)
    expect(natives.every((input) => input.disabled)).toBe(true)
    element.focus()
    expect(element.shadowRoot?.activeElement ?? null).toBeNull()
  })

  it('focuses its first row when its label is clicked', async () => {
    const element = await mount()
    await Promise.all(rows(element).map((row) => row.updateComplete))
    element.renderRoot
      .querySelector<HTMLElement>('.lintje-label')
      ?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    const first = rows(element)[0]
    expect(element.shadowRoot?.activeElement).toBe(first)
    expect(first.shadowRoot?.activeElement?.localName).toBe('input')
  })

  it('is read, written and posted as a list by a form', async () => {
    const element = await mount({ selected: ['id'] })
    expect(readControl(element)).toEqual(['id'])
    writeControl(element, ['loon', 'huur'])
    expect(element.selected).toEqual(['loon', 'huur'])
    writeControl(element, 'kapot')
    expect(element.selected).toEqual([])
    expect(formEntries('bijlagen', ['id', 'huur'])).toEqual([
      ['bijlagen', 'id'],
      ['bijlagen', 'huur'],
    ])
  })

  it('hands its values to lintje-form', async () => {
    const form = document.createElement('lintje-form')
    const element = document.createElement('lintje-checkbox-group') as LintjeCheckboxGroup
    Object.assign(element, { name: 'bijlagen', label: 'Bijlagen', options: OPTIONS })
    form.append(element)
    document.body.append(form)
    await form.updateComplete
    await element.updateComplete
    await press(element, 1)
    expect(form.collect().bijlagen).toEqual(['loon'])
  })
})

describe('lintje-checkbox-group, counts', () => {
  it('hands each option its count, and keeps null as no figure', async () => {
    const element = await mount({
      options: [
        { value: 'data', label: 'Dataproducten', count: 5 },
        { value: 'ai', label: 'AI-diensten', count: 0 },
        { value: 'dash', label: 'Dashboards', count: null },
        { value: 'api', label: 'API’s' },
      ],
    })
    expect(rows(element).map((row) => row.count)).toEqual([5, 0, null, undefined])
    await Promise.all(rows(element).map((row) => row.updateComplete))
    const drawn = rows(element).map(
      (row) => row.renderRoot.querySelector('.lintje-choice__count')?.textContent?.trim() ?? null,
    )
    expect(drawn).toEqual([', 5', ', 0', null, null])
  })
})

const TREE = [
  { value: 'vergunningen', label: 'Dienst Vergunningen', count: 1 },
  {
    value: 'bedrijfsvoering',
    label: 'Directie Bedrijfsvoering',
    count: 5,
    children: [
      { value: 'financien', label: 'Team Financiën', count: 1 },
      { value: 'hr', label: 'Team HR-informatie', count: 3 },
      { value: 'vastgoed', label: 'Team Vastgoed', count: 1 },
    ],
  },
]

const parentRow = (element: LintjeCheckboxGroup): LintjeCheckbox =>
  element.renderRoot.querySelector<LintjeCheckbox>('.lintje-checkbox-group__parent')!

async function settle(element: LintjeCheckboxGroup): Promise<void> {
  await element.updateComplete
  await Promise.all(rows(element).map((row) => row.updateComplete))
}

describe('lintje-checkbox-group, one level of children', () => {
  it('draws the children under their parent, in a group named after it', async () => {
    const element = await mount({ options: TREE })
    expect(rows(element).map((row) => row.label)).toEqual([
      'Dienst Vergunningen',
      'Directie Bedrijfsvoering',
      'Team Financiën',
      'Team HR-informatie',
      'Team Vastgoed',
    ])
    const group = element.renderRoot.querySelector('.lintje-checkbox-group__children')!
    expect(group.getAttribute('role')).toBe('group')
    expect(group.getAttribute('aria-label')).toBe('Directie Bedrijfsvoering')
    expect(group.previousElementSibling).toBe(parentRow(element))
    expect(group.querySelectorAll('lintje-checkbox')).toHaveLength(3)
  })

  it('shows the dash while only some children are checked, the tick when all are', async () => {
    const element = await mount({ options: TREE, selected: ['hr'] })
    await settle(element)
    const native = parentRow(element).renderRoot.querySelector('input')!
    expect([parentRow(element).checked, parentRow(element).indeterminate]).toEqual([false, true])
    expect(native.indeterminate).toBe(true)
    element.selected = ['financien', 'hr', 'vastgoed']
    await settle(element)
    expect([parentRow(element).checked, parentRow(element).indeterminate]).toEqual([true, false])
  })

  it('checks all children from a partly checked parent, then clears them; never itself a value', async () => {
    const element = await mount({ options: TREE, selected: ['vergunningen', 'hr'] })
    const changes: unknown[] = []
    element.addEventListener('lintje-change', (event) =>
      changes.push((event as CustomEvent).detail),
    )
    await press(element, 1)
    expect(element.selected).toEqual(['vergunningen', 'financien', 'hr', 'vastgoed'])
    await press(element, 1)
    expect(element.selected).toEqual(['vergunningen'])
    expect(changes).toEqual([
      { value: ['vergunningen', 'financien', 'hr', 'vastgoed'] },
      { value: ['vergunningen'] },
    ])
  })

  it('keeps the order of the children and drops a parent value it was given', async () => {
    const element = await mount({ options: TREE, selected: ['bedrijfsvoering', 'ouder'] })
    await press(element, 4)
    expect(element.selected).toEqual(['vastgoed', 'ouder'])
  })

  it('passes a disabled child by, and its box keeps the dash', async () => {
    const options: FilterOption[] = structuredClone(TREE)
    options[1].children![2] = { ...options[1].children![2], disabled: true }
    const element = await mount({ options })
    await settle(element)
    expect(rows(element)[4].disabled).toBe(true)
    await press(element, 1)
    await settle(element)
    expect(element.selected).toEqual(['financien', 'hr'])
    const native = parentRow(element).renderRoot.querySelector('input')!
    expect([native.checked, native.indeterminate]).toEqual([false, true])
    await press(element, 1)
    await settle(element)
    expect(element.selected).toEqual([])
    expect([native.checked, native.indeterminate]).toEqual([false, false])
  })
})

describe('lintje-checkbox-group, a long list in part', () => {
  const items = (count: number): FilterOption[] =>
    Array.from({ length: count }, (_, index) => ({ value: `t${index}`, label: `Team ${index}` }))
  const shown = (element: LintjeCheckboxGroup) => rows(element).map((row) => row.label)
  const more = (element: LintjeCheckboxGroup) =>
    element.renderRoot.querySelector<HTMLElement>('.lintje-checkbox-group__more')
  const words = (element: LintjeCheckboxGroup) => more(element)?.textContent?.trim()
  const gaps = (element: LintjeCheckboxGroup) =>
    Array.from(
      element.renderRoot.querySelectorAll('.lintje-checkbox-group__gap'),
      (gap) => (gap.nextElementSibling as LintjeCheckbox).label,
    )
  const turn = async (element: LintjeCheckboxGroup) => {
    more(element)!.click()
    await settle(element)
  }
  const at = (element: LintjeCheckboxGroup, label: string) => shown(element).indexOf(label)

  it('names how many options are left, and shows and hides them', async () => {
    const element = await mount({ label: 'Eigenaar', fold: true, options: items(12) })
    expect(shown(element)).toHaveLength(5)
    expect(words(element)).toBe('Nog 7 tonen')
    expect(more(element)!.getAttribute('aria-expanded')).toBe('false')
    expect(more(element)!.getAttribute('aria-label')).toBe('Nog 7 tonen, Eigenaar')
    await turn(element)
    expect(shown(element)).toHaveLength(12)
    expect(words(element)).toBe('Minder tonen')
    expect(more(element)!.getAttribute('aria-expanded')).toBe('true')
    await turn(element)
    expect(shown(element)).toHaveLength(5)
  })

  it('keeps every row in its place and every choice in sight, dots before what is left out', async () => {
    const element = await mount({ fold: true, options: items(12) })
    await turn(element)
    const whole = shown(element)
    await press(element, at(element, 'Team 9'))
    expect(shown(element)).toEqual(whole)
    expect(gaps(element)).toEqual([])
    await turn(element)
    expect(shown(element)).toEqual([...whole.slice(0, 5), 'Team 9'])
    expect(gaps(element)).toEqual(['Team 9'])
    expect(words(element)).toBe('Nog 6 tonen')
    await turn(element)
    expect(shown(element)).toEqual(whole)
  })

  it('gives an unchecked row past the first five back, unless the list stands whole', async () => {
    const element = await mount({ fold: true, options: items(12), value: ['t2', 't8', 't9'] })
    expect(shown(element)).toHaveLength(7)
    await press(element, at(element, 'Team 8'))
    await settle(element)
    expect(shown(element)).toHaveLength(6)
    expect(gaps(element)).toEqual(['Team 9'])
    expect(words(element)).toBe('Nog 6 tonen')
    // One of the first five keeps its place.
    await press(element, at(element, 'Team 2'))
    await settle(element)
    expect(shown(element)).toHaveLength(6)
    await turn(element)
    await press(element, at(element, 'Team 9'))
    await settle(element)
    expect(shown(element)).toHaveLength(12)
    element.value = ['t11']
    await settle(element)
    await turn(element)
    element.value = []
    await settle(element)
    expect(shown(element)).toHaveLength(5)
  })

  it('hands the focus of a row that goes to the next row, else to the button', async () => {
    const element = await mount({ fold: true, options: items(12), value: ['t8', 't9'] })
    const uncheck = async (label: string) => {
      const row = rows(element)[at(element, label)]
      row.focus()
      row.renderRoot.querySelector('input')!.click()
      await settle(element)
      await settle(element)
    }
    await uncheck('Team 8')
    expect((element.shadowRoot!.activeElement as LintjeCheckbox).label).toBe('Team 9')
    await uncheck('Team 9')
    expect(element.shadowRoot!.activeElement).toBe(more(element))
  })

  it('shows as many rows as `max-items` says, options and children alike', async () => {
    const element = await mount({
      options: [
        { value: 'p', label: 'Directie', children: items(4) },
        ...['a', 'b', 'c', 'd'].map((value) => ({ value, label: value })),
      ],
    })
    expect(shown(element)).toHaveLength(9)
    element.setAttribute('max-items', '3')
    await settle(element)
    expect(shown(element)).toEqual(['Directie', 'Team 0', 'Team 1', 'Team 2', 'a', 'b'])
    expect(
      Array.from(element.renderRoot.querySelectorAll('.lintje-checkbox-group__more'), (button) =>
        button.textContent!.trim(),
      ),
    ).toEqual(['Nog 1 tonen', 'Nog 2 tonen'])
    element.maxItems = 0
    await settle(element)
    expect(shown(element)).toHaveLength(9)
  })

  it('folds the children of a parent with eight or more, in the order they came', async () => {
    const element = await mount({
      fold: true,
      options: [
        { value: 'lang', label: 'Directie', children: items(10) },
        { value: 'kort', label: 'Dienst', children: [{ value: 'k', label: 'Loket' }] },
      ],
      value: ['t8'],
    })
    const first = ['Team 0', 'Team 1', 'Team 2', 'Team 3', 'Team 4']
    expect(shown(element)).toEqual(['Directie', ...first, 'Team 8', 'Dienst', 'Loket'])
    expect(gaps(element)).toEqual(['Team 8'])
    expect(more(element)!.getAttribute('aria-label')).toBe('Nog 4 tonen, Directie')
    // The parent checks them all, hidden ones too, and then they all stand there.
    await press(element, 0)
    await settle(element)
    expect(element.value).toHaveLength(10)
    expect(shown(element)).toHaveLength(13)
    expect(more(element)).toBeNull()
    // Cleared, those past the first five go.
    await press(element, 0)
    await settle(element)
    expect(shown(element)).toHaveLength(8)
    expect(words(element)).toBe('Nog 5 tonen')
  })

  it('folds each list on its own, whatever its values', async () => {
    const own = items(4)
    const element = await mount({
      maxItems: 2,
      options: [
        { value: '', label: 'P', children: [own[3], own[0], own[1]] },
        { value: 'q', label: 'Q', children: own },
        { value: 'r', label: 'R' },
      ],
      value: ['t3'],
    })
    expect(shown(element)).toEqual(['P', 'Team 3', 'Team 0', 'Q', 'Team 0', 'Team 1', 'Team 3'])
    // Opening the children of P leaves the options themselves folded.
    await turn(element)
    expect(shown(element)).not.toContain('R')
    expect(shown(element).slice(0, 4)).toEqual(['P', 'Team 3', 'Team 0', 'Team 1'])
  })

  it('draws a list whole without `fold`, and a parent with fewer than eight children', async () => {
    const plain = await mount({ options: items(12) })
    expect(shown(plain)).toHaveLength(12)
    const short = await mount({
      fold: true,
      options: [{ value: 'p', label: 'Directie', children: items(7) }],
    })
    expect(shown(short)).toHaveLength(8)
    expect(more(short)).toBeNull()
  })
})

describe('lintje-checkbox-group, tags', () => {
  const WORDS = [
    { value: 'documenten', label: 'Documenten', count: 3 },
    { value: 'personeel', label: 'Personeel', count: 0 },
    { value: 'taal', label: 'Taal', count: null },
  ]
  const tags = (element: LintjeCheckboxGroup): HTMLInputElement[] => [
    ...element.renderRoot.querySelectorAll<HTMLInputElement>('.lintje-checkbox-group__tag input'),
  ]

  it('stays a group of checkboxes, each named by its word and count', async () => {
    const element = await mount({ variant: 'tags', options: WORDS, selected: ['personeel'] })
    expect(element.renderRoot.querySelector('[role="group"]')).not.toBeNull()
    expect(rows(element)).toHaveLength(0)
    expect(tags(element).map((input) => [input.type, input.checked])).toEqual([
      ['checkbox', false],
      ['checkbox', true],
      ['checkbox', false],
    ])
    const names = [...element.renderRoot.querySelectorAll('.lintje-checkbox-group__tag')].map(
      (tag) => tag.textContent!.replace(/\s+/g, ' ').trim(),
    )
    expect(names).toEqual([
      expect.stringMatching(/^Documenten ?, 3$/),
      expect.stringMatching(/^Personeel ?, 0$/),
      'Taal',
    ])
  })

  it('marks the chosen word, keeps its bold room and mutes a word at 0', async () => {
    const element = await mount({ variant: 'tags', options: WORDS, selected: ['personeel'] })
    const labels = [...element.renderRoot.querySelectorAll('.lintje-checkbox-group__tag-label')]
    expect(labels.map((label) => label.getAttribute('data-text'))).toEqual([
      'Documenten',
      'Personeel',
      'Taal',
    ])
    expect(labels.every((label) => label.classList.contains('bold-room'))).toBe(true)
    expect(labels[1].classList).toContain('is-empty')
    const chosen = [...element.renderRoot.querySelectorAll('.lintje-checkbox-group__tag')].map(
      (tag) => tag.classList.contains('is-selected'),
    )
    expect(chosen).toEqual([false, true, false])
  })

  it('commits the checked words in the order of the options', async () => {
    const element = await mount({ variant: 'tags', options: WORDS, selected: ['taal'] })
    const changes: unknown[] = []
    element.addEventListener('lintje-change', (event) =>
      changes.push((event as CustomEvent).detail),
    )
    tags(element)[0].click()
    await element.updateComplete
    expect(element.selected).toEqual(['documenten', 'taal'])
    expect(changes).toEqual([{ value: ['documenten', 'taal'] }])
  })

  it('focuses its first word when its label is clicked, and draws no "Anders"', async () => {
    const element = await mount({ variant: 'tags', options: WORDS, other: true })
    expect(element.renderRoot.querySelector('.lintje-checkbox-group__other')).toBeNull()
    element.renderRoot
      .querySelector<HTMLElement>('.lintje-label')
      ?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    expect(element.shadowRoot?.activeElement).toBe(tags(element)[0])
  })

  it('hands `truncate` to every row, a parent and its children too', async () => {
    const element = await mount({ options: TREE, truncate: true })
    const boxes = [...element.renderRoot.querySelectorAll('lintje-checkbox')]
    expect(boxes.length).toBeGreaterThan(2)
    expect(boxes.every((box) => box.truncate)).toBe(true)
    element.truncate = false
    await element.updateComplete
    expect(boxes.some((box) => box.truncate)).toBe(false)
  })

  it('holds its checked values in `value`, with `selected` as the old name', async () => {
    const element = await mount({ value: ['loon'] })
    expect(rows(element).map((row) => row.checked)).toEqual([false, true, false])
    await press(element, 0)
    expect(element.value).toEqual(['id', 'loon'])
    expect(element.selected).toEqual(['id', 'loon'])
    element.selected = ['huur']
    expect(element.value).toEqual(['huur'])
    writeControl(element, ['id'])
    expect(element.value).toEqual(['id'])
  })

  it('takes a `selected` set before the element upgraded into `value`', async () => {
    const element = document.createElement('lintje-checkbox-group-early') as LintjeCheckboxGroup
    Object.assign(element, { label: 'Bijlagen', options: OPTIONS, selected: ['huur'] })
    document.body.append(element)
    customElements.define('lintje-checkbox-group-early', class extends LintjeCheckboxGroup {})
    await element.updateComplete
    expect(element.value).toEqual(['huur'])
    expect(rows(element).map((row) => row.checked)).toEqual([false, false, true])
  })
})
