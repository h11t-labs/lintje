import { describe, expect, it } from 'vitest'
import type { FilterDefinition } from '../../../types'
import { valueText } from './values'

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
})
