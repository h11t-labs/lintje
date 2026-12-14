import { describe, expect, it } from 'vitest'
import type { FilterOption } from '../../../types'
import { LONG_LIST_FROM, LONG_LIST_ROWS, inOrder, longListOptions } from './long-list'

const opt = (value: string, label: string, count?: number | null): FilterOption => ({
  value,
  label,
  count,
})
const options = [
  opt('a', 'Alfa', 3),
  opt('b', 'Bravo', 10),
  opt('c', 'Charlie', null),
  opt('d', 'Delta'),
  opt('e', 'Echo', 10),
  opt('f', 'Foxtrot', 7),
  opt('g', 'Café', 1),
  opt('h', 'Hotel', 0),
]
const values = (list: FilterOption[]) => list.map((option) => option.value)

describe('longListOptions', () => {
  it('exposes its constants', () => {
    expect(LONG_LIST_FROM).toBe(8)
    expect(LONG_LIST_ROWS).toBe(5)
  })
  it('sorts by count, then label, missing counts last', () => {
    const all = ['b', 'e', 'f', 'a', 'g', 'h', 'c', 'd']
    expect(values(longListOptions(options, [], ''))).toEqual(all)
    expect(values(longListOptions(options, [], '   '))).toEqual(all)
  })
  it('puts a zero before a missing count', () => {
    expect(values(longListOptions(options, [], '')).slice(-3)).toEqual(['h', 'c', 'd'])
  })
  it('puts the chosen first, in option order', () => {
    expect(values(longListOptions(options, ['h', 'c'], ''))).toEqual([
      'c',
      'h',
      'b',
      'e',
      'f',
      'a',
      'g',
      'd',
    ])
  })
  it('filters over all options by label, ignoring case and diacritics', () => {
    expect(values(longListOptions(options, [], 'CAFE'))).toEqual(['g'])
    expect(values(longListOptions(options, [], 'o'))).toEqual(['b', 'e', 'f', 'h'])
  })
  it('shows only matching chosen options, first', () => {
    expect(values(longListOptions(options, ['h', 'a'], 'o'))).toEqual(['h', 'b', 'e', 'f'])
    expect(values(longListOptions(options, ['a'], 'zzz'))).toEqual([])
  })
})

describe('inOrder', () => {
  it('follows the given order and puts what it lacks last', () => {
    expect(values(inOrder(options, ['h', 'c', 'a', 'gone']))).toEqual([
      'h',
      'c',
      'a',
      'b',
      'd',
      'e',
      'f',
      'g',
    ])
  })
})
