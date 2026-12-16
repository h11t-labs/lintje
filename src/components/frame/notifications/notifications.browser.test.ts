/** The host's own rules weigh the same, so only the real cascade tells which one wins. */
import { afterEach, describe, expect, it } from 'vitest'
import './notifications'

afterEach(() => document.body.replaceChildren())

describe('hidden', () => {
  it.each(['', 'variant="tab"'])('is not drawn with "%s" set', (attributes) => {
    document.body.innerHTML = `<lintje-notifications ${attributes}></lintje-notifications>`
    const element = document.querySelector('lintje-notifications') as HTMLElement
    expect(getComputedStyle(element).display).not.toBe('none')
    element.hidden = true
    expect(getComputedStyle(element).display).toBe('none')
  })
})
