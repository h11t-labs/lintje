/** The expander in a browser: a closed card is as deep above its words as below them. */
import { afterEach, describe, expect, it } from 'vitest'
import './expander'
import { frames } from '../../../core/test-frames'

afterEach(() => document.body.replaceChildren())

describe('a closed card expander', () => {
  for (const leading of [true, false]) {
    for (const subtitle of ['', 'Een bijschrift']) {
      it(`centres its words (leading ${leading}, subtitle "${subtitle}")`, async () => {
        const element = document.body.appendChild(document.createElement('lintje-expander'))
        Object.assign(element, { card: true, leading, heading: 'Toelichting', subtitle })
        element.style.width = '480px'
        await element.updateComplete
        await frames()
        const root = element.shadowRoot!
        const range = document.createRange()
        range.selectNodeContents(root.querySelector('.lintje-disclosure__label')!)
        const words = range.getBoundingClientRect()
        const card = root.querySelector('.lintje-expander')!.getBoundingClientRect()
        expect(Math.abs(words.top - card.top - (card.bottom - words.bottom))).toBeLessThanOrEqual(4)
      })
    }
  }
})
