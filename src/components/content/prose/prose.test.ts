import { afterEach, describe, expect, it } from 'vitest'
import './prose'

afterEach(() => document.body.replaceChildren())

describe('lintje-prose content', () => {
  it('shows html, not the slot, when both are there', async () => {
    const element = Object.assign(document.createElement('lintje-prose'), {
      html: '<p>Uit html</p>',
    })
    element.innerHTML = '<p>Uit de slot</p>'
    document.body.append(element)
    await element.updateComplete
    expect(element.shadowRoot!.querySelector('slot')).toBeNull()
    expect(element.shadowRoot!.textContent).toContain('Uit html')
  })

  it('wraps a table once, also when the element draws again', async () => {
    const element = document.createElement('lintje-prose')
    element.html = '<table><tbody><tr><td>Centrum</td><td>12 min</td></tr></tbody></table>'
    document.body.append(element)
    await element.updateComplete
    const root = element.shadowRoot!.querySelector('.lintje-prose')!
    element.tone = 'muted'
    await element.updateComplete
    expect(root.querySelectorAll('.lintje-prose__table')).toHaveLength(1)
    expect(root.querySelector('.lintje-prose__table > table')).not.toBeNull()
  })
})
