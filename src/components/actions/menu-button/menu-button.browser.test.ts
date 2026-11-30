/**
 * `variant` is one look in every form of the menu button, and the button's own: the same fill and
 * line with text, as an icon alone and on `lintje-button`. Tertiary has no line in either house
 * style, enabled or disabled.
 */
import { afterEach, describe, expect, it } from 'vitest'
import './menu-button'
import '../button/button'

type Lit = HTMLElement & { updateComplete: Promise<unknown> }

const VARIANTS = ['primary', 'secondary', 'tertiary']
const STYLES = ['classic', 'new']
const MODES = ['light', 'dark']

const inner = (element: Element): HTMLElement => element.shadowRoot!.querySelector('button')!

function look(element: Element): string[] {
  const style = getComputedStyle(inner(element))
  return [style.backgroundColor, style.borderTopColor]
}

afterEach(() => {
  document.body.replaceChildren()
  delete document.documentElement.dataset.styleVersion
  delete document.documentElement.dataset.mode
})

describe.each(STYLES)('lintje-menu-button in the %s house style', (style) => {
  describe.each(MODES)('in %s', (mode) => {
    it.each(VARIANTS)('draws %s alike with text, as an icon and as a button', async (variant) => {
      document.documentElement.dataset.styleVersion = style
      document.documentElement.dataset.mode = mode
      document.body.innerHTML = `<lintje-menu-button variant="${variant}" label="Acties"></lintje-menu-button>
        <lintje-menu-button variant="${variant}" label="Meer acties" icon-only></lintje-menu-button>
        <lintje-menu-button variant="${variant}" label="Meer acties" icon-only size="compact"></lintje-menu-button>
        <lintje-button variant="${variant}">Acties</lintje-button>`
      const elements = [...document.body.children] as Lit[]
      await Promise.all(elements.map((element) => element.updateComplete))
      const [first, ...rest] = elements.map(look)
      for (const other of rest) expect(other).toEqual(first)
    })

    it('draws tertiary without a line, also disabled', async () => {
      document.documentElement.dataset.styleVersion = style
      document.documentElement.dataset.mode = mode
      document.body.innerHTML = `<lintje-button variant="tertiary">Wissen</lintje-button>
        <lintje-button variant="tertiary" disabled>Wissen</lintje-button>
        <lintje-menu-button variant="tertiary" label="Acties" disabled></lintje-menu-button>`
      const elements = [...document.body.children] as Lit[]
      await Promise.all(elements.map((element) => element.updateComplete))
      for (const element of elements) {
        expect(look(element)).toEqual(['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0)'])
      }
    })
  })
})
