import { describe, expect, it } from 'vitest'
import type { FilterOption } from '../../../types'
import {
  LONG_LIST_FROM,
  LONG_LIST_ROWS,
  foldedList,
  gapsBefore,
  longListOptions,
} from './long-list'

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

describe('foldedList', () => {
  // b, e, f, a, g | h, c, d
  const all = longListOptions(options, '')

  it('shows the first five, and every later row it has to keep, in place', () => {
    expect(values(foldedList(all, new Set()))).toEqual(['b', 'e', 'f', 'a', 'g'])
    expect(values(foldedList(all, new Set(['d', 'e'])))).toEqual(['b', 'e', 'f', 'a', 'g', 'd'])
  })
  it('has a gap only where a row is left out', () => {
    const gaps = (...keep: string[]) => gapsBefore(all, foldedList(all, new Set(keep)))
    expect(gaps()).toEqual([])
    expect(gaps('h')).toEqual([])
    expect(gaps('c')).toEqual(['c'])
    expect(gaps('h', 'd')).toEqual(['d'])
    expect(gapsBefore(all, all)).toEqual([])
  })
})
