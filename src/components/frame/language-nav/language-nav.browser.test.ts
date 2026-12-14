/** The language menu with real keys: Space chooses a row, as in every Lintje menu. */
import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { deepActiveElement } from '../../../core/focus'
import './language-nav'
import type { LintjeLanguageNav } from './language-nav'

const LANGUAGES = [
  { code: 'nl', label: 'Nederlands', href: '#nl' },
  { code: 'en', label: 'English', href: '#en' },
  { code: 'fy', label: 'Frysk' },
]

async function mount(): Promise<{ element: LintjeLanguageNav; chosen: string[] }> {
  const element = Object.assign(document.createElement('lintje-language-nav'), {
    languages: LANGUAGES,
    current: 'nl',
  })
  const chosen: string[] = []
  element.addEventListener('lintje-language-change', (event) =>
    chosen.push((event as CustomEvent<{ code: string }>).detail.code),
  )
  // The host routes: the test frame stays where it is.
  element.addEventListener('lintje-navigate', (event) => event.preventDefault())
  document.body.append(element)
  await element.updateComplete
  return { element, chosen }
}

async function openOn(element: LintjeLanguageNav, label: string): Promise<void> {
  element.shadowRoot!.querySelector<HTMLElement>('.lintje-language-nav__button')!.focus()
  await userEvent.keyboard('{ArrowDown}')
  await expect.poll(() => deepActiveElement()?.textContent?.trim()).toBe('Nederlands')
  while (deepActiveElement()?.textContent?.trim() !== label) await userEvent.keyboard('{ArrowDown}')
}

afterEach(() => document.body.replaceChildren())

describe('lintje-language-nav with the keyboard', () => {
  it('chooses a row that links with Space, once', async () => {
    const { element, chosen } = await mount()
    await openOn(element, 'English')
    await userEvent.keyboard('{ }')
    await expect.poll(() => chosen).toEqual(['en'])
    expect(element.open).toBe(false)
  })

  it('chooses a row without a link with Space, once', async () => {
    const { element, chosen } = await mount()
    await openOn(element, 'Frysk')
    await userEvent.keyboard('{ }')
    await expect.poll(() => chosen).toEqual(['fy'])
  })
})
