import { describe, expect, it, vi } from 'vitest'
import type { FilterDefinition } from '../../../types'
import { clearedValues, filterChips } from './chips'

const base = (over: Partial<FilterDefinition>): FilterDefinition => ({
  key: 'k',
  label: 'Soort',
  kind: 'multiselect',
  value: [],
  default: [],
  ...over,
})
const options = [
  { value: 'a', label: 'Dataproducten' },
  { value: 'b', label: 'Diensten' },
  { value: 'c', label: 'Loketten' },
]
const texts = (filters: FilterDefinition[]) => filterChips(filters).map((chip) => chip.text)

describe('filterChips', () => {
  it('copies the selection only when removing a chip', () => {
    const value = ['a', 'b', 'c']
    const copies = vi.spyOn(value, 'filter')
    const chips = filterChips([base({ options, value })])
    expect(copies).not.toHaveBeenCalled()
    expect(chips[1].without).toEqual(['a', 'c'])
    expect(copies).toHaveBeenCalledTimes(1)
  })

  it('gives no chip for a hidden filter or one at its default', () => {
    expect(
      filterChips([
        base({ options, value: ['a'], hidden: true }),
        base({ key: 'x', options, value: ['a'], default: ['a'] }),
        base({ key: 'y', options }),
      ]),
    ).toEqual([])
  })

  it('makes a chip per chosen option of a multiselect or tags, in option order', () => {
    for (const kind of ['multiselect', 'tags'] as const) {
      const chips = filterChips([base({ kind, options, value: ['c', 'a'] })])
      expect(chips.map((chip) => chip.text)).toEqual(['Soort: Dataproducten', 'Soort: Loketten'])
      expect(chips.map((chip) => chip.id)).toEqual(['k:a', 'k:c'])
      expect(chips[0].without).toEqual(['c'])
      expect(chips[1].without).toEqual(['a'])
      expect(chips[0].key).toBe('k')
    }
  })

  it('keeps a chosen value the options lack, with its raw value', () => {
    const chips = filterChips([base({ options, value: ['zzz', 'b'] })])
    expect(chips.map((chip) => chip.text)).toEqual(['Soort: Diensten', 'Soort: zzz'])
    expect(chips[1].without).toEqual(['b'])
  })

  describe('tree', () => {
    const tree = [
      {
        value: 'p',
        label: 'Producten',
        children: [
          { value: 'p1', label: 'Een' },
          { value: 'p2', label: 'Twee' },
        ],
      },
      {
        value: 'q',
        label: 'Teams',
        children: [
          { value: 'q1', label: 'Drie' },
          { value: 'q2', label: 'Vier' },
        ],
      },
      { value: 'r', label: 'Los' },
    ]
    it('is one chip for a parent with all children chosen', () => {
      const chips = filterChips([
        base({ kind: 'tree', options: tree, value: ['p1', 'p2', 'q1', 'r'] }),
      ])
      expect(chips.map((chip) => chip.text)).toEqual([
        'Soort: Producten',
        'Soort: Drie',
        'Soort: Los',
      ])
      expect(chips[0].without).toEqual(['q1', 'r'])
      expect(chips[0].id).toBe('k:p')
      expect(chips[1].without).toEqual(['p1', 'p2', 'r'])
    })
    it('is a chip per child when only some are chosen', () => {
      expect(texts([base({ kind: 'tree', options: tree, value: ['p2'] })])).toEqual(['Soort: Twee'])
    })
  })

  it('says the option of a select or segmented, and goes back to the default', () => {
    for (const kind of ['select', 'segmented'] as const) {
      const chips = filterChips([base({ kind, options, value: 'b', default: 'a' })])
      expect(chips).toEqual([{ key: 'k', id: 'k', text: 'Soort: Diensten', without: 'a' }])
    }
  })

  it('says a toggle by its option label, else its own label, without a colon', () => {
    const on = { kind: 'toggle', value: true, default: false } as const
    expect(
      filterChips([base({ ...on, options: [{ value: 'x', label: 'Alleen nieuw' }] })])[0],
    ).toMatchObject({ text: 'Alleen nieuw', without: false })
    expect(texts([base({ ...on })])).toEqual(['Soort'])
  })

  it('says a text, number and slider with their unit', () => {
    expect(texts([base({ kind: 'text', value: 'abc', default: '' })])).toEqual(['Soort: abc'])
    expect(texts([base({ kind: 'number', value: 5, default: null, unit: 'dagen' })])).toEqual([
      'Soort: 5 dagen',
    ])
    expect(texts([base({ kind: 'slider', value: 3, default: 0 })])).toEqual(['Soort: 3'])
    expect(filterChips([base({ kind: 'number', value: 5, default: null })])[0].without).toBeNull()
  })

  it('says a range by its steps with an en dash', () => {
    const range = base({
      kind: 'range',
      steps: ['0', '10', '20', '30'],
      value: [1, 3],
      default: [0, 3],
    })
    expect(filterChips([range])[0]).toMatchObject({ text: 'Soort: 10 – 30', without: [0, 3] })
  })

  describe('date-range', () => {
    const presets = [{ label: 'Deze maand', from: '2026-12-01', to: '2026-12-31' }]
    const range = (value: FilterDefinition['value']) =>
      base({ kind: 'date-range', value, default: null, presets })
    it('says the preset label when the value equals a preset', () => {
      expect(texts([range({ from: '2026-12-01', to: '2026-12-31' })])).toEqual([
        'Soort: Deze maand',
      ])
    })
    it('says the dates otherwise', () => {
      expect(texts([range({ from: '2026-11-02', to: '2026-11-09' })])).toEqual([
        'Soort: 02-11-2026 t/m 09-11-2026',
      ])
    })
    it('gives no chip for one date', () => {
      expect(filterChips([range({ from: '2026-11-02', to: null })])).toEqual([])
      expect(filterChips([range({ from: null, to: null })])).toEqual([])
    })
  })

  it('keeps the order of the filters', () => {
    expect(
      texts([
        base({ key: 'one', label: 'A', kind: 'text', value: 'x', default: '' }),
        base({ key: 'two', label: 'B', options, value: ['a'] }),
      ]),
    ).toEqual(['A: x', 'B: Dataproducten'])
  })
})

describe('clearedValues', () => {
  it('puts every filter back at its default, hidden ones too', () => {
    expect(
      clearedValues([
        base({ key: 'a', value: ['x'], default: [] }),
        base({ key: 'b', kind: 'text', value: 'q', default: '', hidden: true }),
      ]),
    ).toEqual({ a: [], b: '' })
  })
})
