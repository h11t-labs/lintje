/**
 * The shell in a browser: the ring in the phone's sheet of "Weergave" is the page's, not the
 * header's, the side menu draws and drags its own thumb, its foot opens the user menu above it,
 * a group in the bar opens and closes under a finger and stays open while a mouse rests elsewhere
 * on the page, the ribbon in the logo bar grows with the reader's text size, and every part of
 * the shell stands in a landmark, with the skip link as the first Tab stop. A submenu with the
 * keyboard in it ignores the mouse, and the search in the name bar sends its term once.
 */
import axe from 'axe-core'
import { afterEach, describe, expect, it, onTestFinished } from 'vitest'
import { cdp, page, server, userEvent } from 'vitest/browser'
import { deepActiveElement } from '../../../core/focus'
import { putIcons } from '../../../icons/loader'
import './shell'
import '../page-header/page-header'
import '../../layout/tabs/tabs'
import '../../filters/filter-bar/filter-bar'
import type { LintjeShell } from './shell'
import type { LintjeUserMenu } from '../user-menu/user-menu'
import type { ShellData } from '../../../types'
import { SHIFT_TAB, TAB } from '../../../core/test-keys'
import { frames } from '../../../core/test-frames'

const DATA: ShellData = {
  name: 'Dashboard Vergunningen',
  layout: 'side',
  navigation: [{ label: 'Overzicht', icon: 'functioneel-home', href: '/', active: true }],
  view: { mode: 'system' },
  share: true,
}

async function mount(data: ShellData = DATA): Promise<LintjeShell> {
  const element = document.createElement('lintje-shell')
  element.data = data
  element.innerHTML = '<button type="button" class="content">Inhoud</button>'
  document.body.append(element)
  await element.updateComplete
  return element
}

/** The colour a focus token resolves to on the page. */
function focusColour(token = '--color-focus'): string {
  const probe = document.createElement('div')
  probe.style.outline = `3px solid var(${token})`
  document.body.append(probe)
  const colour = getComputedStyle(probe).outlineColor
  probe.remove()
  return colour
}

/** The bell's button, reached by the keyboard so its ring is the keyboard's. */
async function tabToBell(shell: LintjeShell): Promise<HTMLElement> {
  const bell = [...shell.shadowRoot!.querySelectorAll('lintje-notifications')]
    .map((element) =>
      element.shadowRoot!.querySelector<HTMLElement>('.lintje-notifications__bell')!,
    )
    .find((button) => button.checkVisibility())!
  bell.focus()
  await userEvent.keyboard(SHIFT_TAB)
  await userEvent.keyboard(TAB)
  await expect.poll(() => deepActiveElement()).toBe(bell)
  expect(bell.matches(':focus-visible')).toBe(true)
  return bell
}

// The viewport goes back with the elements in place: WebKit keeps the media queries of a sheet
// that no connected element adopts as they were.
afterEach(async () => {
  await page.viewport(1440, 900)
  // WebKit resizes the frame after `viewport()` resolves.
  await expect.poll(() => window.innerWidth).toBe(1440)
  document.body.replaceChildren()
  document.documentElement.style.fontSize = ''
})

describe('"Weergave" below 768 px', () => {
  it('rings its controls in --color-focus: the sheet is the page surface, not the menu', async () => {
    await page.viewport(390, 800)
    await expect.poll(() => window.innerWidth).toBe(390)
    const shell = await mount()
    // "Weergave" is a row at the top of the menu's panel.
    shell.menuOpen = true
    await shell.updateComplete
    const tool = shell.shadowRoot!.querySelector<HTMLButtonElement>(
      '.lintje-mobile-menu__tools button.lintje-view__button',
    )!
    // By the keyboard: a click goes through a locator by name, and the desktop tool has it too.
    tool.focus()
    await userEvent.keyboard('{Enter}')
    await shell.updateComplete
    await expect
      .poll(() => deepActiveElement()?.classList.contains('lintje-share__close'))
      .toBe(true)
    await userEvent.keyboard(TAB)
    const option = deepActiveElement()!
    expect(option.classList.contains('lintje-toggle-group__option')).toBe(true)
    expect(option.matches(':focus-visible')).toBe(true)
    await expect.poll(() => getComputedStyle(option).outlineColor).toBe(focusColour())
  })
})

describe('the bell’s ring', () => {
  const NOTIFICATIONS: ShellData['notifications'] = [
    { id: 'n1', title: 'Rapport klaar', when: 'zojuist', unread: true },
  ]

  it('is the on-theme ring in the bar of the top layout: orange disappears on the theme fill', async () => {
    const shell = await mount({ ...DATA, layout: 'top', notifications: NOTIFICATIONS })
    const bell = await tabToBell(shell)
    expect(focusColour('--color-focus-on-theme')).not.toBe(focusColour())
    await expect
      .poll(() => getComputedStyle(bell).outlineColor)
      .toBe(focusColour('--color-focus-on-theme'))
  })

  it('is the plain ring in the top bar of the side layout, on the page’s surface', async () => {
    const shell = await mount({ ...DATA, notifications: NOTIFICATIONS })
    const bell = await tabToBell(shell)
    await expect.poll(() => getComputedStyle(bell).outlineColor).toBe(focusColour())
  })
})

describe('the side menu’s thumb', () => {
  const many: ShellData = {
    ...DATA,
    navigation: Array.from({ length: 30 }, (_, index) => ({
      label: `Pagina ${index + 1}`,
      icon: 'functioneel-home',
      href: `#p${index + 1}`,
      active: index === 0,
    })),
  }

  async function mountMany(): Promise<{ list: HTMLElement; thumb: HTMLElement }> {
    await page.viewport(1440, 600)
    await expect.poll(() => window.innerHeight).toBe(600)
    const element = document.createElement('lintje-shell')
    element.data = many
    document.body.append(element)
    await element.updateComplete
    const root = element.shadowRoot!
    return {
      list: root.querySelector<HTMLElement>('.lintje-nav__list')!,
      thumb: root.querySelector<HTMLElement>('.lintje-nav__thumb')!,
    }
  }

  const top = (element: Element): number => element.getBoundingClientRect().top

  it('hides the native bar and follows the scroll', async () => {
    const { list, thumb } = await mountMany()
    // No native bar takes width: the rows reach the menu's edge.
    expect(list.offsetWidth).toBe(list.clientWidth)
    await expect.poll(() => thumb.offsetHeight).toBeGreaterThan(0)
    expect(thumb.offsetHeight).toBeLessThan(list.clientHeight)
    expect(Math.round(top(thumb))).toBe(Math.round(top(list)))
    expect(getComputedStyle(thumb).opacity).toBe('0')

    list.scrollTop = list.scrollHeight
    await expect
      .poll(() => Math.round(thumb.getBoundingClientRect().bottom))
      .toBe(Math.round(list.getBoundingClientRect().bottom))
  })

  it('shows under the pointer and scrolls the list when dragged', async () => {
    const { list, thumb } = await mountMany()
    await expect.poll(() => thumb.offsetHeight).toBeGreaterThan(0)
    await userEvent.hover(list)
    await expect.poll(() => getComputedStyle(thumb).opacity).toBe('1')
    const footer = list.parentElement!.querySelector('.lintje-nav__footer') ?? list
    await userEvent.dragAndDrop(thumb, footer)
    await expect.poll(() => list.scrollTop).toBeGreaterThan(0)
  })
})

describe('the ribbon in the logo bar', () => {
  // The emblem's drawing: the 38 × 75 ribbon at x 154 of 346 units.
  putIcons([
    [
      'embleem-proef',
      { viewBox: '0 0 346 75', body: '<path d="M154 0h38v75h-38z"/>', attributes: {} },
    ],
  ])
  const emblem = { name: 'embleem-proef', label: 'Dienst Vergunningen' }

  const viewport = async (width: number): Promise<void> => {
    await page.viewport(width, 900)
    await expect.poll(() => window.innerWidth).toBe(width)
  }

  /** The drawing of the `lintje-logo` at `selector`, and its ribbon's width from its height. */
  const drawing = (shell: LintjeShell, selector: string) => {
    const logo = shell.shadowRoot!.querySelector(selector)!
    const frame = logo.shadowRoot!.querySelector('.lintje-logo__frame')!
    const { height } = frame.getBoundingClientRect()
    return { height, ribbon: (height * 38) / 75 }
  }

  const bar = (shell: LintjeShell) =>
    shell.shadowRoot!.querySelector('.lintje-logobar')!.getBoundingClientRect().height

  /** The logo bar at `width` and a root text size of `fontSize`, once its ribbon is `ribbon` px. */
  async function measure(width: number, fontSize: string, ribbon: number) {
    document.documentElement.style.fontSize = fontSize
    const shell = await mount({ ...DATA, layout: 'top', emblem })
    // Mount, then resize, and leave it in place: WebKit re-evaluates a sheet's media queries only
    // while a connected element adopts it.
    await viewport(width)
    await expect
      .poll(() => drawing(shell, '.lintje-logobar lintje-logo').ribbon)
      .toBeCloseTo(ribbon, 0)
    // The bar is `--h-logobar`, 2.5 ribbons; it can settle a frame after the drawing.
    await expect.poll(() => bar(shell)).toBeCloseTo(ribbon * 2.5, 0)
    return { ...drawing(shell, '.lintje-logobar lintje-logo'), bar: bar(shell) }
  }

  it('is --w-ribbon wide: 48 px, 40 px below 768 px, at a text size of 16 px', async () => {
    expect((await measure(1440, '16px', 48)).bar).toBe(120)
    expect((await measure(390, '16px', 40)).bar).toBe(100)
  })

  it('grows with the bar at a text size of 20 px', async () => {
    for (const [width, ribbon] of [
      [1440, 48],
      [390, 40],
    ]) {
      const base = await measure(width, '16px', ribbon)
      const large = await measure(width, '20px', ribbon * 1.25)
      expect(large.bar).toBeCloseTo(base.bar * 1.25, 0)
      expect(large.height / base.height).toBeCloseTo(large.bar / base.bar, 2)
    }
  })

  it('leaves the side menu’s logo at 44 px; on a phone the side layout has the logo bar too', async () => {
    document.documentElement.style.fontSize = '20px'
    const side = await mount({ ...DATA, emblem })
    await expect
      .poll(() => drawing(side, '.lintje-nav__home lintje-logo').ribbon)
      .toBeCloseTo(44, 0)
    side.remove()
    const phone = await mount({ ...DATA, emblem })
    await viewport(390)
    // The same logo bar as the top layout's: 40 px at 16 px, so 50 px at 20 px.
    await expect.poll(() => drawing(phone, '.lintje-logobar lintje-logo').ribbon).toBeCloseTo(50, 0)
  })
})

describe('the foot of the side menu', () => {
  /** A rail below 1440 px, with a user and the host's rows. */
  async function mountRail(): Promise<{ shell: LintjeShell; trigger: HTMLButtonElement }> {
    await page.viewport(1280, 720)
    await expect.poll(() => window.innerWidth).toBe(1280)
    const shell = document.createElement('lintje-shell')
    shell.data = {
      ...DATA,
      user: { name: 'J. de Vries', role: 'Teamleider', initials: 'JV' },
      userMenu: [
        { value: 'profiel', label: 'Mijn profiel' },
        { value: 'instellingen', label: 'Instellingen' },
      ],
      version: '2.4.1',
    }
    document.body.append(shell)
    await shell.updateComplete
    const menu = shell.shadowRoot!.querySelector<LintjeUserMenu>('.lintje-nav__user-menu')!
    await menu.updateComplete
    const trigger = menu.shadowRoot!.querySelector<HTMLButtonElement>('.lintje-user-menu__trigger')!
    return { shell, trigger }
  }

  const panelOf = (trigger: HTMLElement): Element | null => {
    const popover = (trigger.getRootNode() as ShadowRoot).querySelector('lintje-popover')
    return popover?.shadowRoot?.querySelector('.lintje-popover') ?? null
  }

  /** The menu stands above the foot and inside the viewport. */
  async function expectAbove(trigger: HTMLElement): Promise<void> {
    await expect.poll(() => panelOf(trigger)).not.toBeNull()
    const panel = panelOf(trigger)!
    for (const animation of panel.getAnimations()) animation.finish()
    const box = panel.getBoundingClientRect()
    const foot = trigger.getBoundingClientRect()
    expect(box.bottom).toBeLessThanOrEqual(foot.top + 0.5)
    expect(box.top).toBeGreaterThanOrEqual(-0.5)
    expect(box.left).toBeGreaterThanOrEqual(-0.5)
    expect(box.right).toBeLessThanOrEqual(window.innerWidth + 0.5)
  }

  it('opens the menu above it with the pointer, and keeps the rail expanded while it is open', async () => {
    const { shell, trigger } = await mountRail()
    await userEvent.click(trigger)
    await expectAbove(trigger)
    // As wide as the side menu and flush with it, standing on its foot without a gap.
    await expect
      .poll(() => {
        const panel = panelOf(trigger)!.getBoundingClientRect()
        const foot = trigger.getBoundingClientRect()
        return [
          Math.round(panel.left - foot.left),
          Math.round(foot.right - panel.right),
          Math.round(foot.top - panel.bottom),
        ]
      })
      .toEqual([0, 0, 0])
    expect(trigger.getAttribute('aria-expanded')).toBe('true')

    // The pointer leaves the menu for the top bar: the open user menu holds the rail.
    const share = shell.shadowRoot!.querySelector<HTMLElement>(
      '.lintje-top-bar .lintje-share__button',
    )!
    await userEvent.hover(share)
    await frames()
    expect(shell.railExpanded).toBe(true)

    await userEvent.keyboard('{Escape}')
    await expect.poll(() => panelOf(trigger)).toBeNull()
    expect(deepActiveElement()).toBe(trigger)
  })

  it('opens it with Enter, on its first row, and Escape gives the focus back to the foot', async () => {
    const { shell, trigger } = await mountRail()
    trigger.focus()
    await userEvent.keyboard('{Enter}')
    await expectAbove(trigger)
    await expect.poll(() => deepActiveElement()?.textContent?.trim()).toBe('Mijn profiel')
    expect(shell.railExpanded).toBe(true)

    await userEvent.keyboard('{Escape}')
    await expect.poll(() => panelOf(trigger)).toBeNull()
    expect(deepActiveElement()).toBe(trigger)
  })
})

// Playwright drives no touch in WebKit; Chromium takes it through the DevTools protocol.
describe.skipIf(server.browser !== 'chromium')('a group in the bar under a finger', () => {
  /** A point of this frame in the page's coordinates, which the protocol speaks: the test runs in
   * a scaled frame. */
  function onPage(x: number, y: number): { x: number; y: number } {
    const frame = window.frameElement!.getBoundingClientRect()
    const scale = frame.width / window.innerWidth
    return { x: frame.left + x * scale, y: frame.top + y * scale }
  }

  async function tap(target: Element): Promise<void> {
    const box = target.getBoundingClientRect()
    const point = onPage(box.left + box.width / 2, box.top + box.height / 2)
    await cdp().send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] })
    await cdp().send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  }

  it('stays open after a tap while a mouse rests elsewhere on the page', async () => {
    await page.viewport(1280, 800)
    await expect.poll(() => window.innerWidth).toBe(1280)
    const shell = document.createElement('lintje-shell')
    shell.data = {
      name: 'Dashboard Vergunningen',
      navigation: [
        { label: 'Overzicht', href: '/', active: true },
        {
          label: 'Beheer',
          links: [
            { label: 'Woordenlijst', href: '#woordenlijst' },
            { label: 'Gebruikers', href: '#gebruikers' },
          ],
        },
      ],
    }
    document.body.append(shell)
    await shell.updateComplete
    const group = shell.shadowRoot!.querySelector<HTMLButtonElement>('button.lintje-navbar__entry')!
    // A laptop with a touchscreen: the mouse rests on the page, below the bar. After the tap the
    // browser gives the hover back to it, which leaves the bar.
    const bar = shell.shadowRoot!.querySelector('.lintje-navbar')!.getBoundingClientRect()
    const rest = onPage(bar.left + 10, window.innerHeight - 10)
    await cdp().send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...rest })

    await tap(group)
    await expect.poll(() => group.getAttribute('aria-expanded')).toBe('true')
    await new Promise((resolve) => setTimeout(resolve, 300))
    expect(group.getAttribute('aria-expanded')).toBe('true')
  })

  it('opens under a tap and closes under a second one', async () => {
    await page.viewport(1280, 800)
    await expect.poll(() => window.innerWidth).toBe(1280)
    const shell = document.createElement('lintje-shell')
    shell.data = {
      name: 'Dashboard Vergunningen',
      navigation: [
        { label: 'Overzicht', href: '/', active: true },
        {
          label: 'Beheer',
          links: [
            { label: 'Woordenlijst', href: '#woordenlijst' },
            { label: 'Gebruikers', href: '#gebruikers' },
          ],
        },
      ],
    }
    document.body.append(shell)
    await shell.updateComplete
    const group = shell.shadowRoot!.querySelector<HTMLButtonElement>('button.lintje-navbar__entry')!
    // A tablet has no mouse. One left on the page by an earlier test takes the hover back after the
    // tap, which leaves the bar and closes the group.
    await cdp().send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: -10, y: -10 })
    const kinds: string[] = []
    group.addEventListener('pointerdown', (event) => kinds.push(event.pointerType))

    await tap(group)
    await expect.poll(() => group.getAttribute('aria-expanded')).toBe('true')
    // Apart enough not to count as a double tap.
    await new Promise((resolve) => setTimeout(resolve, 400))
    await tap(group)
    await expect.poll(() => group.getAttribute('aria-expanded')).toBe('false')
    expect(kinds).toEqual(['touch', 'touch'])
  })
})

describe('the line a filter bar sticks to under the head’s tabs', () => {
  /** Through every open shadow root. */
  function deep(root: ParentNode, selector: string): HTMLElement | null {
    const hit = root.querySelector<HTMLElement>(selector)
    if (hit) return hit
    for (const element of root.querySelectorAll('*')) {
      const found = element.shadowRoot && deep(element.shadowRoot, selector)
      if (found) return found
    }
    return null
  }

  afterEach(() => {
    window.scrollTo(0, 0)
    document.body.style.margin = ''
  })

  // A bar of the host's own claims more room than the tabs add, so the room stays as it was when
  // the tabs come: the line moves without the scroll padding moving.
  it('moves when the tabs come after the bar observes, while the room stays the same', async () => {
    document.body.style.margin = '0'
    const element = document.createElement('lintje-shell')
    element.data = { name: 'Vergunningen', layout: 'top', navigation: DATA.navigation }
    element.innerHTML = `<div data-sticky="top" style="position: sticky; top: 0; height: 400px"></div>
      <lintje-page-header slot="header"></lintje-page-header>
      <lintje-filter-bar slot="full"></lintje-filter-bar>
      ${'<p>Regel</p>'.repeat(120)}`
    const header = element.querySelector('lintje-page-header')!
    header.data = { title: 'Aanvragen' }
    element.querySelector('lintje-filter-bar')!.data = {
      open: false,
      filters: [
        {
          key: 'period',
          label: 'Periode',
          kind: 'select',
          options: [{ value: 'week', label: 'Deze week' }],
          value: 'week',
          default: 'week',
        },
      ],
    }
    document.body.append(element)
    await frames(6)
    const room = document.documentElement.style.scrollPaddingTop
    expect(room).toBe('400px')

    const tabs = Object.assign(document.createElement('lintje-tabs'), {
      slot: 'tabs',
      tabs: [{ value: 'a', label: 'Overzicht', href: '#a' }],
    })
    header.append(tabs)
    await expect.poll(() => tabs.getBoundingClientRect().height).toBeGreaterThan(0)
    await frames(6)
    expect(document.documentElement.style.scrollPaddingTop).toBe(room)

    // The sentinel between the top bar and the tabs' lower edge: past the new line, not the old.
    const zone = deep(
      element.querySelector('lintje-filter-bar')!.shadowRoot!,
      'lintje-filter-zone',
    )!
    const sentinel = zone.shadowRoot!.querySelector('.lintje-filter-bar__sentinel')!
    const line = parseFloat(getComputedStyle(sentinel).getPropertyValue('--lintje-shell-top'))
    expect(line).toBeGreaterThan(56)
    window.scrollBy({
      top: sentinel.getBoundingClientRect().top - (56 + line) / 2,
      behavior: 'instant',
    })
    await expect
      .poll(() => deep(zone.shadowRoot!, '.lintje-filter-bar.is-sticky'), { message: 'it sticks' })
      .not.toBeNull()
  })
})

describe('a head with tabs over a filter bar in the earlier style', () => {
  afterEach(() => {
    window.scrollTo(0, 0)
    document.body.style.margin = ''
  })

  it('stands above the bar in `full`, the bar right under its tabs at every scroll', async () => {
    document.body.style.margin = '0'
    const element = document.createElement('lintje-shell')
    element.data = { name: 'Vergunningen', layout: 'top', navigation: DATA.navigation }
    element.innerHTML = `<lintje-page-header slot="header"><lintje-tabs slot="tabs"></lintje-tabs></lintje-page-header>
      <lintje-filter-bar slot="full"></lintje-filter-bar>
      ${'<p>Regel</p>'.repeat(120)}`
    element.querySelector('lintje-page-header')!.data = { title: 'Aanvragen' }
    const tabs = element.querySelector('lintje-tabs')!
    tabs.tabs = [{ value: 'a', label: 'Overzicht', href: '#a' }]
    const bar = element.querySelector('lintje-filter-bar')!
    bar.data = {
      open: false,
      filters: [
        {
          key: 'period',
          label: 'Periode',
          kind: 'select',
          options: [{ value: 'week', label: 'Deze week' }],
          value: 'week',
          default: 'week',
        },
      ],
    }
    document.body.append(element)
    await frames(6)
    expect(element.isNewStyle).toBe(false)
    const zone = (): Element =>
      bar
        .shadowRoot!.querySelector('lintje-filter-zone')!
        .shadowRoot!.querySelector('.lintje-filter-bar')!
    const gaps: number[] = []
    for (let y = 0; y <= 400; y += 40) {
      window.scrollTo(0, y)
      for (let i = 0; i < 3; i++) await frames()
      gaps.push(
        Math.round(zone().getBoundingClientRect().top - tabs.getBoundingClientRect().bottom),
      )
    }
    expect(gaps).toEqual(gaps.map(() => 0))
  })
})

describe('the landmarks', () => {
  const cells = (['top', 'side'] as const).flatMap((layout) =>
    [1440, 1024, 390].map((width) => [layout, width] as const),
  )

  it.each(cells)(
    'leave nothing outside a region in the %s layout at %i px',
    async (layout, width) => {
      await page.viewport(width, 900)
      await expect.poll(() => window.innerWidth).toBe(width)
      const shell = document.createElement('lintje-shell')
      shell.data = {
        ...DATA,
        layout,
        home: '/',
        environment: 'Test',
        emblem: { name: 'lintje-embleem', label: 'Logo' },
      }
      shell.innerHTML =
        '<button type="button" slot="end">Hulp</button><p>Inhoud</p><footer slot="footer">Voet</footer>'
      document.body.append(shell)
      await shell.updateComplete

      const { violations } = await axe.run(document.body, {
        runOnly: {
          type: 'rule',
          values: [
            'region',
            'landmark-one-main',
            'landmark-no-duplicate-banner',
            'landmark-banner-is-top-level',
          ],
        },
      })
      expect(violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.html}`))).toEqual([])

      // The skip link is the first Tab stop and hands the focus to the content.
      const skip = shell.shadowRoot!.querySelector<HTMLAnchorElement>('.lintje-shell__skip')!
      await userEvent.keyboard(TAB)
      await expect.poll(() => deepActiveElement()).toBe(skip)
      expect(skip.closest('header, nav')).not.toBeNull()
      await userEvent.keyboard('{Enter}')
      await expect.poll(() => deepActiveElement()?.localName).toBe('main')
    },
  )
})

describe('the pin without its icon file', () => {
  it('shows in its fill whether the menu is pinned', async () => {
    const pin = document.createElement('button')
    pin.className = 'lintje-nav__pin lintje-nav__pin--text'
    const shell = await mount()
    shell.shadowRoot!.append(pin)
    const fill = (pinned: boolean): string => {
      pin.setAttribute('aria-pressed', String(pinned))
      for (const animation of pin.getAnimations()) animation.finish()
      return getComputedStyle(pin).backgroundColor
    }
    expect(fill(true)).not.toBe(fill(false))
  })
})

describe('the host’s language choice in the menu sheet', () => {
  it('starts on the edge of the sheet’s title, clear of the first page', async () => {
    await page.viewport(390, 800)
    const shell = await mount()
    const language = Object.assign(document.createElement('span'), {
      slot: 'end',
      textContent: 'Nederlands',
    })
    language.style.paddingInline = 'var(--space-2)'
    shell.append(language)
    const root = shell.shadowRoot!
    await expect
      .poll(() => root.querySelector('.lintje-mobile-header__button--menu'))
      .not.toBeNull()
    root.querySelector<HTMLElement>('.lintje-mobile-header__button--menu')!.click()
    await expect.poll(() => root.querySelector('.lintje-mobile-menu__tools')).not.toBeNull()
    await frames()
    const textLeft = (node: Node): number => {
      const range = document.createRange()
      range.selectNodeContents(node)
      return range.getBoundingClientRect().left
    }
    const title = root.querySelector('.lintje-mobile-menu__head .lintje-sheet__title')!
    expect(textLeft(language)).toBeCloseTo(textLeft(title), 0)
    // The room the panel has above its tools stands below them too, before the first page.
    const list = root.querySelector('.lintje-mobile-menu__list')!.getBoundingClientRect()
    expect(list.top - language.getBoundingClientRect().bottom).toBeCloseTo(8, 1)
  })
})

describe('a submenu of the bar with the keyboard in it', () => {
  it('stays open, and keeps the focus, while the mouse crosses the bar', async () => {
    await page.viewport(1440, 900)
    const shell = await mount({
      name: 'Aanvragen',
      navigation: [
        { label: 'Overzicht', href: '#overzicht' },
        { label: 'Archief', links: [{ label: 'Besluiten', href: '#besluiten' }] },
        { label: 'Beheer', links: [{ label: 'Gebruikers', href: '#gebruikers' }] },
      ],
    })
    const root = shell.shadowRoot!
    // Clear of the open submenu, so the mouse can reach it.
    const content = shell.querySelector<HTMLElement>('.content')!
    content.style.marginTop = '500px'
    const [archive, manage] = root.querySelectorAll<HTMLElement>('button.lintje-navbar__entry')
    archive!.focus()
    await userEvent.keyboard('{Enter}')
    await expect.poll(() => root.querySelector('a[href="#besluiten"]')).not.toBeNull()
    await userEvent.keyboard(TAB)
    const inside = root.querySelector<HTMLElement>('a[href="#besluiten"]')!
    expect(deepActiveElement()).toBe(inside)
    await userEvent.hover(root.querySelector('a[href="#overzicht"]')!)
    await userEvent.hover(manage!)
    await userEvent.hover(content)
    await frames()
    expect(archive!.getAttribute('aria-expanded')).toBe('true')
    expect(deepActiveElement()).toBe(inside)
  })
})

describe('the search in the name bar', () => {
  it('keeps the focus in the shell where its tab is away for the keyboard on the screen', async () => {
    await page.viewport(1440, 900)
    // This browser has no keyboard on the screen, and would tell the shell so on the resize.
    const quiet = new AbortController()
    onTestFinished(() => quiet.abort())
    visualViewport!.addEventListener('resize', (event) => event.stopImmediatePropagation(), {
      capture: true,
      signal: quiet.signal,
    })
    const shell = await mount({
      name: 'Aanvragen',
      navigation: [{ label: 'Overzicht', href: '#overzicht' }],
      search: true,
    })
    shell.nameBar = true
    shell.mobileTabs = true
    shell.tabParts = 'search menu'
    await shell.updateComplete
    const root = shell.shadowRoot!
    const field = root.querySelector('.lintje-namebar lintje-text-input') as HTMLElement
    await expect.poll(() => field.shadowRoot!.querySelector('input')).not.toBeNull()
    field.focus()
    shell.keyboardOpen = true
    await page.viewport(390, 844)
    const tab = (): HTMLElement | null => root.querySelector('.lintje-tab-bar__tab--search')
    await expect.poll(tab).not.toBeNull()
    expect(tab()!.checkVisibility()).toBe(false)
    await expect.poll(() => root.activeElement).not.toBeNull()
  })

  it('sends the term once on Enter', async () => {
    await page.viewport(1440, 900)
    const shell = await mount({ name: 'Aanvragen', navigation: [], search: true })
    shell.setAttribute('name-bar', '')
    await shell.updateComplete
    const sent: unknown[] = []
    shell.addEventListener('lintje-search-submit', (event) =>
      sent.push((event as CustomEvent).detail),
    )
    const field = shell.shadowRoot!.querySelector(
      '.lintje-namebar lintje-text-input',
    ) as HTMLElement
    await expect.poll(() => field.shadowRoot!.querySelector('input')).not.toBeNull()
    field.focus()
    await userEvent.keyboard('dakkapel{Enter}')
    await frames()
    expect(sent).toEqual([{ query: 'dakkapel' }])
  })
})
