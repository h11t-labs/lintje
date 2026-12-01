/**
 * The same HTML looks the same in `lintje-prose` and in a block with `class="lintje-prose"` under
 * `dist-elements/prose.css`, in both house styles: the page's sheet is the element's, not a copy.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { pageProse } from '../../../../scripts/page-prose.mjs'
import proseCss from './prose.css?raw'
import resetCss from './prose-page.css?raw'
import './prose'
import type { LintjeProse } from './prose'

const HTML = `
  <h2>Kop</h2>
  <p>Een alinea met <a href="#">een link</a>, <strong>nadruk</strong> en <code>code</code>.</p>
  <h3>Kleiner</h3>
  <ul><li>Een</li><li>Twee</li></ul>
  <ol><li>Eerst</li></ol>
  <blockquote><p>Een citaat.</p><footer>Bron</footer></blockquote>
  <pre tabindex="0"><code>const a = 1</code></pre>
  <table><thead><tr><th>Kolom</th></tr></thead><tbody><tr><td>12</td></tr></tbody></table>
  <hr>`

const PROPERTIES = [
  'font-family',
  'font-size',
  'font-weight',
  'line-height',
  'font-variant-numeric',
  'color',
  'background-color',
  'margin-top',
  'margin-bottom',
  'padding-top',
  'padding-left',
  'border-top-width',
  'border-left-width',
  'border-left-color',
  'border-bottom-width',
  'list-style-type',
  'text-decoration-line',
] as const

const TAGS = [
  'h2',
  'p',
  'a',
  'strong',
  'code',
  'h3',
  'ul',
  'li',
  'ol',
  'blockquote',
  'footer',
  'pre',
  'th',
  'td',
  'hr',
]

const look = (root: ParentNode): Record<string, Record<string, string>> =>
  Object.fromEntries(
    TAGS.map((tag) => {
      const style = getComputedStyle(root.querySelector(tag)!)
      return [
        tag,
        Object.fromEntries(PROPERTIES.map((name) => [name, style.getPropertyValue(name)])),
      ]
    }),
  )

const RING = ['outline-style', 'outline-width', 'outline-color', 'outline-offset', 'box-shadow']

/** The ring on a link and on a code block, each focused from the keyboard. */
const rings = (root: ParentNode): Record<string, Record<string, string>> =>
  Object.fromEntries(
    ['a', 'pre'].map((tag) => {
      const node = root.querySelector<HTMLElement>(tag)!
      node.focus({ focusVisible: true } as FocusOptions)
      const style = getComputedStyle(node)
      return [tag, Object.fromEntries(RING.map((name) => [name, style.getPropertyValue(name)]))]
    }),
  )

const sheet = document.createElement('style')
sheet.textContent = pageProse(proseCss, resetCss)
// A page's own bare tag rule, as a CSS reset writes it; the block keeps the spacing of prose.
const hostSheet = document.createElement('style')
hostSheet.textContent = 'p { margin: 0 0 1rem; }'

afterEach(() => {
  document.body.replaceChildren()
  sheet.remove()
  hostSheet.remove()
  delete document.documentElement.dataset.styleVersion
})

describe('prose on the page', () => {
  for (const style of ['classic', 'new']) {
    it(`draws as lintje-prose does, in the ${style} house style`, async () => {
      document.documentElement.dataset.styleVersion = style
      document.head.append(hostSheet, sheet)
      const element = document.createElement('lintje-prose') as LintjeProse
      element.html = HTML
      const block = document.createElement('div')
      block.className = 'lintje-prose'
      block.innerHTML = HTML
      document.body.append(element, block)
      await element.updateComplete

      const inner = element.shadowRoot!.querySelector('.lintje-prose')!
      expect(look(block)).toEqual(look(inner))
      expect(rings(block)).toEqual(rings(inner))
    })
  }
})

describe('the space between blocks', () => {
  for (const style of ['classic', 'new']) {
    it(`reaches a quotation and a code block as it does a list, in the ${style} house style`, async () => {
      document.documentElement.dataset.styleVersion = style
      document.head.append(sheet)
      const element = document.createElement('lintje-prose') as LintjeProse
      element.html = HTML
      const block = document.createElement('div')
      block.className = 'lintje-prose'
      block.innerHTML = `<pre><code>first</code></pre>${HTML}`
      document.body.append(element, block)
      await element.updateComplete

      for (const root of [element.shadowRoot!.querySelector('.lintje-prose')!, block]) {
        const top = (selector: string): string =>
          getComputedStyle(root.querySelector(selector)!).marginTop
        expect(top('ul')).not.toBe('0px')
        expect(top('blockquote')).toBe(top('ul'))
        expect(top('blockquote + pre')).toBe(top('ul'))
      }
      // The first block of a text starts at its top, without the browser's margin.
      expect(getComputedStyle(block.firstElementChild!).marginTop).toBe('0px')
    })
  }
})
