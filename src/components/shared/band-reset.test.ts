/** A surface above the page resets every hook a band sets, so a new hook cannot leak into it. */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const BANDS = [
  'src/components/frame/page-header/page-header.css',
  'src/components/frame/hero/hero.css',
]
const HOOK = /(--lintje-[a-z-]+)\s*:/g

const hooks = (file: string): Set<string> =>
  new Set([...readFileSync(file, 'utf8').matchAll(HOOK)].map((match) => match[1]!))

describe('the band reset of a surface above the page', () => {
  it('names every hook a band in the primary colour sets', () => {
    const reset = hooks('src/components/shared/band-reset.css')
    for (const band of BANDS) {
      const missing = [...hooks(band)].filter((hook) => !reset.has(hook))
      expect(missing, band).toEqual([])
    }
  })
})
