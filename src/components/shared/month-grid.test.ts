/**
 * The one month grid, as the date input and the date range draw it: the same rows, the same
 * today, and the CSS of a day in one place.
 */
import { readFileSync } from 'node:fs'
import { resolve as resolvePath } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import '../inputs/date-input/date-input'
import '../inputs/date-range/date-range'

// Read from disk, not imported: vitest does not run the CSS pipeline.
const css = (path: string): string =>
  readFileSync(resolvePath(`src/components/${path}`), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

beforeEach(() => {
  document.body.innerHTML = ''
})

/**
 * Both calendars open on February 2027: it starts on a Monday and has 28 days. One at a time, as a
 * reader opens them: a popover closes when the focus lands outside it.
 */
async function* calendars(): AsyncGenerator<ShadowRoot> {
  const input = Object.assign(document.createElement('lintje-date-input'), {
    label: 'Datum',
    today: '2027-02-10',
  })
  const range = Object.assign(document.createElement('lintje-date-range'), {
    label: 'Periode',
    today: new Date(2027, 1, 10),
  })
  for (const [element, opener] of [
    [input, '.lintje-date-input__toggle'],
    [range, '.lintje-date-range__field'],
  ] as const) {
    document.body.replaceChildren(element)
    await element.updateComplete
    element.shadowRoot!.querySelector<HTMLButtonElement>(opener)!.click()
    await element.updateComplete
    yield element.shadowRoot!
  }
}

describe('the month grid', () => {
  it('has as many rows as the month has weeks, in both calendars', async () => {
    for await (const root of calendars()) {
      const grid = root.querySelector('.lintje-month-grid')!
      expect(grid.getAttribute('aria-label')).toBe('februari 2027')
      // The weekdays, then four weeks.
      expect(grid.querySelectorAll(':scope > [role="row"]')).toHaveLength(5)
      expect(grid.querySelectorAll('.lintje-month-grid__blank')).toHaveLength(0)
    }
  })

  it('marks today the same way in both calendars, with a ring in the accent line', async () => {
    for await (const root of calendars()) {
      const today = root.querySelector('.lintje-month-grid__day.is-today')!
      expect(today.textContent!.trim()).toBe('10')
      expect(today.getAttribute('aria-current')).toBe('date')
    }
    expect(css('shared/month-grid.css')).toMatch(
      /\.lintje-month-grid__day\.is-today\s*\{\s*box-shadow: inset 0 0 0 1px var\(--color-accent-line\);/,
    )
  })

  it('names the month arrows in Lintje’s tooltip, in both calendars', async () => {
    for await (const root of calendars()) {
      const arrows = [...root.querySelectorAll('.lintje-month-head__nav')]
      expect(arrows.map((arrow) => arrow.closest('lintje-tooltip')?.getAttribute('text'))).toEqual([
        'Vorige maand',
        'Volgende maand',
      ])
    }
  })

  it('is drawn by neither element itself', () => {
    for (const path of ['inputs/date-input/date-input.css', 'inputs/date-range/date-range.css'])
      expect(css(path)).not.toMatch(/__(day|weekday|grid)\b|is-today|is-in-range/)
  })
})
