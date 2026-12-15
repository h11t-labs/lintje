/**
 * The outlined icon button answers the pointer as the secondary button does, the flat one as
 * the tertiary: the same background under the pointer, in both house styles and both modes.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import './icon-button'
import '../button/button'
import '../date-stepper/date-stepper'
import '../../content/audio-player/audio-player'
import '../../content/video-player/video-player'
import '../../frame/shell/shell'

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

/** The ink of a flat glyph, and of the arrows drawn like it, against the tertiary button's word. */
describe.each(STYLES)('the ink of a flat icon in the %s house style', (style) => {
  const ink = (element: Element, selector: string): string =>
    getComputedStyle(element.shadowRoot!.querySelector(selector)!).color

  it.each(MODES)('is the tertiary button’s in %s, at rest and under the pointer', async (mode) => {
    document.documentElement.dataset.styleVersion = style
    document.documentElement.dataset.mode = mode
    document.body.innerHTML = `<lintje-button variant="tertiary">Sluiten</lintje-button>
      <lintje-icon-button icon="functioneel-kruis" label="Sluiten" variant="flat"></lintje-icon-button>
      <lintje-date-stepper today="2026-12-07" open></lintje-date-stepper>`
    const [word, icon, stepper] = [...document.body.children] as Lit[]
    await Promise.all([word, icon, stepper].map((element) => element.updateComplete))
    const tertiary = ink(word, 'button')
    expect(ink(icon, 'button')).toBe(tertiary)
    expect(ink(stepper, '.lintje-date-stepper__step')).toBe(tertiary)
    expect(ink(stepper, '.lintje-month-head__nav')).toBe(tertiary)
    await hovered(icon)
    expect(ink(icon, 'button')).toBe(tertiary)
  })

  it('is the band’s on a band, as the tertiary button’s', async () => {
    document.documentElement.dataset.styleVersion = style
    document.body.innerHTML = `<div style="--lintje-button-tertiary-text: rgb(255, 255, 255); --lintje-button-tertiary-hover: rgb(1, 2, 3)">
        <lintje-icon-button icon="functioneel-kruis" label="Sluiten" variant="flat"></lintje-icon-button>
        <lintje-date-stepper today="2026-12-07"></lintje-date-stepper>
      </div>`
    const [icon, stepper] = [...document.body.firstElementChild!.children] as Lit[]
    await Promise.all([icon.updateComplete, stepper.updateComplete])
    expect(ink(icon, 'button')).toBe('rgb(255, 255, 255)')
    expect(ink(stepper, '.lintje-date-stepper__step')).toBe('rgb(255, 255, 255)')
    expect(await hovered(icon)).toBe('rgb(1, 2, 3)')
    expect(ink(icon, 'button')).toBe('rgb(255, 255, 255)')
  })
})

describe('the flat icon buttons among a bar’s own tools in the new house style', () => {
  /** The text colour, which the menus and the bell of these bars take. */
  const text = (): string => {
    const probe = document.createElement('i')
    probe.style.color = 'var(--color-text-primary)'
    document.body.append(probe)
    return getComputedStyle(probe).color
  }

  it.each(['lintje-audio-player', 'lintje-video-player'])(
    'keep the text colour of the menus in %s',
    async (tag) => {
      document.documentElement.dataset.styleVersion = 'new'
      const player = Object.assign(document.createElement(tag) as Lit, { name: 'Teamoverleg' })
      document.body.append(player)
      await player.updateComplete
      const tools = [
        ...player.shadowRoot!.querySelectorAll('.lintje-player__icon-button:not(.is-disabled)'),
      ]
      expect(tools.length).toBeGreaterThan(0)
      for (const tool of tools) expect(getComputedStyle(tool).color).toBe(text())
    },
  )

  it('keep the text colour of the bell in the bar beside a side menu', async () => {
    document.documentElement.dataset.styleVersion = 'new'
    const shell = document.createElement('lintje-shell')
    shell.data = {
      name: 'Aanvragen',
      layout: 'side',
      navigation: [{ label: 'Overzicht', href: '/', active: true }],
    }
    shell.innerHTML =
      '<lintje-icon-button slot="end" icon="functioneel-bewerken" label="Bewerk" variant="flat"></lintje-icon-button>'
    document.body.append(shell)
    await shell.updateComplete
    const icon = shell.firstElementChild as Lit
    await icon.updateComplete
    expect(getComputedStyle(inner(icon)).color).toBe(text())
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
