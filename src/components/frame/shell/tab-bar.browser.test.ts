/** On a phone one tab's sheet makes way for another's, in one tap, and the focus goes along. */
import { afterEach, describe, expect, it } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import { deepActiveElement } from '../../../core/focus'
import './shell'
import type { LintjeShell } from './shell'

type Part = 'menu' | 'notifications' | 'user'

async function mount(): Promise<LintjeShell> {
  await page.viewport(390, 800)
  const shell = document.createElement('lintje-shell')
  shell.setAttribute('mobile-tabs', '')
  shell.setAttribute('tab-parts', 'notifications user menu')
  shell.data = {
    name: 'Aanvragen',
    navigation: [
      { label: 'Start', href: '#start', active: true },
      { label: 'Aanvragen', href: '#aanvragen' },
      { label: 'Beheer', links: [{ label: 'Gebruikers', href: '#gebruikers' }] },
    ],
    user: { name: 'M. de Vries' },
    userMenu: [{ value: 'profiel', label: 'Profiel' }],
    notifications: [{ id: '1', title: 'Nieuwe aanvraag', when: 'vandaag', unread: true }],
  } as LintjeShell['data']
  document.body.append(shell)
  await shell.updateComplete
  return shell
}

const host = (shell: LintjeShell, part: Part): (HTMLElement & { open: boolean }) | null =>
  shell.shadowRoot!.querySelector(`.lintje-tab-bar lintje-${part === 'user' ? 'user-menu' : part}`)
const tab = (shell: LintjeShell, part: Part): HTMLElement =>
  part === 'menu'
    ? shell.shadowRoot!.querySelector<HTMLElement>('.lintje-tab-bar__tab--menu')!
    : host(shell, part)!.shadowRoot!.querySelector<HTMLElement>('.lintje-tab-bar__tab')!
const open = (shell: LintjeShell): Part[] =>
  (['menu', 'notifications', 'user'] as const).filter((part) =>
    part === 'menu'
      ? (shell as unknown as { menuOpen: boolean }).menuOpen
      : host(shell, part)!.open,
  )
/** Whose sheet, not whose tab, holds the focus. */
const focused = (shell: LintjeShell): Part | null => {
  const active = deepActiveElement()
  if (!active || active.matches('.lintje-tab-bar__tab')) return null
  const root = active.getRootNode() as ShadowRoot
  if (root.host === shell) return active!.closest('#lintje-mobile-menu-panel') ? 'menu' : null
  if (root.host === host(shell, 'user')) return 'user'
  return root.host === host(shell, 'notifications') ? 'notifications' : null
}
const settled = () => new Promise((resolve) => setTimeout(resolve, 100))

afterEach(() => {
  document.body.replaceChildren()
  window.location.hash = ''
})

describe('a tap on another tab while a sheet is open', () => {
  const parts: Part[] = ['menu', 'notifications', 'user']
  it.each(parts.flatMap((from) => parts.filter((to) => to !== from).map((to) => [from, to])))(
    'goes from %s to %s at once',
    async (from, to) => {
      const shell = await mount()
      await userEvent.click(tab(shell, from!))
      await settled()
      expect(open(shell)).toEqual([from])
      await userEvent.click(tab(shell, to!))
      await settled()
      expect(open(shell)).toEqual([to])
      expect(focused(shell)).toBe(to)
      await userEvent.keyboard('{Escape}')
      await settled()
      expect(open(shell)).toEqual([])
      expect(deepActiveElement()).toBe(tab(shell, to!))
    },
  )

  it('gives the focus back to Menu when Menu itself closes it', async () => {
    const shell = await mount()
    await userEvent.click(tab(shell, 'menu'))
    await settled()
    await userEvent.click(tab(shell, 'menu'))
    await settled()
    expect(open(shell)).toEqual([])
    expect(deepActiveElement()).toBe(tab(shell, 'menu'))
  })
})
