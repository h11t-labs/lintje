/**
 * `dist-elements/prose.css`: the look of `lintje-prose` for HTML on the page, built from the
 * element's own `prose.css` (`scripts/page-prose.mjs`).
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { pageProse } from '../../../../scripts/page-prose.mjs'

// Read from disk: vitest runs no CSS pipeline, so a `?raw` import comes back empty.
const prose = readFileSync('src/components/content/prose/prose.css', 'utf8')
const reset = readFileSync('src/components/content/prose/prose-page.css', 'utf8')
const sheet = pageProse(prose, reset)

/** A selector list at its own commas, not at those inside `:is()` or `:where()`. */
const split = (list: string): string[] => {
  const parts = ['']
  let depth = 0
  for (const char of list) {
    if (char === '(') depth += 1
    if (char === ')') depth -= 1
    if (char === ',' && depth === 0) parts.push('')
    else parts[parts.length - 1] += char
  }
  return parts.map((part) => part.trim())
}

/** Every selector of every rule, comments and at-rules left out. */
const selectors = (css: string): string[] =>
  [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}@]+)\{[^{}]*\}/g)].flatMap((rule) =>
    split(rule[1]!),
  )

describe('prose for the page', () => {
  it('leaves out the rules of the element itself', () => {
    expect(sheet).not.toContain(':host')
  })

  it('touches nothing outside a block with the class', () => {
    const outside = selectors(sheet).filter(
      (selector) => !/^(\[data-style-version='new'\] )?(:where\()?\.lintje-prose\b/.test(selector),
    )
    expect(outside).toEqual([])
  })

  it('puts the reset first, so a rule of prose wins over it', () => {
    expect(sheet.indexOf(':where(.lintje-prose)')).toBeLessThan(sheet.indexOf('.lintje-prose {'))
  })

  it('needs the one line between the element and the block', () => {
    expect(() => pageProse(prose.replace('/* --- */', ''), reset)).toThrow()
  })
})
