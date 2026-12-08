import { describe, expect, it } from 'vitest'
import type { FilterOption } from '../../../types'
import { LONG_LIST_FROM, LONG_LIST_ROWS, longListOptions } from './long-list'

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
  it('sorts by count, then label, missing counts last, and cuts to five', () => {
    expect(values(longListOptions(options, [], ''))).toEqual(['b', 'e', 'f', 'a', 'g'])
    expect(values(longListOptions(options, [], '   '))).toEqual(['b', 'e', 'f', 'a', 'g'])
  })
  it('puts a zero before a missing count', () => {
    expect(values(longListOptions(options, [], '', 8)).slice(-3)).toEqual(['h', 'c', 'd'])
  })
  it('puts the chosen first, in option order', () => {
    expect(values(longListOptions(options, ['h', 'c'], ''))).toEqual(['c', 'h', 'b', 'e', 'f'])
  })
  it('keeps its room when more are chosen than fit', () => {
    const chosen = ['a', 'b', 'c', 'd', 'e', 'f']
    expect(values(longListOptions(options, chosen, ''))).toEqual(chosen.slice(0, 5))
  })
  it('filters over all options by label, ignoring case and diacritics', () => {
    expect(values(longListOptions(options, [], 'CAFE'))).toEqual(['g'])
    expect(values(longListOptions(options, [], 'o'))).toEqual(['b', 'e', 'f', 'h'])
  })
  it('shows only matching chosen options, first', () => {
    expect(values(longListOptions(options, ['h', 'a'], 'o'))).toEqual(['h', 'b', 'e', 'f'])
    expect(values(longListOptions(options, ['a'], 'zzz'))).toEqual([])
  })
  it('takes its own row count', () => {
    expect(values(longListOptions(options, [], '', 2))).toEqual(['b', 'e'])
  })
})
