/**
 * The shell in its default, top layout: the landmarks and the skip link, the logo's link home,
 * the navigation's links and what a click on one sends, a group and its submenu, the environment,
 * the parts on the right only when the data asks for them, the slots, and the heading outline:
 * the name is the one `h1`, the page header's title the `h2`. happy-dom draws the desktop markup
 * at its default width; the phone is tested at 390 px. The side layout, "Weergave" and the
 * mobile menu are in `shell-parts.test.ts`.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import './shell'
import '../page-header/page-header'
import type { LintjeShell } from './shell'
import type { LintjePageHeader } from '../page-header/page-header'
import type { ShellData } from '../../../types'

const DATA: ShellData = {
  name: 'Transcriptie',
  navigation: [
    { label: 'Opnames', href: '/opnames', active: true },
    { label: 'Wachtrij', href: '/wachtrij' },
    { label: 'Woordenlijst', href: '/woordenlijst' },
  ],
  user: { name: 'J. de Vries', role: 'Teamleider', initials: 'JV' },
  userMenu: [{ value: 'sneltoetsen', label: 'Sneltoetsen' }],
  logout: { href: '/auth/logout', token: 'abc' },
  search: true,
  notifications: [{ id: 'n1', title: 'Transcriptie klaar', when: 'zojuist', unread: true }],
}

afterEach(() => {
  document.body.innerHTML = ''
})

async function mount(data: ShellData | null = DATA): Promise<LintjeShell> {
  const element = document.createElement('lintje-shell')
  element.innerHTML = '<lintje-page-header slot="header"></lintje-page-header><p>Inhoud</p>'
  element.querySelector<LintjePageHeader>('lintje-page-header')!.data = { title: 'Teamoverleg' }
  element.data = data
  document.body.append(element)
  await element.updateComplete
  return element
}

describe('lintje-shell', () => {
  it('mirrors the menu’s tone on the element: filled, light in the new style, or as the host says', async () => {
    const element = await mount()
    expect(element.navTone).toBeUndefined()
    expect(element.dataset.tone).toBe('filled')
    element.setAttribute('nav-tone', 'light')
    await element.updateComplete
    expect(element.dataset.tone).toBe('light')
    expect(element.shadowRoot!.querySelector('.lintje-navbar')).not.toBeNull()
    element.removeAttribute('nav-tone')
    document.documentElement.dataset.styleVersion = 'new'
    try {
      await new Promise((resolve) => setTimeout(resolve, 0))
      await element.updateComplete
      expect(element.dataset.tone).toBe('light')
      element.setAttribute('nav-tone', 'filled')
      await element.updateComplete
      expect(element.dataset.tone).toBe('filled')
    } finally {
      delete document.documentElement.dataset.styleVersion
    }
  })

  it('keeps a slot at the end of the bar for the host, before the search', async () => {
    const element = await mount()
    const end = element.shadowRoot!.querySelector('.lintje-navbar__end')!
    expect(end.firstElementChild!.getAttribute('name')).toBe('end')
  })

  it('draws nothing without data', async () => {
    const element = await mount(null)
    expect(element.shadowRoot!.querySelector('.lintje-shell')).toBeNull()
  })

  it('has the landmarks, the skip link first, and the three slots in main', async () => {
    const element = await mount()
    const root = element.shadowRoot!
    // One banner holds the skip link first, then the logo bar and the bar with the menu.
    const header = root.querySelector('.lintje-shell--top > header')!
    const first = header.firstElementChild!
    expect(first.textContent!.trim()).toBe('Naar de inhoud')
    expect(header.querySelector('.lintje-logobar')).not.toBeNull()
    expect(header.querySelector('nav')).not.toBeNull()
    expect(root.querySelectorAll('header')).toHaveLength(1)
    expect(root.querySelector('.lintje-logobar lintje-logo')!.hasAttribute('full')).toBe(true)
    expect(root.querySelector('nav')!.getAttribute('aria-label')).toBe('Hoofdnavigatie')
    // The top layout has no top bar and no side menu.
    expect(root.querySelector('.lintje-top-bar, .lintje-nav')).toBeNull()
    const main = root.querySelector('main')!
    expect(main.querySelector('slot[name="header"]')).not.toBeNull()
    expect(main.querySelector('slot:not([name])')).not.toBeNull()
    // A hero or a filter bar runs edge to edge: in main, but outside the padded content column.
    const full = main.querySelector('slot[name="full"]')!
    expect(full.parentElement).toBe(main)
    expect(full.closest('.lintje-shell__content')).toBeNull()

    ;(first as HTMLAnchorElement).click()
    expect(root.activeElement).toBe(main)
  })

  it('links the logo to home and sends a plain click on it as lintje-navigate', async () => {
    const element = await mount({ ...DATA, home: '/' })
    const home = element.shadowRoot!.querySelector<HTMLAnchorElement>('a.lintje-logobar__home')!
    expect(home.getAttribute('href')).toBe('/')
    expect(home.getAttribute('aria-label')).toBe('Naar de startpagina')
    const sent: unknown[] = []
    element.addEventListener('lintje-navigate', (event) => sent.push((event as CustomEvent).detail))
    home.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }))
    expect(sent).toEqual([{ href: '/' }])

    const bare = await mount()
    expect(bare.shadowRoot!.querySelector('.lintje-logobar__home')).toBeNull()
    expect(bare.shadowRoot!.querySelector('.lintje-logobar lintje-logo')).not.toBeNull()
  })

  it('marks the active page and sends a plain click as lintje-navigate', async () => {
    const element = await mount()
    const links = [
      ...element.shadowRoot!.querySelectorAll<HTMLAnchorElement>('a.lintje-navbar__entry'),
    ]
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/opnames',
      '/wachtrij',
      '/woordenlijst',
    ])
    expect(links.map((link) => link.getAttribute('aria-current'))).toEqual(['page', null, null])

    const sent: unknown[] = []
    element.addEventListener('lintje-navigate', (event) => sent.push((event as CustomEvent).detail))
    const plain = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 })
    links[1].dispatchEvent(plain)
    const modified = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      button: 0,
      ctrlKey: true,
    })
    links[2].dispatchEvent(modified)
    expect(plain.defaultPrevented).toBe(false)
    expect(modified.defaultPrevented).toBe(false)
    expect(sent).toEqual([{ href: '/wachtrij' }])
  })

  it('closes "Weergave" and "Delen" on another page, not on new data for the same page', async () => {
    const element = await mount({ ...DATA, share: true })
    element.viewOpen = true
    element.data = { ...DATA, share: true }
    await element.updateComplete
    expect(element.viewOpen).toBe(true)

    element.viewOpen = false
    element.shareOpen = true
    await element.updateComplete
    element.data = {
      ...DATA,
      share: true,
      navigation: DATA.navigation.map((link) => ({
        ...link,
        active: (link as { href?: string }).href === '/wachtrij',
      })),
    }
    await element.updateComplete
    expect(element.shareOpen).toBe(false)
  })

  it('draws search, the bell and the user menu only when the data asks for them', async () => {
    const full = await mount()
    const root = full.shadowRoot!
    let opened = 0
    full.addEventListener('lintje-search-open', () => opened++)
    root.querySelector<HTMLButtonElement>('button[aria-label="Zoeken"]')!.click()
    expect(opened).toBe(1)
    expect(root.querySelector('lintje-notifications')!.items).toHaveLength(1)
    const menu = root.querySelector('lintje-user-menu')!
    expect(menu.user?.initials).toBe('JV')
    expect(menu.getAttribute('logout-action')).toBe('/auth/logout')
    expect(menu.inline).toBe(false)

    const bare = await mount({ navigation: DATA.navigation })
    const bareRoot = bare.shadowRoot!
    expect(bareRoot.querySelector('button[aria-label="Zoeken"]')).toBeNull()
    expect(bareRoot.querySelector('lintje-notifications')).toBeNull()
    expect(bareRoot.querySelector('lintje-user-menu')).toBeNull()
    expect(bareRoot.querySelector('.lintje-shell__name')).toBeNull()
    expect(bareRoot.querySelector('.lintje-logobar__environment')).toBeNull()
  })

  it('shows the environment in the logo bar, with its short form beside it', async () => {
    const element = await mount({ ...DATA, environment: 'Acceptatie' })
    const block = element.shadowRoot!.querySelector('.lintje-logobar__environment')!
    expect(block.getAttribute('title')).toBe('Acceptatie')
    expect(block.querySelector('.lintje-logobar__environment-label')!.textContent).toBe(
      'Acceptatie',
    )
    expect(block.querySelector('.lintje-logobar__environment-short')!.textContent).toBe('Acc')
  })

  describe('a group', () => {
    const GROUPED: ShellData = {
      navigation: [
        { label: 'Overzicht', href: '/' },
        {
          label: 'Beheer',
          links: [
            { label: 'Woordenlijst', href: '/woordenlijst', icon: 'op-kantoor-boek', active: true },
            { label: 'Gebruikers', href: '/gebruikers', badge: { value: 3, tone: 'action' } },
          ],
        },
        { label: 'Hulp', href: '/hulp' },
      ],
    }
    const trigger = (element: LintjeShell): HTMLButtonElement =>
      element.shadowRoot!.querySelector<HTMLButtonElement>('button.lintje-navbar__entry')!
    const press = (button: HTMLButtonElement): boolean =>
      button.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true, detail: 0 }))
    /** A tap as the browser sends it: the finger, then the mouse's `mouseenter` and click. */
    const tap = async (element: LintjeShell): Promise<void> => {
      trigger(element).dispatchEvent(
        new PointerEvent('pointerdown', { bubbles: true, composed: true, pointerType: 'touch' }),
      )
      trigger(element).dispatchEvent(new MouseEvent('mouseenter'))
      await element.updateComplete
      trigger(element).dispatchEvent(
        new MouseEvent('click', { bubbles: true, composed: true, detail: 1 }),
      )
      await element.updateComplete
    }
    const expanded = (element: LintjeShell): string | null =>
      trigger(element).getAttribute('aria-expanded')
    const leaveBar = async (element: LintjeShell): Promise<void> => {
      element
        .shadowRoot!.querySelector('.lintje-navbar')!
        .dispatchEvent(new MouseEvent('mouseleave'))
      await element.updateComplete
    }

    it('is a button between the links, marked when one of its pages is the active one', async () => {
      const element = await mount(GROUPED)
      const entries = [...element.shadowRoot!.querySelectorAll('.lintje-navbar__entry')]
      expect(entries.map((entry) => entry.tagName)).toEqual(['A', 'BUTTON', 'A'])
      const button = trigger(element)
      expect(button.textContent!.trim()).toBe('Beheer')
      expect(button.getAttribute('aria-expanded')).toBe('false')
      expect(button.classList.contains('is-current')).toBe(true)
      expect(
        element.shadowRoot!.querySelector('.lintje-navbar__submenu:not(.is-closing)'),
      ).toBeNull()
      expect(element.shadowRoot!.querySelector('.lintje-header-scrim')).toBeNull()
    })

    it('lets the closed submenu fade out, inert, and takes it away when the fade ends', async () => {
      const element = await mount(GROUPED)
      trigger(element).dispatchEvent(new MouseEvent('mouseenter'))
      await element.updateComplete
      await leaveBar(element)
      const root = element.shadowRoot!
      const fading = root.querySelector<HTMLElement>('.lintje-navbar__submenu.is-closing')!
      expect(fading.inert).toBe(true)
      expect(trigger(element).getAttribute('aria-expanded')).toBe('false')
      expect(root.querySelector('.lintje-header-scrim.is-closing')).not.toBeNull()
      fading.dispatchEvent(new AnimationEvent('animationend'))
      await element.updateComplete
      expect(root.querySelector('.lintje-navbar__submenu')).toBeNull()
      expect(root.querySelector('.lintje-header-scrim')).toBeNull()
    })

    it('drops a fading submenu when its group opens again or the shell leaves the page', async () => {
      const element = await mount(GROUPED)
      const root = element.shadowRoot!
      const open = async (): Promise<void> => {
        trigger(element).dispatchEvent(new MouseEvent('mouseenter'))
        await element.updateComplete
      }
      await open()
      await leaveBar(element)
      await open()
      expect(root.querySelector('.is-closing')).toBeNull()
      expect(root.querySelector<HTMLElement>('.lintje-navbar__submenu')!.inert).toBe(false)
      await leaveBar(element)
      expect(root.querySelector('.lintje-navbar__submenu.is-closing')).not.toBeNull()
      element.remove()
      document.body.append(element)
      await element.updateComplete
      expect(root.querySelector('.is-closing')).toBeNull()
    })

    it('gives each fade its own time, and takes it away without an animation end', async () => {
      const element = await mount(GROUPED)
      const fading = (): Element | null =>
        element.shadowRoot!.querySelector('.lintje-navbar__submenu.is-closing')
      const openAndLeave = async (): Promise<void> => {
        trigger(element).dispatchEvent(new MouseEvent('mouseenter'))
        await element.updateComplete
        await leaveBar(element)
      }
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
      try {
        await openAndLeave()
        vi.advanceTimersByTime(500)
        await openAndLeave()
        vi.advanceTimersByTime(500)
        await element.updateComplete
        expect(fading()).not.toBeNull()
        vi.advanceTimersByTime(200)
        await element.updateComplete
        expect(fading()).toBeNull()
        await openAndLeave()
        element.remove()
        expect(vi.getTimerCount()).toBe(0)
      } finally {
        vi.useRealTimers()
      }
    })

    it('opens its submenu named by its entry, the pages as links and the veil over the page', async () => {
      const element = await mount(GROUPED)
      press(trigger(element))
      await element.updateComplete
      const root = element.shadowRoot!
      const button = trigger(element)
      expect(button.getAttribute('aria-expanded')).toBe('true')
      const panel = root.querySelector('.lintje-navbar__submenu')!
      expect(panel.id).toBe(button.getAttribute('aria-controls'))
      expect(panel.querySelector('ul')!.getAttribute('aria-labelledby')).toBe(button.id)
      expect(button.textContent!.trim()).toBe('Beheer')
      const pages = [...panel.querySelectorAll<HTMLAnchorElement>('a.lintje-navbar__page')]
      expect(pages.map((page) => page.getAttribute('href'))).toEqual([
        '/woordenlijst',
        '/gebruikers',
      ])
      expect(pages.map((page) => page.getAttribute('aria-current'))).toEqual(['page', null])
      expect(pages[1].querySelector('.lintje-badge')!.textContent!.trim()).toBe('3')
      expect(root.querySelector('.lintje-header-scrim')).not.toBeNull()
    })

    it('closes on Escape with the focus back on its button, and on a click outside the bar', async () => {
      const element = await mount(GROUPED)
      trigger(element).focus()
      press(trigger(element))
      await element.updateComplete
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
      await element.updateComplete
      expect(
        element.shadowRoot!.querySelector('.lintje-navbar__submenu:not(.is-closing)'),
      ).toBeNull()
      expect(element.shadowRoot!.activeElement).toBe(trigger(element))

      press(trigger(element))
      await element.updateComplete
      expect(element.shadowRoot!.querySelector('.lintje-navbar__submenu')).not.toBeNull()
      document.body.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))
      await element.updateComplete
      expect(
        element.shadowRoot!.querySelector('.lintje-navbar__submenu:not(.is-closing)'),
      ).toBeNull()
    })

    it('closes on Escape without taking the focus when it was opened by the pointer', async () => {
      const element = await mount(GROUPED)
      const elsewhere = document.createElement('button')
      document.body.append(elsewhere)
      elsewhere.focus()
      trigger(element).dispatchEvent(new MouseEvent('mouseenter'))
      await element.updateComplete
      expect(element.shadowRoot!.querySelector('.lintje-navbar__submenu')).not.toBeNull()
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
      await element.updateComplete
      expect(
        element.shadowRoot!.querySelector('.lintje-navbar__submenu:not(.is-closing)'),
      ).toBeNull()
      expect(document.activeElement).toBe(elsewhere)
    })

    it('gives the focus back to its button on Escape from a page inside it', async () => {
      const element = await mount(GROUPED)
      press(trigger(element))
      await element.updateComplete
      element.shadowRoot!.querySelector<HTMLAnchorElement>('a.lintje-navbar__page')!.focus()
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
      await element.updateComplete
      expect(element.shadowRoot!.activeElement).toBe(trigger(element))
    })

    it('stays open under a click of the pointer, which has opened it already', async () => {
      const element = await mount(GROUPED)
      trigger(element).dispatchEvent(new MouseEvent('mouseenter'))
      await element.updateComplete
      expect(trigger(element).getAttribute('aria-expanded')).toBe('true')
      trigger(element).dispatchEvent(
        new MouseEvent('click', { bubbles: true, composed: true, detail: 1 }),
      )
      await element.updateComplete
      expect(trigger(element).getAttribute('aria-expanded')).toBe('true')
    })

    it('opens under a tap and closes under a second one', async () => {
      const element = await mount(GROUPED)
      await tap(element)
      expect(expanded(element)).toBe('true')
      await tap(element)
      expect(expanded(element)).toBe('false')
      await tap(element)
      expect(expanded(element)).toBe('true')
    })

    it('stays open under a mouse click after a tap has opened it', async () => {
      const element = await mount(GROUPED)
      await tap(element)
      trigger(element).dispatchEvent(
        new PointerEvent('pointerdown', { bubbles: true, composed: true, pointerType: 'mouse' }),
      )
      trigger(element).dispatchEvent(
        new MouseEvent('click', { bubbles: true, composed: true, detail: 1 }),
      )
      await element.updateComplete
      expect(expanded(element)).toBe('true')
    })

    it('opens and closes under Enter or space', async () => {
      const element = await mount(GROUPED)
      press(trigger(element))
      await element.updateComplete
      expect(expanded(element)).toBe('true')
      press(trigger(element))
      await element.updateComplete
      expect(expanded(element)).toBe('false')
    })

    it('closes when the pointer leaves the bar after hover has opened it', async () => {
      const element = await mount(GROUPED)
      trigger(element).dispatchEvent(new MouseEvent('mouseenter'))
      await element.updateComplete
      expect(expanded(element)).toBe('true')
      await leaveBar(element)
      expect(expanded(element)).toBe('false')
    })

    it('stays open when the mouse leaves the bar after a tap has opened it', async () => {
      const element = await mount(GROUPED)
      await tap(element)
      expect(expanded(element)).toBe('true')
      await leaveBar(element)
      expect(expanded(element)).toBe('true')
      // A click elsewhere still closes it.
      document.body.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))
      await element.updateComplete
      expect(expanded(element)).toBe('false')
    })

    it('closes when the mouse leaves the bar after hover has opened it again since a tap', async () => {
      const element = await mount(GROUPED)
      await tap(element)
      await leaveBar(element)
      expect(expanded(element)).toBe('true')
      trigger(element).dispatchEvent(new MouseEvent('mouseenter'))
      await element.updateComplete
      await leaveBar(element)
      expect(expanded(element)).toBe('false')
    })

    it('closes when the mouse leaves the bar after a mouse click or Enter since a tap', async () => {
      const element = await mount(GROUPED)
      await tap(element)
      trigger(element).dispatchEvent(
        new PointerEvent('pointerdown', { bubbles: true, composed: true, pointerType: 'mouse' }),
      )
      trigger(element).dispatchEvent(
        new MouseEvent('click', { bubbles: true, composed: true, detail: 1 }),
      )
      await element.updateComplete
      await leaveBar(element)
      expect(expanded(element)).toBe('false')

      await tap(element)
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
      await element.updateComplete
      press(trigger(element))
      await element.updateComplete
      expect(expanded(element)).toBe('true')
      await leaveBar(element)
      expect(expanded(element)).toBe('false')
    })

    it('sends a page as lintje-navigate and closes', async () => {
      const element = await mount(GROUPED)
      press(trigger(element))
      await element.updateComplete
      const sent: unknown[] = []
      element.addEventListener('lintje-navigate', (event) =>
        sent.push((event as CustomEvent).detail),
      )
      const page =
        element.shadowRoot!.querySelectorAll<HTMLAnchorElement>('a.lintje-navbar__page')[1]
      const click = new MouseEvent('click', {
        bubbles: true,
        composed: true,
        cancelable: true,
        button: 0,
      })
      page.dispatchEvent(click)
      await element.updateComplete
      expect(click.defaultPrevented).toBe(false)
      expect(sent).toEqual([{ href: '/gebruikers' }])
      expect(
        element.shadowRoot!.querySelector('.lintje-navbar__submenu:not(.is-closing)'),
      ).toBeNull()
    })
  })
})

const viewport = (width: number): void =>
  (
    window as unknown as { happyDOM: { setViewport(size: { width: number }): void } }
  ).happyDOM.setViewport({ width })

/**
 * Every heading in document order, through shadow roots and into slotted children. A closed
 * popover draws no slot, so what stands in it (the bell's panel) is not on the page.
 */
function outline(node: Element): string[] {
  if (node.matches('lintje-popover:not([open])')) return []
  const own = /^H[1-6]$/.test(node.tagName) ? [`${node.tagName}:${node.textContent?.trim()}`] : []
  const children = [...(node.shadowRoot?.children ?? []), ...node.children]
  return [...own, ...children.flatMap((child) => outline(child))]
}

/** The light DOM is walked after the shadow root, so a slotted heading lands in `main`'s place. */
async function headings(element: LintjeShell): Promise<string[]> {
  const header = element.querySelector<LintjePageHeader>('lintje-page-header')
  await Promise.all([element.updateComplete, header?.updateComplete])
  return outline(element)
}

describe('the heading outline', () => {
  afterEach(() => viewport(1024))

  it('makes the name the one h1 in the navigation bar, the page title an h2', async () => {
    const element = await mount()
    const name = element.shadowRoot!.querySelector('.lintje-navbar .lintje-shell__name')!
    expect(name.tagName).toBe('H1')
    // The name starts the bar, before the entries.
    expect(name.parentElement!.classList.contains('lintje-navbar__start')).toBe(true)
    expect(name.nextElementSibling!.classList.contains('lintje-navbar__entries')).toBe(true)
    expect(await headings(element)).toEqual(['H1:Transcriptie', 'H2:Teamoverleg'])
  })

  it('keeps the name as the one h1 in the mobile header below 768 px', async () => {
    const element = await mount()
    viewport(390)
    await element.updateComplete
    const name = element.shadowRoot!.querySelector(
      '.lintje-shell__mobile-bar .lintje-mobile-header h1',
    )!
    expect(name.textContent).toBe('Transcriptie')
    expect(element.shadowRoot!.querySelector('.lintje-navbar')).toBeNull()
    expect(await headings(element)).toEqual(['H1:Transcriptie', 'H2:Teamoverleg'])
  })

  it('draws no h1 without a name, at either width', async () => {
    const element = await mount({ navigation: DATA.navigation })
    expect(await headings(element)).toEqual(['H2:Teamoverleg'])
    viewport(390)
    await element.updateComplete
    expect(await headings(element)).toEqual(['H2:Teamoverleg'])
  })
})

describe('lintje-shell with name-bar', () => {
  afterEach(() => viewport(1024))

  async function named(data: ShellData = DATA, width?: number): Promise<LintjeShell> {
    const element = await mount(data)
    element.setAttribute('name-bar', '')
    if (width) viewport(width)
    await element.updateComplete
    return element
  }

  it('draws the name and the open field between the logo bar and a light menu', async () => {
    const element = await named()
    const root = element.shadowRoot!
    const bar = root.querySelector<HTMLElement>('.lintje-namebar')!
    expect(bar.previousElementSibling!.className).toBe('lintje-logobar')
    expect(bar.querySelector('h1')!.textContent).toBe('Transcriptie')
    expect(bar.querySelector('lintje-text-input')!.label).toBe('Zoeken op deze site')
    expect(root.querySelector('.lintje-shell__nav h1')).toBeNull()
    expect(root.querySelector('.lintje-shell__nav [aria-label="Zoeken"]')).toBeNull()
    expect(element.dataset.tone).toBe('light')
    expect(await headings(element)).toEqual(['H1:Transcriptie', 'H2:Teamoverleg'])
  })

  it('leaves the page head plain, as the bar is the page’s one band', async () => {
    const element = await named()
    const header = element.querySelector<LintjePageHeader>('lintje-page-header')!
    const isBand = async (): Promise<boolean> => {
      await new Promise((resolve) => setTimeout(resolve))
      await header.updateComplete
      return header.shadowRoot!.querySelector('.lintje-page-header--band') !== null
    }
    expect(await isBand()).toBe(false)
    element.removeAttribute('name-bar')
    element.setAttribute('nav-tone', 'light')
    expect(await isBand()).toBe(true)
  })

  it('sends the term once as lintje-search-submit, and none of the field’s own events', async () => {
    const element = await named()
    const sent: unknown[] = []
    for (const name of ['lintje-search-submit', 'lintje-action', 'lintje-change'])
      element.addEventListener(name, (event) => sent.push([name, (event as CustomEvent).detail]))
    const field = element.shadowRoot!.querySelector('lintje-text-input')!
    await field.updateComplete
    const input = field.shadowRoot!.querySelector('input')!
    input.value = ' groene daken '
    input.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
    expect(sent).toEqual([])
    field.shadowRoot!.querySelector<HTMLElement>('.lintje-text-input__action')!.click()
    expect(sent).toEqual([['lintje-search-submit', { query: 'groene daken' }]])
    const form = element.shadowRoot!.querySelector('form')!
    form.dispatchEvent(new Event('submit', { cancelable: true }))
    expect(sent).toHaveLength(2)
  })

  it('is the name alone without search', async () => {
    const element = await named({ ...DATA, search: false })
    expect(element.shadowRoot!.querySelector('.lintje-namebar h1')).not.toBeNull()
    expect(element.shadowRoot!.querySelector('.lintje-namebar form')).toBeNull()
  })

  it('gives way to the phone’s one bar, with search as an icon', async () => {
    const element = await named(DATA, 390)
    const root = element.shadowRoot!
    expect(root.querySelector('.lintje-namebar')).toBeNull()
    expect(root.querySelector('.lintje-mobile-header h1')!.textContent).toBe('Transcriptie')
    let asked = 0
    element.addEventListener('lintje-search-open', () => asked++)
    root.querySelector<HTMLElement>('.lintje-mobile-header [aria-label="Zoeken"]')!.click()
    expect(asked).toBe(1)
  })

  it('does nothing in the side layout, and says so once', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const element = await named({ ...DATA, layout: 'side' })
    expect(element.shadowRoot!.querySelector('.lintje-namebar')).toBeNull()
    expect(element.dataset.tone).toBe('filled')
    element.data = { ...DATA, layout: 'side', name: 'Opnames' }
    await element.updateComplete
    expect(warn.mock.calls.filter(([text]) => String(text).includes('name-bar'))).toHaveLength(1)
    warn.mockRestore()
  })
})

describe('lintje-shell with a page on another site', () => {
  it('opens it in a new tab, with the mark, and leaves the host out of it', async () => {
    const element = await mount({
      ...DATA,
      navigation: [{ label: 'Overheid.nl', href: 'https://www.overheid.nl', external: true }],
    })
    element.setAttribute('layout', 'top')
    await element.updateComplete
    const link = element.shadowRoot!.querySelector<HTMLAnchorElement>(
      'a[href="https://www.overheid.nl"]',
    )!
    expect(link.target).toBe('_blank')
    expect(link.rel).toBe('noopener')
    expect(link.querySelector('.lintje-external-mark')).not.toBeNull()
    let navigated = false
    element.addEventListener('lintje-navigate', () => (navigated = true))
    link.addEventListener('click', (event) => event.preventDefault())
    link.click()
    expect(navigated).toBe(false)
  })
})
