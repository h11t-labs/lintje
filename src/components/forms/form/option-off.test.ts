/**
 * An option that is off counts as no value, in every choice that can draw one off: not checked,
 * not posted, empty for `required`, also when it went off after the reader chose it.
 */
import { afterEach, describe, expect, it } from 'vitest'
import './form'
import '../../inputs/checkbox-group/checkbox-group'
import '../../inputs/radio-group/radio-group'
import '../../inputs/range/range'
import '../../inputs/slot-picker/slot-picker'
import type { LintjeForm } from './form'
import type { LintjeInputElement } from '../../inputs/shared/input'

type Field = LintjeInputElement & Record<string, unknown>

const options = (off: boolean): object => ({
  options: [
    { value: 'a', label: 'Alfa', disabled: off },
    { value: 'b', label: 'Bravo' },
  ],
})

const KINDS: { tag: string; draw: (off: boolean) => object; chosen: unknown; empty: unknown }[] = [
  { tag: 'lintje-radio-group', draw: options, chosen: 'a', empty: '' },
  { tag: 'lintje-checkbox-group', draw: options, chosen: ['a'], empty: [] },
  {
    tag: 'lintje-slot-picker',
    draw: (off) => ({
      days: [
        {
          date: '2026-12-15',
          slots: [
            { value: 'a', label: '09:00', full: off },
            { value: 'b', label: '09:30' },
          ],
        },
      ],
    }),
    chosen: 'a',
    empty: '',
  },
]

async function mount(
  tag: string,
  props: object,
  formProps: object = {},
): Promise<{ form: LintjeForm; element: Field }> {
  const form = Object.assign(document.createElement('lintje-form'), formProps)
  const element = Object.assign(document.createElement(tag), {
    name: 'veld',
    label: 'Veld',
    ...props,
  }) as unknown as Field
  form.append(element)
  document.body.append(form)
  await form.updateComplete
  await element.updateComplete
  return { form, element }
}

/** The first box or radio of the field: a checkbox group's sits in its row's own root. */
function firstInput(element: Field): HTMLInputElement {
  const row = element.renderRoot.querySelector('lintje-checkbox')
  return (row?.shadowRoot ?? element.renderRoot).querySelector('input')!
}

afterEach(() => document.body.replaceChildren())

describe.each(KINDS)('$tag with a value whose option is off', ({ tag, draw, chosen, empty }) => {
  it('is not checked, and empty for `required`', async () => {
    const { element } = await mount(tag, { ...draw(true), value: chosen, required: true })
    expect(firstInput(element).checked).toBe(false)
    expect(element.missingMessage).toBe('Kies een optie.')
    Object.assign(element, draw(false))
    await element.updateComplete
    expect(element.missingMessage).toBe('')
  })

  it('is left out of what the form sends, from the host’s values', async () => {
    const { form } = await mount(tag, draw(true), { values: { veld: chosen } })
    expect(form.collect().veld).toEqual(empty)
  })

  it('is left out once it goes off after the reader chose it', async () => {
    const { form, element } = await mount(tag, draw(false))
    firstInput(element).click()
    await element.updateComplete
    expect(form.collect().veld).toEqual(chosen)
    Object.assign(element, draw(true))
    await element.updateComplete
    expect(form.collect().veld).toEqual(empty)
  })
})

describe('lintje-checkbox-group with an option off', () => {
  it('keeps the other values and those its options do not hold, in order', async () => {
    const { form, element } = await mount('lintje-checkbox-group', {
      options: [
        { value: 'a', label: 'Alfa' },
        {
          value: 'groep',
          label: 'Groep',
          children: [
            { value: 'b', label: 'Bravo', disabled: true },
            { value: 'c', label: 'Charlie' },
          ],
        },
      ],
      value: ['a', 'b', 'c', 'elders'],
    })
    expect(form.collect().veld).toEqual(['a', 'c', 'elders'])
    const changes: unknown[] = []
    element.addEventListener('lintje-change', (event) =>
      changes.push((event as CustomEvent).detail.value),
    )
    firstInput(element).click()
    expect(changes).toEqual([['c', 'elders']])
  })
})

describe('a range without a value', () => {
  it('stays without one, though its handle stands on the first step', async () => {
    const props = { single: true, steps: [10, 20, 30], value: null }
    const { form } = await mount('lintje-range', props, { values: { veld: null } })
    expect(form.collect().veld).toBeNull()
  })
})
