/** The skeleton holds the size of what it stands for, on the host; its shimmer is hidden. */
import { afterEach, describe, expect, it } from 'vitest'
import './skeleton'

afterEach(() => {
  document.body.innerHTML = ''
})

async function skeleton(attributes: Record<string, string> = {}) {
  const element = document.createElement('lintje-skeleton')
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value)
  document.body.append(element)
  await element.updateComplete
  return element
}

describe('lintje-skeleton', () => {
  it('is the full width and 12 px high when unset', async () => {
    const element = await skeleton()
    expect(element.style.width).toBe('100%')
    expect(element.style.height).toBe('12px')
  })

  it('reads a number as pixels and keeps a CSS length as it is', async () => {
    const element = await skeleton({ width: '120', height: '2rem' })
    expect(element.style.width).toBe('120px')
    expect(element.style.height).toBe('2rem')
    element.width = 40
    element.height = '50%'
    await element.updateComplete
    expect(element.style.width).toBe('40px')
    expect(element.style.height).toBe('50%')
  })

  it('hides its shimmer from a screen reader', async () => {
    const element = await skeleton()
    const shimmer = element.shadowRoot!.querySelector('.lintje-skeleton')
    expect(shimmer?.getAttribute('aria-hidden')).toBe('true')
  })
})
