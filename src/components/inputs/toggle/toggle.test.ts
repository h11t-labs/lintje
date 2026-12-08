/** The switch's count: read with its label, muted at 0, nothing for `null`. */
import { beforeEach, describe, expect, it } from 'vitest'
import './toggle'
import type { LintjeToggle } from './toggle'

async function mount(props: Partial<LintjeToggle> = {}): Promise<LintjeToggle> {
  const element = document.createElement('lintje-toggle') as LintjeToggle
  Object.assign(element, { label: 'Mijn favorieten' }, props)
  document.body.append(element)
  await element.updateComplete
  return element
}

/** The label's text without what is hidden from a reader: the name the box gets. */
function name(element: HTMLElement): string {
  const label = element.shadowRoot!.querySelector('label')!.cloneNode(true) as HTMLElement
  for (const hidden of label.querySelectorAll('[aria-hidden="true"]')) hidden.remove()
  return label.textContent!.replace(/\s+/g, ' ').trim()
}

beforeEach(() => {
  document.body.innerHTML = ''
})

describe('lintje-toggle, count', () => {
  it('reads the count with the label of the switch', async () => {
    const element = await mount({ count: 2 })
    expect(name(element)).toMatch(/^Mijn favorieten ?, 2$/)
    expect(element.shadowRoot!.querySelector('input')!.getAttribute('role')).toBe('switch')
  })

  it('draws nothing for null', async () => {
    const element = await mount({ count: null })
    expect(element.shadowRoot!.querySelector('.lintje-choice__count')).toBeNull()
  })

  it('mutes the label at 0 and still switches', async () => {
    const element = await mount({ count: 0 })
    expect(element.shadowRoot!.querySelector('.lintje-choice__label')!.classList).toContain(
      'is-empty',
    )
    element.shadowRoot!.querySelector('input')!.click()
    expect(element.checked).toBe(true)
  })
})
