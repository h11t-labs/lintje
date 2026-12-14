import { describe, expect, it } from 'vitest'
import type { FilterOption } from '../../../types'
import { longListOptions } from './long-list'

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
  it('sorts by count, then label, missing counts last', () => {
    const all = ['b', 'e', 'f', 'a', 'g', 'h', 'c', 'd']
    expect(values(longListOptions(options, ''))).toEqual(all)
    expect(values(longListOptions(options, '   '))).toEqual(all)
  })
  it('puts a zero before a missing count', () => {
    expect(values(longListOptions(options, '')).slice(-3)).toEqual(['h', 'c', 'd'])
  })
  it('filters over all options by label, ignoring case and diacritics', () => {
    expect(values(longListOptions(options, 'CAFE'))).toEqual(['g'])
    expect(values(longListOptions(options, 'o'))).toEqual(['b', 'e', 'f', 'h'])
  })
  it('finds nothing for a word no label holds', () => {
    expect(longListOptions(options, 'zzz')).toEqual([])
  })
})
