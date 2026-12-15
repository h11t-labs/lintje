/** The find field in a browser: what appears while typing stays inside one box of fixed size. */
import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import './find'
import '../text-input/text-input'
import type { LintjeFind } from './find'

async function mount(props: Partial<LintjeFind> = {}): Promise<LintjeFind> {
  const element = Object.assign(document.createElement('lintje-find'), props)
  document.body.append(element)
  await element.updateComplete
  return element
}

const box = (element: LintjeFind): HTMLElement =>
  element.shadowRoot!.querySelector<HTMLElement>('.lintje-find')!

afterEach(() => {
  document.body.replaceChildren()
})

describe('lintje-find keeps its size', () => {
  it('grows neither wider nor higher when the count and the buttons appear', async () => {
    const element = await mount()
    const before = element.getBoundingClientRect()
    element.value = 'handmatige controle'
    element.total = 1248
    element.current = 128
    await element.updateComplete
    const after = element.getBoundingClientRect()
    expect(after.width).toBe(before.width)
    expect(after.height).toBe(before.height)
    const field = box(element).getBoundingClientRect()
    for (const part of element.shadowRoot!.querySelectorAll('.lintje-find__count, button')) {
      const rect = part.getBoundingClientRect()
      expect(rect.left).toBeGreaterThanOrEqual(field.left)
      expect(rect.right).toBeLessThanOrEqual(field.right)
    }
  })

  it('draws the focus ring round the whole box, not round the input', async () => {
    const element = await mount({ value: 'aanvraag', total: 7, current: 2 })
    const input = element.shadowRoot!.querySelector<HTMLInputElement>('input')!
    input.focus()
    expect(getComputedStyle(box(element)).outlineStyle).toBe('solid')
    expect(getComputedStyle(input).outlineStyle).toBe('none')
  })

  it('keeps the focus on a step button that loses its hits', async () => {
    const element = await mount({ value: 'aanvraag', total: 7, current: 2 })
    const next = element.shadowRoot!.querySelector<HTMLButtonElement>('.lintje-find__button--next')!
    next.focus()
    element.total = 0
    await element.updateComplete
    expect(element.shadowRoot!.activeElement).toBe(next)
    expect(next.getAttribute('aria-disabled')).toBe('true')
  })

  it('keeps the focus in the field when a step is pressed while typing', async () => {
    const element = await mount({ value: 'aanvraag', total: 7, current: 2 })
    const input = element.shadowRoot!.querySelector<HTMLInputElement>('input')!
    input.focus()
    await userEvent.click(element.shadowRoot!.querySelector('.lintje-find__button--next')!)
    expect(element.shadowRoot!.activeElement).toBe(input)
  })

  it('gives the focus to a step button pressed from elsewhere, never to the page', async () => {
    const element = await mount({ value: 'aanvraag', total: 7, current: 2 })
    const next = element.shadowRoot!.querySelector<HTMLButtonElement>('.lintje-find__button--next')!
    await userEvent.click(next)
    expect(element.shadowRoot!.activeElement).toBe(next)
    expect(next.matches(':focus-visible')).toBe(false)
  })
})

describe('the cross of lintje-find', () => {
  afterEach(() => {
    delete document.documentElement.dataset.mode
    delete document.documentElement.dataset.styleVersion
  })

  it.each([
    ['classic', 'light'],
    ['classic', 'dark'],
    ['new', 'light'],
    ['new', 'dark'],
  ])('is the search field’s, in %s %s', async (style, mode) => {
    document.documentElement.dataset.styleVersion = style
    document.documentElement.dataset.mode = mode
    const search = Object.assign(document.createElement('lintje-text-input'), {
      label: 'Zoeken',
      type: 'search',
      value: 'plan',
    })
    document.body.append(search)
    await search.updateComplete
    const find = await mount({ label: 'Zoeken', value: 'plan' })
    const drawing = async (cross: HTMLElement) => {
      const read = () => {
        const { color, backgroundColor, width, height } = getComputedStyle(cross)
        return { color, backgroundColor, width, height }
      }
      await userEvent.hover(document.body, { position: { x: 1, y: 1 } })
      const settled = () =>
        Promise.all(cross.getAnimations().map((animation) => animation.finished))
      await settled()
      const rest = read()
      await userEvent.hover(cross)
      await settled()
      return { name: cross.getAttribute('aria-label'), rest, hover: read() }
    }
    const cross = find.shadowRoot!.querySelector<HTMLElement>('.lintje-find__button--clear')!
    expect(await drawing(cross)).toEqual(
      await drawing(search.shadowRoot!.querySelector<HTMLElement>('.lintje-text-input__clear')!),
    )
    expect(cross.closest('lintje-tooltip')!.getAttribute('text')).toBe('Wissen')
  })
})
