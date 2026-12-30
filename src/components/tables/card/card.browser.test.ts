/** A card that is one link takes the secondary button's shape; any other card stays square. */
import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import './card'
import '../../actions/button/button'
import type { CardData, LintjeCard } from './card'

const PICTURE = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"/>'
const LINK: CardData = {
  id: 'a',
  title: 'Aanvragen',
  href: '#aanvragen',
  media: { src: PICTURE, alt: '' },
}

async function mount(style: 'classic' | 'new', data: CardData, layout = 'column') {
  document.documentElement.dataset.styleVersion = style
  const card = Object.assign(document.createElement('lintje-card'), { data, layout }) as LintjeCard
  const button = Object.assign(document.createElement('lintje-button'), {
    textContent: 'Delen',
    variant: 'secondary',
  })
  card.style.width = '480px'
  document.body.append(card, button)
  await card.updateComplete
  await button.updateComplete
  await expect.poll(() => card.dataset.styleVersion).toBe(style)
  const part = (element: HTMLElement, selector: string) =>
    element.shadowRoot!.querySelector<HTMLElement>(selector)!
  return { card, frame: part(card, '.lintje-card'), button: part(button, '.lintje-button'), part }
}

afterEach(() => {
  document.body.replaceChildren()
  document.documentElement.removeAttribute('data-style-version')
})

describe.each(['classic', 'new'] as const)('a card in the %s style', (style) => {
  it('has the corner and the edge of a secondary button when it is one link', async () => {
    const { frame, button } = await mount(style, LINK)
    expect(getComputedStyle(frame).borderTopLeftRadius).toBe(style === 'new' ? '4px' : '0px')
    expect(getComputedStyle(frame).borderRadius).toBe(getComputedStyle(button).borderRadius)
    expect(getComputedStyle(frame).borderTopColor).toBe(getComputedStyle(button).borderTopColor)
  })

  it('stays square with a grey edge when it carries actions', async () => {
    const { frame, button } = await mount(style, { ...LINK, actions: [{ label: 'Openen' }] })
    expect(getComputedStyle(frame).borderRadius).toBe('0px')
    expect(getComputedStyle(frame).borderTopColor).not.toBe(getComputedStyle(button).borderTopColor)
  })

  it('lets the picture follow the corner inside the edge', async () => {
    const inner = style === 'new' ? '3px' : '0px'
    const upright = await mount(style, LINK)
    const image = getComputedStyle(upright.part(upright.card, '.lintje-card__image'))
    expect([image.borderTopLeftRadius, image.borderBottomLeftRadius]).toEqual([inner, '0px'])
    const across = await mount(style, LINK, 'row')
    const side = getComputedStyle(across.part(across.card, '.lintje-card__image'))
    expect([side.borderBottomLeftRadius, side.borderTopRightRadius]).toEqual([inner, '0px'])
  })
})

it('takes the hover fill of a secondary button', async () => {
  const { card, frame, button } = await mount('new', LINK)
  await userEvent.hover(button)
  await expect.poll(() => getComputedStyle(button).backgroundColor).not.toBe('rgb(255, 255, 255)')
  await new Promise((resolve) => setTimeout(resolve, 400))
  const fill = getComputedStyle(button).backgroundColor
  await userEvent.hover(card)
  await expect.poll(() => getComputedStyle(frame).backgroundColor).toBe(fill)
})
