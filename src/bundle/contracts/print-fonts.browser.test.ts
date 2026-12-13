/**
 * Paper's letter: RijksSans at fixed weights, so a PDF holds it as a font. A variable font becomes
 * Type3 there, and Preview and Safari then break words apart. A label with a halo
 * (`paint-order: stroke`) keeps a Type3 copy for the halo, so none stands here.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { commands, server } from 'vitest/browser'
import { frames } from '../../core/test-frames'
import '../../components/content/prose/prose'

declare module 'vitest/browser' {
  interface BrowserCommands {
    pdfFonts: () => Promise<string[]>
  }
}

const WORDS = `Wij namen de <span style="font-weight: 625">telefoontjes</span> aan, <b>vet</b>, <i>schuin</i> en <b><i>vet schuin</i></b>.`

/** Every weight Lintje draws, on the page itself and in a shadow root. */
async function letters(): Promise<HTMLElement> {
  const page = document.createElement('div')
  page.style.font = 'var(--text-body)'
  page.innerHTML = `<p>${WORDS}</p><lintje-prose></lintje-prose>`
  Object.assign(page.querySelector('lintje-prose')!, { html: `<p>${WORDS}</p>` })
  document.body.append(page)
  await frames()
  return page
}

/** The fixed weights the page has fetched. */
const fetched = (): string[] => [
  ...new Set(
    performance
      .getEntriesByType('resource')
      .map(({ name }) => /\/(RijksSans-[\w-]+)\.woff2/.exec(name)?.[1])
      .filter((name) => name !== undefined),
  ),
]

/** Every fixed weight is in. */
const loaded = (): Promise<void> =>
  expect
    .poll(
      () =>
        [...document.fonts].filter(
          ({ family, status }) => family.includes('RijksSans Print') && status === 'loaded',
        ).length,
      { timeout: 10_000 },
    )
    .toBe(5)

afterEach(async () => {
  await commands.emulatePrint(false)
  document.body.replaceChildren()
})

describe('the letter on paper', () => {
  // First: what a page fetched stays in its list.
  it('loads for paper alone', async () => {
    await letters()
    await document.fonts.ready
    expect(fetched()).toEqual([])
    await commands.emulatePrint(true)
    await loaded()
    expect(fetched()).toHaveLength(5)
  })

  // Only Chromium writes a PDF from a test.
  it.skipIf(server.browser !== 'chromium')('is a real font in a PDF, never Type3', async () => {
    await letters()
    // Chromium waits for the fonts of the page it prints, not for those of a frame in it, as here.
    await commands.emulatePrint(true)
    await loaded()
    expect(await commands.pdfFonts()).toEqual(['RijksSansVF-Italic', 'RijksSansVF-Regular'])
  })

  it('sets every word where the variable font does', async () => {
    const page = await letters()
    await commands.emulatePrint(true)
    await loaded()
    for (const font of ['400', '625', '700', 'italic 400', 'italic 700']) {
      const [fixed, variable] = ['RijksSans Print', 'RijksSans'].map((name) => {
        const line = document.createElement('span')
        line.style.cssText = `position: absolute; white-space: nowrap; font: ${font} 16px '${name}', monospace`
        line.textContent = 'Wij namen de telefoontjes aan in de eerste 1.234 dagen van het kwartaal'
        page.append(line)
        return line
      })
      await document.fonts.load(`${font} 16px 'RijksSans'`)
      const width = (line?: HTMLElement): number => line!.getBoundingClientRect().width
      expect(Math.abs(width(fixed) - width(variable)), font).toBeLessThan(1)
    }
  })
})
