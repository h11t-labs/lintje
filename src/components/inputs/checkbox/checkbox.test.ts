/**
 * The checkbox's count: a muted figure at the row's end, read with the label; 0 mutes the label,
 * `null` and `undefined` draw nothing.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import './checkbox'
import type { LintjeCheckbox } from './checkbox'

async function mount(props: Partial<LintjeCheckbox> = {}): Promise<LintjeCheckbox> {
  const element = document.createElement('lintje-checkbox') as LintjeCheckbox
  Object.assign(element, { label: 'Dataproducten' }, props)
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

describe('lintje-checkbox, count', () => {
  it('draws the count at the end of the row, inside the label that names the box', async () => {
    const element = await mount({ count: 1234 })
    const count = element.shadowRoot!.querySelector('.lintje-choice__count')!
    expect(count.closest('label')).not.toBeNull()
    expect(name(element)).toMatch(/^Dataproducten ?, 1\.234$/)
  })

  it('draws nothing for undefined and for null, never a 0', async () => {
    for (const count of [undefined, null]) {
      const element = await mount({ count })
      expect(element.shadowRoot!.querySelector('.lintje-choice__count')).toBeNull()
      expect(name(element)).toBe('Dataproducten')
    }
  })

  it('mutes the label at 0, and the box still works', async () => {
    const element = await mount({ count: 0 })
    expect(element.shadowRoot!.querySelector('.lintje-choice__label')!.classList).toContain(
      'is-empty',
    )
    expect(name(element)).toMatch(/, 0$/)
    element.shadowRoot!.querySelector('input')!.click()
    expect(element.checked).toBe(true)
  })

  it('takes the count from its attribute', async () => {
    const element = document.createElement('lintje-checkbox') as LintjeCheckbox
    element.setAttribute('label', 'Dataproducten')
    element.setAttribute('count', '5')
    document.body.append(element)
    await element.updateComplete
    expect(element.count).toBe(5)
  })

  it('marks the row for one line on `truncate`, and not without it', async () => {
    const plain = await mount({ count: 5 })
    expect(plain.shadowRoot!.querySelector('.lintje-choice--truncate')).toBeNull()
    const cut = await mount({ count: 5, truncate: true })
    expect(cut.hasAttribute('truncate')).toBe(true)
    expect(
      cut.shadowRoot!.querySelector('.lintje-choice--truncate > .lintje-choice__label'),
    ).not.toBeNull()
  })
})

describe('lintje-checkbox, mark', () => {
  it('draws the tick and the dash as 16 px icons, not as characters of the font', async () => {
    for (const indeterminate of [false, true]) {
      const element = await mount({
        checked: !indeterminate,
        indeterminate,
      } as Partial<LintjeCheckbox>)
      const mark = element.shadowRoot!.querySelector('.lintje-choice__mark')!
      expect(mark.textContent!.trim()).toBe('')
      expect(mark.querySelector('svg')?.getAttribute('width')).toBe('16')
    }
  })
})
