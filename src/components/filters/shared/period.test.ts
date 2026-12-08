import { describe, expect, it } from 'vitest'
import type { FilterDefinition } from '../../../types'
import { matchPreset, periodChoice } from './period'

const presets = [
  { label: 'Laatste 7 dagen', from: '2026-12-01', to: '2026-12-07' },
  { label: 'Deze maand', from: '2026-12-01', to: '2026-12-31' },
]
const filter: FilterDefinition = {
  key: 'period',
  label: 'Periode',
  kind: 'date-range',
  value: null,
  default: null,
  presets,
}

describe('matchPreset', () => {
  it('finds the preset with both dates equal', () => {
    expect(matchPreset(presets, { from: '2026-12-01', to: '2026-12-31' })).toBe(presets[1])
  })
  it('finds nothing for other dates, one date, null or no presets', () => {
    expect(matchPreset(presets, { from: '2026-12-01', to: '2026-12-30' })).toBeUndefined()
    expect(matchPreset(presets, { from: '2026-12-01', to: null })).toBeUndefined()
    expect(matchPreset(presets, null)).toBeUndefined()
    expect(matchPreset(undefined, { from: '2026-12-01', to: '2026-12-07' })).toBeUndefined()
  })
})

describe('periodChoice', () => {
  it('is "all" for the default and for no dates', () => {
    expect(periodChoice(filter, null)).toBe('all')
    expect(periodChoice(filter, { from: null, to: null })).toBe('all')
    const withDefault = { ...filter, default: { from: '2026-12-01', to: '2026-12-31' } }
    expect(periodChoice(withDefault, { from: '2026-12-01', to: '2026-12-31' })).toBe('all')
  })
  it('is the index of the matching preset', () => {
    expect(periodChoice(filter, { from: '2026-12-01', to: '2026-12-07' })).toBe(0)
    expect(periodChoice(filter, { from: '2026-12-01', to: '2026-12-31' })).toBe(1)
  })
  it('is "own" for another period and for a single date', () => {
    expect(periodChoice(filter, { from: '2026-11-01', to: '2026-11-05' })).toBe('own')
    expect(periodChoice(filter, { from: '2026-11-01', to: null })).toBe('own')
    expect(periodChoice(filter, { from: null, to: '2026-11-05' })).toBe('own')
  })
})
