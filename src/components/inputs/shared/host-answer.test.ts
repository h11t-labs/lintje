/**
 * The host's answer inside its change handler: a choice it refuses is drawn as it was, and a text
 * field it clears commits the same words again.
 */
import { afterEach, describe, expect, it } from 'vitest'
import '../checkbox/checkbox'
import '../checkbox-group/checkbox-group'
import '../radio-group/radio-group'
import '../select/select'
import '../text-input/text-input'
import '../textarea/textarea'
import '../toggle/toggle'

type Field = HTMLElement & {
  value: unknown
  checked: boolean
  updateComplete: Promise<unknown>
  shadowRoot: ShadowRoot
}

const OPTIONS = ['a', 'b', 'c'].map((value) => ({ value, label: `Optie ${value}` }))

async function mount(tag: string, props: object): Promise<Field> {
  const element = Object.assign(document.createElement(tag), {
    label: 'Veld',
    ...props,
  }) as unknown as Field
  document.body.append(element)
  await settle(element)
  return element
}

async function settle(element: Field): Promise<void> {
  await element.updateComplete
  for (const row of element.shadowRoot.querySelectorAll('lintje-checkbox')) await row.updateComplete
}

/** The native controls, those in the rows of a group included. */
function controls(element: Field): HTMLInputElement[] {
  const rows = [...element.shadowRoot.querySelectorAll('lintje-checkbox')]
  const roots = rows.length ? rows.map((row) => row.shadowRoot!) : [element.shadowRoot]
  return roots.flatMap((root) => [
    ...root.querySelectorAll<HTMLInputElement>('input[type="checkbox"], input[type="radio"]'),
  ])
}

afterEach(() => document.body.replaceChildren())

describe('a choice the host refuses', () => {
  it.each([
    ['lintje-checkbox', { checked: false }, 0, [false]],
    ['lintje-toggle', { checked: false }, 0, [false]],
    ['lintje-checkbox-group', { options: OPTIONS, value: ['a', 'b'] }, 2, [true, true, false]],
    ['lintje-radio-group', { options: OPTIONS, value: 'a' }, 2, [true, false, false]],
  ])('is drawn as it was in %s', async (tag, props, at, drawn) => {
    const element = await mount(tag, props)
    element.addEventListener('lintje-change', () => Object.assign(element, props))
    // Twice: the second attempt starts from what the first left behind.
    for (let press = 0; press < 2; press++) {
      controls(element)[at]!.click()
      await settle(element)
      expect(controls(element).map((control) => control.checked)).toEqual(drawn)
    }
  })

  it('is drawn as it was in lintje-select', async () => {
    const element = await mount('lintje-select', { options: OPTIONS, value: 'a' })
    element.addEventListener('lintje-change', () => (element.value = 'a'))
    const select = element.shadowRoot.querySelector('select')!
    select.value = 'c'
    select.dispatchEvent(new Event('change', { bubbles: true }))
    await settle(element)
    expect(select.value).toBe('a')
  })
})

describe('a text field the host clears', () => {
  it.each(['lintje-text-input', 'lintje-textarea'])(
    'commits the same words again in %s',
    async (tag) => {
      const element = await mount(tag, { value: '' })
      const sent: unknown[] = []
      element.addEventListener('lintje-change', (event) =>
        sent.push((event as CustomEvent<{ value: unknown }>).detail.value),
      )
      const control = element.shadowRoot.querySelector<HTMLInputElement>('input, textarea')!
      const enter = async (): Promise<void> => {
        control.value = 'fiets'
        control.dispatchEvent(new Event('input', { bubbles: true }))
        await settle(element)
        control.dispatchEvent(new Event('change', { bubbles: true }))
        await settle(element)
      }
      await enter()
      element.value = ''
      await settle(element)
      await enter()
      expect(sent).toEqual(['fiets', 'fiets'])
    },
  )
})

describe('a select whose value names no option', () => {
  it('goes back to its first option when the host refuses', async () => {
    const element = await mount('lintje-select', { options: OPTIONS, value: '' })
    const native = element.shadowRoot.querySelector('select')!
    expect(native.value).toBe('a')
    element.addEventListener('lintje-change', () => Object.assign(element, { value: '' }))
    native.value = 'c'
    native.dispatchEvent(new Event('change', { bubbles: true }))
    await settle(element)
    expect(native.value).toBe('a')
  })
})
