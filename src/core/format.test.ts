import { describe, expect, it, vi } from 'vitest'
import { formatCompactNumber, formatNumber, formatPercent } from './format'

/** What the browser writes, built the slow way: the reference `formatNumber` keeps to. */
function reference(n: number, decimals = 0): string {
  return new Intl.NumberFormat('nl-NL', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(n)
}

describe('formatNumber', () => {
  it('writes a figure the Dutch way', () => {
    expect(formatNumber(1234.5678)).toBe('1.235')
    expect(formatNumber(1234.5678, 1)).toBe('1.234,6')
    expect(formatNumber(0, 2)).toBe('0,00')
  })

  it('writes a figure that is no number as its word', () => {
    expect(formatNumber(Number.NaN)).toBe('NaN')
    expect(formatNumber(Number.POSITIVE_INFINITY)).toBe('∞')
  })

  it('writes every decimals count as the browser would', () => {
    for (let decimals = 0; decimals <= 12; decimals++) {
      expect(formatNumber(1234.5678, decimals)).toBe(reference(1234.5678, decimals))
    }
  })

  it('builds one formatter for a decimals count, however often it is asked', () => {
    const built = vi.spyOn(Intl, 'NumberFormat')
    for (let i = 0; i < 100; i++) formatNumber(i, 17)
    expect(built).toHaveBeenCalledTimes(1)
    built.mockRestore()
  })
})

describe('formatCompactNumber', () => {
  it('shortens a large figure and leaves a small one whole', () => {
    expect(formatCompactNumber(121_000)).toBe('121k')
    expect(formatCompactNumber(2_400_000)).toBe('2,4 mln')
    expect(formatCompactNumber(1234)).toBe('1.234')
  })
})

describe('formatPercent', () => {
  it('keeps the decimals it is given', () => {
    expect(formatPercent(12.345, 2)).toBe('12,35%')
    expect(formatPercent(12)).toBe('12%')
  })
})
