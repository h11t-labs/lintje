/** The language choice: the button names the page's language, the list marks it, a choice tells. */
import { afterEach, describe, expect, it } from 'vitest'
import './language-nav'
import type { LintjeLanguageNav } from './language-nav'

const LANGUAGES = [
  { code: 'nl', label: 'Nederlands', href: '/nl' },
  { code: 'en', label: 'English', href: '/en' },
  { code: 'fy', label: 'Frysk' },
]

async function mount(props: Partial<LintjeLanguageNav> = {}): Promise<LintjeLanguageNav> {
  const element = Object.assign(document.createElement('lintje-language-nav'), {
    languages: LANGUAGES,
    current: 'nl',
    ...props,
  })
  document.body.append(element)
  await element.updateComplete
  return element
}

afterEach(() => document.body.replaceChildren())

describe('lintje-language-nav', () => {
  it('names the current language on its button, in that language', async () => {
    const root = (await mount()).shadowRoot!
    const button = root.querySelector('.lintje-language-nav__button')!
    expect(button.textContent!.trim()).toBe('Nederlands')
    expect(button.getAttribute('lang')).toBe('nl')
    expect(button.getAttribute('aria-label')).toBe('Taal: Nederlands')
    expect(button.getAttribute('aria-haspopup')).toBe('menu')
    expect(button.getAttribute('aria-expanded')).toBe('false')
  })

  it('draws nothing while the current language is not among the languages', async () => {
    const element = await mount({ current: 'de' })
    expect(element.shadowRoot!.querySelector('.lintje-language-nav')).toBeNull()
  })

  it('lists every language with its own lang, the current one checked and filled', async () => {
    const element = await mount()
    element.open = true
    await element.updateComplete
    const rows = [...element.shadowRoot!.querySelectorAll('.lintje-language-nav__row')]
    expect(rows.map((row) => row.getAttribute('lang'))).toEqual(['nl', 'en', 'fy'])
    expect(rows.map((row) => row.getAttribute('aria-checked'))).toEqual(['true', 'false', 'false'])
    expect(rows[0]!.classList.contains('is-current')).toBe(true)
    expect(rows.map((row) => row.localName)).toEqual(['a', 'a', 'button'])
    expect(rows[1]!.getAttribute('href')).toBe('/en')
  })

  it('moves to the next language that starts with a typed letter', async () => {
    const element = await mount()
    element.open = true
    await element.updateComplete
    const root = element.shadowRoot!
    const list = root.querySelector('[role="menu"]')!
    const rows = [...root.querySelectorAll<HTMLElement>('.lintje-language-nav__row')]
    rows[0]!.focus()
    list.dispatchEvent(new KeyboardEvent('keydown', { key: 'e', bubbles: true }))
    expect(root.activeElement).toBe(rows[1])
    list.dispatchEvent(new KeyboardEvent('keydown', { key: 'F', bubbles: true }))
    expect(root.activeElement).toBe(rows[2])
    list.dispatchEvent(new KeyboardEvent('keydown', { key: 'q', bubbles: true }))
    expect(root.activeElement).toBe(rows[2])
  })

  it('puts Shift+Tab on the button itself, before the closing list takes its row away', async () => {
    const element = await mount()
    element.open = true
    await element.updateComplete
    const root = element.shadowRoot!
    const row = root.querySelector<HTMLElement>('.lintje-language-nav__row')!
    row.focus()
    const tab = new KeyboardEvent('keydown', {
      key: 'Tab',
      shiftKey: true,
      bubbles: true,
      cancelable: true,
    })
    row.dispatchEvent(tab)
    expect(tab.defaultPrevented).toBe(true)
    expect(root.activeElement).toBe(root.querySelector('.lintje-language-nav__button'))
    expect(element.open).toBe(false)
  })

  it('tells the choice, follows the link as lintje-navigate, and closes', async () => {
    const element = await mount()
    element.open = true
    await element.updateComplete
    const heard: unknown[] = []
    element.addEventListener('lintje-language-change', (event) => {
      heard.push((event as CustomEvent<{ code: string }>).detail.code)
    })
    element.addEventListener('lintje-navigate', (event) => {
      heard.push((event as CustomEvent<{ href: string }>).detail.href)
      event.preventDefault()
    })
    element.shadowRoot!.querySelectorAll<HTMLElement>('.lintje-language-nav__row')[1]!.click()
    await element.updateComplete
    expect(heard).toEqual(['en', '/en'])
    expect(element.open).toBe(false)
  })

  it('sends the chosen code as value, with code as its old name', async () => {
    const element = await mount()
    element.open = true
    await element.updateComplete
    const details: unknown[] = []
    element.addEventListener('lintje-language-change', (event) => {
      details.push((event as CustomEvent).detail)
    })
    element.addEventListener('lintje-navigate', (event) => event.preventDefault())
    element.shadowRoot!.querySelectorAll<HTMLElement>('.lintje-language-nav__row')[1]!.click()
    expect(details).toEqual([{ value: 'en', code: 'en' }])
  })
})

it('reports no change for a language opened in a new tab', async () => {
  const element = await mount()
  element.open = true
  await element.updateComplete
  const heard: string[] = []
  element.addEventListener('lintje-language-change', () => heard.push('change'))
  const row = element.shadowRoot!.querySelectorAll('.lintje-language-nav__row')[1]!
  const click = new MouseEvent('click', {
    bubbles: true,
    cancelable: true,
    metaKey: true,
    ctrlKey: true,
  })
  row.dispatchEvent(click)
  expect(heard).toEqual([])
  expect(click.defaultPrevented).toBe(false)
})
