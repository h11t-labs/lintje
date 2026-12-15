/**
 * What the windows share: one colour of the title in the dialog and the modal, in both house
 * styles, light and dark, and the gap of a form between the fields in the dialog and the drawer.
 */
import { afterEach, describe, expect, it } from 'vitest'
import '../overlays/dialog/dialog'
import '../overlays/drawer/drawer'
import '../overlays/modal/modal'
import { frames } from '../../core/test-frames'

type Window = HTMLElement & { open: boolean; heading: string; updateComplete: Promise<unknown> }

async function mount(tag: string, props: Partial<Window> = {}): Promise<Window> {
  const element = Object.assign(document.createElement(tag) as Window, {
    heading: 'Aanvraag',
    ...props,
  })
  document.body.append(element)
  element.open = true
  await element.updateComplete
  await frames()
  return element
}

/** The colour a token resolves to inside the element's own root. */
function token(element: HTMLElement, name: string): string {
  const probe = document.createElement('i')
  probe.style.color = `var(${name})`
  element.shadowRoot!.append(probe)
  const colour = getComputedStyle(probe).color
  probe.remove()
  return colour
}

const shadow = (element: HTMLElement, selector: string): HTMLElement =>
  element.shadowRoot!.querySelector<HTMLElement>(selector)!

afterEach(() => {
  document.body.replaceChildren()
  delete document.documentElement.dataset.styleVersion
  document.documentElement.dataset.mode = 'light'
})

describe('the title of a window', () => {
  it.each(
    (['classic', 'new'] as const).flatMap((style) =>
      (['light', 'dark'] as const).map((mode) => [style, mode] as const),
    ),
  )('is one colour in the dialog and the modal, %s %s', async (style, mode) => {
    document.documentElement.dataset.mode = mode
    if (style === 'new') document.documentElement.dataset.styleVersion = 'new'
    const dialog = await mount('lintje-dialog')
    const modal = await mount('lintje-modal')
    const colour = getComputedStyle(shadow(modal, '.lintje-modal__title')).color
    expect(getComputedStyle(shadow(dialog, '.lintje-dialog__heading')).color).toBe(colour)
    expect(colour).toBe(
      token(modal, style === 'new' ? '--color-accent-text' : '--color-text-primary'),
    )
  })
})

describe('the fields in a window', () => {
  it.each(['lintje-dialog', 'lintje-drawer'])('stand a form’s gap apart in %s', async (tag) => {
    const element = document.createElement(tag) as Window
    element.heading = 'Aanvraag'
    for (const height of ['40px', '48px']) {
      const field = document.createElement('div')
      field.style.height = height
      element.append(field)
    }
    document.body.append(element)
    element.open = true
    await element.updateComplete
    await frames()
    const [first, second] = [...element.children].map((field) => field.getBoundingClientRect())
    expect(second.top - first.bottom).toBe(20)
  })
})
