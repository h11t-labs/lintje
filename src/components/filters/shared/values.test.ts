import { describe, expect, it } from 'vitest'
import type { FilterDefinition } from '../../../types'
import { FilterModel, followDraft, valueText } from './values'

const DESK: FilterDefinition = {
  key: 'loket',
  label: 'Loket',
  kind: 'multiselect',
  options: [
    { value: 'a', label: 'Amsterdam' },
    { value: 'b', label: 'Breda' },
    { value: 'c', label: 'Utrecht' },
  ],
  value: [],
  default: [],
}

const TREE: FilterDefinition = {
  key: 'regio',
  label: 'Regio',
  kind: 'tree',
  options: [
    {
      value: 'noord',
      label: 'Noord',
      children: [
        { value: 'gr', label: 'Groningen' },
        { value: 'fr', label: 'Friesland' },
      ],
    },
  ],
  value: [],
  default: [],
}

describe('followDraft', () => {
  it('lets an untouched filter follow and keeps a choice not yet applied', () => {
    const before = { regio: 'alle', loket: ['a'], spoed: false }
    const draft = { regio: 'alle', loket: ['a', 'b'], spoed: false }
    const after = { regio: 'noord', loket: [], spoed: false }
    expect(followDraft(draft, before, after)).toEqual({
      regio: 'noord',
      loket: ['a', 'b'],
      spoed: false,
    })
  })

  it('takes a filter that is new and drops one that is gone', () => {
    expect(followDraft({ oud: 'x' }, { oud: 'y' }, { nieuw: 'z' })).toEqual({ nieuw: 'z' })
  })
})

describe('valueText', () => {
  it('reads "alle" for none chosen and for exactly every option', () => {
    expect(valueText(DESK, [])).toBe('alle')
    expect(valueText(DESK, ['c', 'a', 'b'])).toBe('alle')
    expect(valueText(TREE, ['fr', 'gr'])).toBe('alle')
  })

  it('lists a value the options lack with its raw text instead of reading "alle"', () => {
    expect(valueText(DESK, ['a', 'b', 'x'])).toBe('Amsterdam, Breda, x')
    expect(valueText(TREE, ['gr', 'x'])).toBe('Groningen, x')
  })
  it('writes a figure in Dutch, with its own decimals', () => {
    const distance: FilterDefinition = { ...DESK, kind: 'number', unit: 'km', value: null }
    expect(valueText(distance, 2.5)).toBe('2,5 km')
    expect(valueText({ ...distance, unit: 'kg' }, 1234567.5)).toBe('1.234.567,5 kg')
    expect(valueText({ ...distance, kind: 'slider', unit: undefined }, 40)).toBe('40')
    expect(valueText(distance, null)).toBe('alle')
  })

  it('reads "alle" for a range while its steps are not there', () => {
    const years: FilterDefinition = { ...DESK, kind: 'range', value: null }
    for (const filter of [years, { ...years, steps: [] }]) {
      expect(valueText(filter, null)).toBe('alle')
      expect(valueText(filter, [0, 1])).toBe('alle')
    }
    const known = { ...years, steps: ['2020', '2021', '2022'] }
    expect(valueText(known, null)).toBe('2020 – 2022')
    expect(valueText(known, [0, 1])).toBe('2020 – 2021')
    // A step that is gone.
    expect(valueText(known, [0, 5])).toBe('alle')
  })
})

describe('FilterModel', () => {
  it('updates defaults on a repeated answer without resetting a pending choice', () => {
    const model = new FilterModel()
    const hidden = { ...TREE, hidden: true }
    expect(model.receive([DESK, hidden], {})?.values).toEqual({ loket: [] })
    expect(model.receive([{ ...DESK, default: ['b'] }, hidden], { loket: ['a'] })).toBeUndefined()
    expect(model.defaults).toEqual({ loket: ['b'] })
    expect(model.visible.map((filter) => filter.key)).toEqual(['loket'])
  })

  it('keeps edited choices when a link changes the other filters', () => {
    const model = new FilterModel()
    const update = model.receive(
      [DESK, TREE],
      { loket: ['b'], regio: ['gr'] },
      { loket: ['c'], regio: ['gr'] },
    )
    expect(update?.draft).toEqual({ loket: ['c'], regio: [] })
  })
})
