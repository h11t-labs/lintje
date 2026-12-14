import { describe, expect, it } from 'vitest'
import type { FilterOption } from '../../../types'
import { foldedList, gapsBefore } from './fold'

describe('foldedList', () => {
  const all = [...'abcdefgh'].map((value) => ({ value, label: value }))
  const values = (list: FilterOption[]) => list.map((option) => option.value)

  it('shows the first five, and every later row it has to keep, in place', () => {
    expect(values(foldedList(all, new Set()))).toEqual(['a', 'b', 'c', 'd', 'e'])
    expect(values(foldedList(all, new Set(['h', 'b'])))).toEqual(['a', 'b', 'c', 'd', 'e', 'h'])
  })
  it('has a gap only where a row is left out', () => {
    const gaps = (...keep: string[]) => gapsBefore(all, foldedList(all, new Set(keep)))
    expect(gaps()).toEqual([])
    expect(gaps('f')).toEqual([])
    expect(gaps('g')).toEqual(['g'])
    expect(gaps('f', 'h')).toEqual(['h'])
    expect(gapsBefore(all, all)).toEqual([])
  })
})
