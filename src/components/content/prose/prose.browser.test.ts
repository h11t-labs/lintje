/**
 * The same HTML looks the same in `lintje-prose` and in a block with `class="lintje-prose"` under
 * `dist-elements/prose.css`, in both house styles: the page's sheet is the element's, not a copy.
 */
import { afterAll, afterEach, describe, expect, it } from 'vitest'
import { page } from 'vitest/browser'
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
  <div class="lintje-prose__table" tabindex="0" role="region" aria-label="Tabel"><table><thead><tr><th>Kolom</th></tr></thead><tbody><tr><td>12</td></tr></tbody></table></div>
  <hr>`

const NARROW = `<table><tbody><tr><td>Centrum</td><td>12 min</td></tr></tbody></table>`
const WIDE_LINE = 'x'.repeat(400)
const WIDE_WORD = 'y'.repeat(400)
const LONG =
  'GET /api/loketten/centrum/wachttijd?van=2026-10-01&amp;tot=2026-10-07&amp;per=kwartier'
/** HTML whose code block and table scroll, so the element gives both their Tab stop and ring. */
const WIDE_HTML = HTML.replace('const a = 1', WIDE_LINE).replace(
  '<td>12</td>',
  `<td>${WIDE_WORD}</td>`,
)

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
    ['a', 'pre', '.lintje-prose__table'].map((tag) => {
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
      element.html = WIDE_HTML
      const block = document.createElement('div')
      block.className = 'lintje-prose'
      block.innerHTML = WIDE_HTML
      document.body.append(element, block)
      await element.updateComplete

      const inner = element.shadowRoot!.querySelector('.lintje-prose')!
      await expect.poll(() => inner.querySelector('pre')!.getAttribute('tabindex')).toBe('0')
      expect(look(block)).toEqual(look(inner))
      expect(rings(block)).toEqual(rings(inner))
    })
  }
})

describe('HTML in the slot', () => {
  for (const style of ['classic', 'new']) {
    for (const mode of ['light', 'dark']) {
      it(`draws as html does, in the ${style} house style, ${mode}`, async () => {
        document.documentElement.dataset.styleVersion = style
        document.documentElement.dataset.mode = mode
        document.head.append(hostSheet, sheet)
        const element = document.createElement('lintje-prose') as LintjeProse
        element.html = WIDE_HTML
        const slotted = document.createElement('lintje-prose') as LintjeProse
        slotted.innerHTML = WIDE_HTML
        document.body.append(element, slotted)
        await Promise.all([element.updateComplete, slotted.updateComplete])

        const inner = element.shadowRoot!.querySelector('.lintje-prose')!
        await expect.poll(() => slotted.querySelector('pre')!.getAttribute('tabindex')).toBe('0')
        await expect.poll(() => inner.querySelector('pre')!.getAttribute('tabindex')).toBe('0')
        expect(look(slotted)).toEqual(look(inner))
        expect(rings(slotted)).toEqual(rings(inner))
        delete document.documentElement.dataset.mode
      })
    }
  }

  it('is muted as html is', async () => {
    document.head.append(sheet)
    const element = Object.assign(document.createElement('lintje-prose'), {
      html: HTML,
      tone: 'muted',
    })
    const slotted = Object.assign(document.createElement('lintje-prose'), { tone: 'muted' })
    slotted.innerHTML = HTML
    document.body.append(element, slotted)
    await Promise.all([element.updateComplete, slotted.updateComplete])
    expect(look(slotted)).toEqual(look(element.shadowRoot!.querySelector('.lintje-prose')!))
  })

  it('gives a code block and a table a Tab stop only while it scrolls, and wraps the table once', async () => {
    document.head.append(sheet)
    const slotted = document.createElement('lintje-prose') as LintjeProse
    slotted.style.width = '320px'
    slotted.innerHTML = `<pre><code>const a = 1</code></pre>${NARROW}<pre><code>${LONG}</code></pre><pre><code>${LONG}</code></pre>`
    document.body.append(slotted)
    await slotted.updateComplete
    await expect.poll(() => slotted.querySelector('.lintje-prose__table')).toBeTruthy()
    const [short, wide, wider] = slotted.querySelectorAll('pre')
    await expect.poll(() => wide!.getAttribute('aria-label')).toBe('Codeblok')
    expect(wider!.getAttribute('aria-label')).toBe('Codeblok 2')
    for (const fits of [short!, slotted.querySelector('.lintje-prose__table')!]) {
      expect(fits.hasAttribute('tabindex')).toBe(false)
      expect(fits.hasAttribute('role')).toBe(false)
      expect(fits.hasAttribute('aria-label')).toBe(false)
    }
    slotted.tone = 'muted'
    await slotted.updateComplete
    expect(slotted.querySelectorAll('.lintje-prose__table')).toHaveLength(1)
  })

  it('shows html, not the slot, when both are there', async () => {
    const element = Object.assign(document.createElement('lintje-prose'), {
      html: '<p>Uit html</p>',
    })
    element.innerHTML = '<p>Uit de slot</p>'
    document.body.append(element)
    await element.updateComplete
    expect(element.shadowRoot!.querySelector('slot')).toBeNull()
    expect(element.shadowRoot!.textContent).toContain('Uit html')
  })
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

const WIDE_TABLE = `
  <table>
    <thead><tr><th>Sleutel</th><th>Standaard</th><th>Betekenis</th></tr></thead>
    <tbody><tr>
      <td><code>organisation_name_in_the_header</code></td>
      <td><code>"Rijksoverheid"</code></td>
      <td>De naam naast het embleem</td>
    </tr></tbody>
  </table>`

afterAll(() => page.viewport(1280, 900))

describe('a table in prose', () => {
  /** The element and a block on the page, each with `html`; the page writes the wrapper itself. */
  async function mount(html: string): Promise<HTMLElement[]> {
    document.head.append(sheet)
    const element = document.createElement('lintje-prose') as LintjeProse
    element.html = html
    const block = document.createElement('div')
    block.className = 'lintje-prose'
    block.innerHTML = `<div class="lintje-prose__table" tabindex="0" role="region" aria-label="Tabel">${html}</div>`
    document.body.append(element, block)
    await element.updateComplete
    return [element.shadowRoot!.querySelector<HTMLElement>('.lintje-prose')!, block]
  }

  it('scrolls in its own area at 390 px, and the page stays as wide as the screen', async () => {
    await page.viewport(390, 844)
    for (const root of await mount(WIDE_TABLE)) {
      const wrapper = root.querySelector<HTMLElement>('.lintje-prose__table')!
      expect(wrapper.scrollWidth).toBeGreaterThan(wrapper.clientWidth)
    }
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth)
  })

  it('fills the column when it is narrower', async () => {
    await page.viewport(1280, 900)
    for (const root of await mount(NARROW)) {
      expect(root.querySelector('table')!.getBoundingClientRect().width).toBe(
        root.getBoundingClientRect().width,
      )
    }
  })

  it('wraps a table once, also when the element draws again', async () => {
    const [root] = await mount(NARROW)
    const element = (root!.getRootNode() as ShadowRoot).host as LintjeProse
    element.tone = 'muted'
    await element.updateComplete
    expect(root!.querySelectorAll('.lintje-prose__table')).toHaveLength(1)
    expect(root!.querySelector('.lintje-prose__table > table')).not.toBeNull()
  })
})

const ADDRESS =
  'https://www.voorbeeld.example/documenten/rapportages/2026/kwartaal-drie/bijlagen/overzicht-wachttijden-per-loket.pdf'
const LONG_WORD = `
  <p>De gegevens staan op ${ADDRESS} en worden elke week bijgewerkt.</p>
  <ul><li>${ADDRESS}</li></ul>
  <p>Zet <code>${ADDRESS}</code> in het bestand.</p>
  <pre><code>GET ${ADDRESS}</code></pre>`

describe('a long word in prose', () => {
  for (const style of ['classic', 'new']) {
    it(`breaks at the edge of the column at 320 px, in the ${style} house style`, async () => {
      await page.viewport(320, 700)
      document.documentElement.dataset.styleVersion = style
      document.head.append(sheet)
      const element = document.createElement('lintje-prose') as LintjeProse
      element.html = LONG_WORD
      const block = document.createElement('div')
      block.className = 'lintje-prose'
      block.innerHTML = LONG_WORD
      document.body.append(element, block)
      await element.updateComplete

      for (const root of [element.shadowRoot!.querySelector('.lintje-prose')!, block]) {
        for (const node of root.querySelectorAll<HTMLElement>('p, li')) {
          expect(node.scrollWidth).toBeLessThanOrEqual(node.clientWidth)
        }
        const pre = root.querySelector<HTMLElement>('pre')!
        expect(pre.scrollWidth).toBeGreaterThan(pre.clientWidth)
      }
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth)
    })
  }
})
