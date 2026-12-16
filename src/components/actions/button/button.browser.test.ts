/** The host's own rules weigh the same, so only the real cascade tells which one wins. */
import { afterEach, describe, expect, it } from 'vitest'
import './button'

afterEach(() => document.body.replaceChildren())

describe('a hidden button', () => {
  it.each(['', 'block', 'span="full"'])('is not drawn with "%s" set', (attributes) => {
    document.body.innerHTML = `<lintje-button label="Opslaan" ${attributes}></lintje-button>`
    const button = document.querySelector('lintje-button') as HTMLElement
    expect(getComputedStyle(button).display).not.toBe('none')
    button.hidden = true
    expect(getComputedStyle(button).display).toBe('none')
  })
})
