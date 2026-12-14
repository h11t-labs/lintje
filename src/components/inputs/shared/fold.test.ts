import { describe, expect, it } from 'vitest'
import type { FilterOption } from '../../../types'
import { foldedList, gapsBefore, givenMaxItems } from './fold'

describe('foldedList', () => {
  const all = [...'abcdefgh'].map((value) => ({ value, label: value }))
  const values = (list: FilterOption[]) => list.map((option) => option.value)

  it('shows the first rows, and every later row it has to keep, in place', () => {
    expect(values(foldedList(all, 5, new Set()))).toEqual(['a', 'b', 'c', 'd', 'e'])
    expect(values(foldedList(all, 5, new Set(['h', 'b'])))).toEqual(['a', 'b', 'c', 'd', 'e', 'h'])
  })
  it('has a gap only where a row is left out', () => {
    const gaps = (...keep: string[]) => gapsBefore(all, foldedList(all, 5, new Set(keep)))
    expect(gaps()).toEqual([])
    expect(gaps('f')).toEqual([])
    expect(gaps('g')).toEqual(['g'])
    expect(gaps('f', 'h')).toEqual(['h'])
    expect(gapsBefore(all, all)).toEqual([])
  })
})

describe('givenMaxItems', () => {
  it('reads a number of rows, and nothing from a number below one', () => {
    expect([undefined, NaN, 0, -2, 3.7].map(givenMaxItems)).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
      3,
    ])
  })
})
