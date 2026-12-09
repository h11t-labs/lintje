/** The PNG's surface: the token where the chart stands, else the document's, never a literal. */
import { afterEach, describe, expect, it } from 'vitest'
import { formatNumber, formatPercent } from '../../core/format'
import { surfaceColour, toCsv } from './download'

afterEach(() => {
  document.documentElement.style.removeProperty('--color-bg-surface')
  document.body.innerHTML = ''
})

function chart(): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  document.body.append(svg)
  return svg
}

describe('surfaceColour', () => {
  it('takes the surface token where the chart stands', () => {
    const svg = chart()
    svg.style.setProperty('--color-bg-surface', 'rgb(29, 29, 29)')
    expect(surfaceColour(svg)).toBe('rgb(29, 29, 29)')
  })

  it('falls back to the document’s own token', () => {
    document.documentElement.style.setProperty('--color-bg-surface', 'rgb(255, 255, 255)')
    expect(surfaceColour(chart())).toBe('rgb(255, 255, 255)')
  })

  it('names no colour of its own when neither has one', () => {
    expect(surfaceColour(chart())).toBe('')
  })
})

describe('toCsv', () => {
  it('neutralises text a spreadsheet would read as a formula', () => {
    const csv = toCsv([
      ['=HYPERLINK("http://x.test","klik")', '+31 6 1234', '-1+2', '@SUM(A1)', '\tx', '\rx'],
    ])
    expect(csv).toBe(
      `"'=HYPERLINK(""http://x.test"",""klik"")";'+31 6 1234;'-1+2;'@SUM(A1);'\tx;"'\rx"`,
    )
  })

  it('leaves numbers and figures written as Dutch numbers alone', () => {
    expect(toCsv([[-12.5, '-12,5', '-3%', '+1.200', 'Utrecht', '']])).toBe(
      '-12,5;-12,5;-3%;+1.200;Utrecht;',
    )
    const figures = [formatNumber(-1234.5, 1), formatPercent(-3, 1)]
    expect(toCsv([figures])).toBe(figures.join(';'))
  })
})
