/** A surface above the page resets every hook a band sets, so a new hook cannot leak into it. */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/** The bands, each with the selector of the rules that set its hooks. */
const BANDS: [file: string, selector: RegExp][] = [
  ['src/components/frame/page-header/page-header.css', /./],
  ['src/components/frame/shared/band-ink.css', /./],
  ['src/components/frame/shell/shell.css', /slot\[name='end'\]/],
]
const RULE = /([^{}]+)\{([^{}]*)\}/g
const HOOK = /(--lintje-[a-z-]+)\s*:/g

function hooks(file: string, selector: RegExp = /./): Set<string> {
  const found = new Set<string>()
  for (const [, selectors, body] of readFileSync(file, 'utf8').matchAll(RULE))
    if (selector.test(selectors!)) for (const [, hook] of body!.matchAll(HOOK)) found.add(hook!)
  return found
}

describe('the band reset of a surface above the page', () => {
  it('names every hook a band sets', () => {
    const reset = hooks('src/components/shared/band-reset.css')
    for (const [band, selector] of BANDS) {
      const set = hooks(band, selector)
      expect(set.size, band).toBeGreaterThan(0)
      // The ring is set back to the standard one, not cleared, so it counts too.
      expect(
        [...set].filter((hook) => !reset.has(hook)),
        band,
      ).toEqual([])
    }
  })
})
