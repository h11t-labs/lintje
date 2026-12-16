/** Where a cell stands: its span and its phone place, written inline for `span.css`. */
import { afterEach, describe, expect, it } from 'vitest'
import './grid-item'

afterEach(() => {
  document.body.innerHTML = ''
})

async function item(attributes: Record<string, string> = {}) {
  const element = document.createElement('lintje-grid-item')
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value)
  element.innerHTML = '<p>Inhoud</p>'
  document.body.append(element)
  await element.updateComplete
  return element
}

describe('lintje-grid-item', () => {
  it('writes no span without one, and its span when set', async () => {
    const element = await item()
    expect(element.style.getPropertyValue('--lintje-span')).toBe('')
    element.span = 4
    await element.updateComplete
    expect(element.style.getPropertyValue('--lintje-span')).toBe('4')
    expect(element.getAttribute('span')).toBe('4')
    element.span = undefined
    await element.updateComplete
    expect(element.style.getPropertyValue('--lintje-span')).toBe('')
  })

  it('keeps its phone span within the phone’s four columns', async () => {
    const element = await item({ 'span-mobile': '9' })
    expect(element.style.getPropertyValue('--lintje-span-mobile')).toBe('4')
    element.spanMobile = 0.2
    await element.updateComplete
    expect(element.style.getPropertyValue('--lintje-span-mobile')).toBe('1')
  })

  it('writes its phone order and reflects whether it shows', async () => {
    const element = await item({ 'order-mobile': '-1', 'hide-desktop': '' })
    expect(element.style.getPropertyValue('--lintje-order-mobile')).toBe('-1')
    expect(element.hideDesktop).toBe(true)
    element.hideMobile = true
    await element.updateComplete
    expect(element.hasAttribute('hide-mobile')).toBe(true)
  })

  it('draws its content through one slot', async () => {
    const element = await item()
    expect(element.shadowRoot!.querySelector('slot')!.assignedElements()).toHaveLength(1)
  })
})
