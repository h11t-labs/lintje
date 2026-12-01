/**
 * The outlined icon button answers the pointer as the secondary button does, the flat one as
 * the tertiary: the same background under the pointer, in both house styles and both modes.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import './icon-button'
import '../button/button'

type Lit = HTMLElement & { updateComplete: Promise<unknown> }

const PAIRS = [
  { variant: 'outlined', button: 'secondary' },
  { variant: 'flat', button: 'tertiary' },
]
const STYLES = ['classic', 'new']
const MODES = ['light', 'dark']

const inner = (element: Element): HTMLElement => element.shadowRoot!.querySelector('button')!

/** The background under the pointer, once the hover's transition has landed. */
async function hovered(element: Lit): Promise<string> {
  await userEvent.hover(inner(element))
  await Promise.all(
    inner(element)
      .getAnimations()
      .map((animation) => animation.finished),
  )
  return getComputedStyle(inner(element)).backgroundColor
}

afterEach(() => {
  document.body.replaceChildren()
  delete document.documentElement.dataset.styleVersion
  delete document.documentElement.dataset.mode
})

describe.each(STYLES)('lintje-icon-button in the %s house style', (style) => {
  describe.each(MODES)('in %s', (mode) => {
    it.each(PAIRS)('$variant hovers as the $button button', async ({ variant, button }) => {
      document.documentElement.dataset.styleVersion = style
      document.documentElement.dataset.mode = mode
      document.body.innerHTML = `<lintje-icon-button icon="functioneel-kruis" label="Sluiten" variant="${variant}"></lintje-icon-button>
        <lintje-button variant="${button}">Sluiten</lintje-button>`
      const [icon, plain] = [...document.body.children] as Lit[]
      await Promise.all([icon.updateComplete, plain.updateComplete])
      expect(await hovered(icon)).toBe(await hovered(plain))
    })
  })
})

describe('lintje-icon-button with href', () => {
  it('is a link with the name and the look of the button', async () => {
    document.body.innerHTML = `<lintje-icon-button icon="functioneel-bewerken" label="Bewerk deze pagina" variant="flat" href="/bewerk"></lintje-icon-button>
      <lintje-icon-button icon="functioneel-bewerken" label="Bewerk deze pagina" variant="flat"></lintje-icon-button>`
    const [link, plain] = [...document.body.children] as Lit[]
    await Promise.all([link.updateComplete, plain.updateComplete])
    const anchor = link.shadowRoot!.querySelector('a')!
    expect(anchor.getAttribute('href')).toBe('/bewerk')
    expect(anchor.getAttribute('aria-label')).toBe('Bewerk deze pagina')
    expect(link.shadowRoot!.querySelector('button')).toBeNull()
    for (const name of ['width', 'height', 'color', 'background-color', 'text-decoration-line']) {
      expect(getComputedStyle(anchor).getPropertyValue(name), name).toBe(
        getComputedStyle(inner(plain)).getPropertyValue(name),
      )
    }
  })

  it('stays a focusable link without href when it is disabled, like lintje-button', async () => {
    document.body.innerHTML = `<lintje-icon-button icon="functioneel-bewerken" label="Bewerk" href="/bewerk" disabled></lintje-icon-button>`
    const element = document.body.firstElementChild as Lit
    await element.updateComplete
    const anchor = element.shadowRoot!.querySelector('a')!
    expect(anchor.hasAttribute('href')).toBe(false)
    expect(anchor.getAttribute('role')).toBe('link')
    expect(anchor.getAttribute('tabindex')).toBe('0')
    expect(anchor.getAttribute('aria-disabled')).toBe('true')
  })

  it('ignores live, which needs the bars of a button', async () => {
    document.body.innerHTML = `<lintje-icon-button icon="functioneel-bewerken" label="Bewerk" href="/bewerk" live></lintje-icon-button>`
    const element = document.body.firstElementChild as Lit
    await element.updateComplete
    const anchor = element.shadowRoot!.querySelector('a')!
    expect(anchor.classList.contains('is-live')).toBe(false)
  })

  it('protects a new tab from the page it opened', async () => {
    document.body.innerHTML = `<lintje-icon-button icon="functioneel-bewerken" label="Bewerk" href="/bewerk" target="_blank"></lintje-icon-button>`
    const element = document.body.firstElementChild as Lit
    await element.updateComplete
    expect(element.shadowRoot!.querySelector('a')!.getAttribute('rel')).toBe('noopener noreferrer')
  })
})
