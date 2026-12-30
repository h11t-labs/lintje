/** The select shows its value, also where the options and the value change in one update. */
import { afterEach, describe, expect, it } from 'vitest'
import './select'
import type { LintjeSelect } from './select'

const options = (...values: string[]) => values.map((value) => ({ value, label: `Optie ${value}` }))

async function mount(props: Partial<LintjeSelect>): Promise<LintjeSelect> {
  const element = Object.assign(document.createElement('lintje-select'), props)
  document.body.append(element)
  await element.updateComplete
  return element
}
const native = (element: LintjeSelect) => element.renderRoot.querySelector('select')!

afterEach(() => document.body.replaceChildren())

describe('lintje-select', () => {
  it('shows a value that comes with new options', async () => {
    const element = await mount({ options: options('a', 'b'), value: 'b' })
    expect(native(element).value).toBe('b')
    Object.assign(element, { options: options('c', 'd', 'e'), value: 'd' })
    await element.updateComplete
    expect(native(element).value).toBe('d')
  })

  it('keeps its value when the options around it change', async () => {
    const element = await mount({ options: options('a', 'b'), value: 'b' })
    element.options = options('x', 'a', 'b')
    await element.updateComplete
    expect(native(element).value).toBe('b')
    element.options = options('b')
    await element.updateComplete
    expect(native(element).value).toBe('b')
  })

  it('shows a value whose option comes later', async () => {
    const element = await mount({ options: [], value: 'b' })
    element.options = options('a', 'b')
    await element.updateComplete
    expect(native(element).value).toBe('b')
  })
})
