/** The explainer in a browser: its title stands as high as that of a tile or a card beside it. */
import { afterEach, describe, expect, it } from 'vitest'
import { page } from 'vitest/browser'
import './explainer'
import '../../layout/expander/expander'
import '../../layout/tile/tile'
import { frames } from '../../../core/test-frames'

afterEach(async () => {
  document.body.replaceChildren()
  delete document.documentElement.dataset.styleVersion
  await page.viewport(1440, 900)
  await expect.poll(() => window.innerWidth).toBe(1440)
})

/** From the top of the frame to the words of the title. */
function titleTop(element: HTMLElement, title: string): number {
  const range = document.createRange()
  range.selectNodeContents(element.shadowRoot!.querySelector(title)!)
  return range.getBoundingClientRect().top - element.getBoundingClientRect().top
}

describe('the title of an explainer', () => {
  for (const style of ['classic', 'new']) {
    for (const width of [390, 1280]) {
      it(`stands level with a tile's and a card's, ${style} at ${width} px`, async () => {
        if (style === 'new') document.documentElement.dataset.styleVersion = 'new'
        await page.viewport(width, 900)
        await expect.poll(() => window.innerWidth).toBe(width)
        const heading = 'Over deze cijfers'
        const explainer = document.createElement('lintje-explainer')
        explainer.data = { title: heading, items: [{ term: 'Wachttijd', description: 'Mediaan.' }] }
        const tile = Object.assign(document.createElement('lintje-tile'), { heading })
        const card = Object.assign(document.createElement('lintje-expander'), {
          heading,
          card: true,
        })
        document.body.append(explainer, tile, card)
        await explainer.updateComplete
        await frames()
        const top = titleTop(explainer, '.lintje-disclosure__title')
        expect(Math.abs(top - titleTop(tile, '.lintje-tile__title'))).toBeLessThanOrEqual(2)
        expect(Math.abs(top - titleTop(card, '.lintje-disclosure__title'))).toBeLessThanOrEqual(2)
        // The last words keep a tile's padding to the frame, and closed it is as deep below.
        const frame = explainer.getBoundingClientRect()
        const list = explainer.shadowRoot!.querySelector('.lintje-explainer__list')!
        expect(frame.bottom - list.getBoundingClientRect().bottom).toBe(21)
        const closed = document.createElement('lintje-explainer')
        closed.data = { title: heading, items: [], defaultOpen: false }
        document.body.append(closed)
        await closed.updateComplete
        expect(closed.getBoundingClientRect().height).toBe(66)
      })
    }
  }
})
