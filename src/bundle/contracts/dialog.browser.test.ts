/** The contract of every modal dialog on the `FocusTrap`: focus in, Tab stays in, the page holds still, it closes, focus back, its name resolves; and how windows stack. */
import { afterEach, describe, expect, it } from 'vitest'
import { cdp, page, server, userEvent } from 'vitest/browser'
import type { LintjeShell } from '../../components/frame/shell/shell'
import { deepActiveElement, focusTarget, holdsFocus, standsIn, tabbables } from '../../core/focus'
import { scrollRoot } from '../../core/host-config'
import '../../components/frame/app-search/app-search'
import '../../components/overlays/dialog/dialog'
import '../../components/overlays/drawer/drawer'
import '../../components/filters/filter-sheet/filter-sheet'
import '../../components/filters/filter-bar/filter-bar'
import '../../components/inputs/text-input/text-input'
import '../../components/overlays/modal/modal'
import '../../components/overlays/popover/popover'
import '../../components/feedback/toast/toast'
import '../../components/frame/notifications/notifications'
import '../../components/actions/button/button'
import '../../components/feedback/badge/badge'
import '../../components/frame/shell/shell'
import type { FilterBarData, ShellData } from '../../types'
import { SHIFT_TAB, TAB } from '../../core/test-keys'
import { frames } from '../../core/test-frames'

type Find = (element: HTMLElement) => HTMLElement | null | undefined

interface Row {
  name: string
  /** Opened at 390 px: the element is a modal sheet only on a phone. */
  phone?: boolean
  /** Puts the element on the page with what opens it; a host's listeners do the closing. */
  mount(): { element: HTMLElement; trigger: Find }
  /** Where the focus lands on opening. */
  first: Find
  /** Escape answers nothing, by design: the session runs out either way. */
  escapeIgnored?: boolean
  /** Leaving the page closes it: the shell's filter bar takes its zone and sheet along. */
  closesOnMove?: boolean
  /** The other ways out, each a control to click. */
  closers: [string, Find][]
  /** The texts `aria-labelledby` and `aria-describedby` point at. */
  label?: string
  description?: string
  /** Chromium's accessibility tree: the role and description the dialog gets there. */
  tree?: { role: string; description: string }
}

/**
 * What fails today: each entry has its GitHub issue above it and matches a check's
 * `<row> :: <check>`. A failing check that matches none fails; an entry whose check passes, or
 * that matches no check at all, fails too, so the fix takes its entry out.
 */
const KNOWN: RegExp[] = []
const seen = new Set<RegExp>()
const ran: string[] = []

const shadow = (element: HTMLElement, selector: string): HTMLElement | null =>
  element.shadowRoot!.querySelector<HTMLElement>(selector)

const ZAAKNUMMER = {
  key: 'zaak',
  label: 'Zaaknummer',
  kind: 'text',
  value: '',
  default: '',
} as const
const filterSheet = (bar: HTMLElement): HTMLElement | null =>
  bar.shadowRoot!.querySelector<HTMLElement>('lintje-filter-sheet')
const filterSentence = (bar: HTMLElement): HTMLElement | null | undefined =>
  bar
    .shadowRoot!.querySelector('lintje-filter-zone')
    ?.shadowRoot?.querySelector<HTMLElement>('.lintje-filter-bar__mobile-summary')

/** A host as a page has it: its button sets `open`, every request to close clears it. */
function hosted(
  element: HTMLElement & { open: boolean },
  close = 'lintje-close',
): { element: HTMLElement; trigger: Find } {
  const trigger = Object.assign(document.createElement('button'), {
    type: 'button',
    textContent: 'Openen',
  })
  trigger.addEventListener('click', () => (element.open = true))
  element.addEventListener(close, () => (element.open = false))
  document.body.append(trigger, element)
  return { element, trigger: () => trigger }
}

const SHELL: ShellData = {
  name: 'Aanvragen',
  navigation: [
    { label: 'Overzicht', href: '/overzicht', active: true },
    { label: 'Archief', href: '/archief' },
  ],
  share: true,
}

function shell(): { element: HTMLElement; trigger: Find } {
  const element = Object.assign(document.createElement('lintje-shell'), { data: SHELL })
  element.innerHTML = '<p>Inhoud</p>'
  document.body.append(element)
  return { element, trigger: () => null }
}

const ROWS: Row[] = [
  {
    name: 'lintje-modal',
    mount: () =>
      hosted(
        Object.assign(document.createElement('lintje-modal'), { heading: 'Aanvragen per week' }),
      ),
    first: (element) => shadow(element, '.lintje-modal'),
    closers: [['de sluitknop', (element) => shadow(element, '.lintje-modal__close')]],
  },
  {
    name: 'lintje-modal met autofocus',
    mount: () => {
      const modal = Object.assign(document.createElement('lintje-modal'), {
        heading: 'Aanvragen per week',
      })
      modal.innerHTML = `<label>Week <input type="text"></label>
        <lintje-button slot="actions" variant="primary" autofocus>Toepassen</lintje-button>`
      return hosted(modal)
    },
    // The slotted element with `autofocus`, not the window.
    first: (element) => focusTarget(element.querySelector<HTMLElement>('[autofocus]')!),
    closers: [['de sluitknop', (element) => shadow(element, '.lintje-modal__close')]],
  },
  {
    name: 'lintje-drawer',
    mount: () => {
      const drawer = Object.assign(document.createElement('lintje-drawer'), { heading: 'Aanvraag' })
      drawer.innerHTML =
        '<p>Ingediend op 3 maart.</p><lintje-text-input label="Opmerking"></lintje-text-input>'
      return hosted(drawer)
    },
    // The first field, through its shadow root.
    first: (element) =>
      element.querySelector('lintje-text-input')?.shadowRoot?.querySelector<HTMLElement>('input'),
    closers: [['de sluitknop', (element) => shadow(element, '.lintje-drawer__close')]],
    label: 'Aanvraag',
  },
  {
    name: 'lintje-drawer zonder veld',
    mount: () => {
      const drawer = Object.assign(document.createElement('lintje-drawer'), { heading: 'Aanvraag' })
      drawer.innerHTML = '<p>Ingediend op 3 maart.</p>'
      return hosted(drawer)
    },
    first: (element) => shadow(element, '.lintje-drawer__close'),
    closers: [['de sluitknop', (element) => shadow(element, '.lintje-drawer__close')]],
    label: 'Aanvraag',
  },
  {
    name: 'lintje-dialog',
    mount: () => {
      const dialog = Object.assign(document.createElement('lintje-dialog'), {
        heading: 'Naam wijzigen',
        wide: true,
      })
      dialog.innerHTML = `<lintje-text-input label="Naam"></lintje-text-input>
        <lintje-button slot="actions" variant="secondary">Annuleren</lintje-button>
        <lintje-button slot="actions" variant="primary">Opslaan</lintje-button>`
      return hosted(dialog)
    },
    first: (element) =>
      element.querySelector('lintje-text-input')?.shadowRoot?.querySelector<HTMLElement>('input'),
    closers: [['de sluitknop', (element) => shadow(element, '.lintje-dialog__close')]],
    label: 'Naam wijzigen',
  },
  {
    name: 'lintje-dialog zonder veld',
    mount: () => {
      const dialog = Object.assign(document.createElement('lintje-dialog'), {
        heading: 'Sneltoetsen',
      })
      dialog.innerHTML = '<p>Zoeken: /</p>'
      return hosted(dialog)
    },
    first: (element) => shadow(element, '.lintje-dialog__close'),
    closers: [['de sluitknop', (element) => shadow(element, '.lintje-dialog__close')]],
    label: 'Sneltoetsen',
  },
  {
    name: 'lintje-dialog met kopinhoud',
    mount: () => {
      const dialog = Object.assign(document.createElement('lintje-dialog'), {
        heading: 'Naam wijzigen',
      })
      dialog.innerHTML = `<lintje-button slot="header" variant="tertiary">Uitleg</lintje-button>
        <lintje-text-input label="Naam"></lintje-text-input>
        <lintje-button slot="actions" variant="primary">Opslaan</lintje-button>`
      return hosted(dialog)
    },
    first: (element) =>
      element.querySelector('lintje-text-input')?.shadowRoot?.querySelector<HTMLElement>('input'),
    closers: [['de sluitknop', (element) => shadow(element, '.lintje-dialog__close')]],
    label: 'Naam wijzigen',
  },
  {
    name: 'lintje-dialog alert',
    mount: () => {
      const dialog = Object.assign(document.createElement('lintje-dialog'), {
        alert: true,
        heading: 'Aanvraag verwijderen?',
      })
      dialog.innerHTML = `De aanvraag en de 2 bijlagen worden verwijderd.
        <lintje-button slot="actions" variant="secondary" autofocus>Annuleren</lintje-button>
        <lintje-button slot="actions" variant="danger">Verwijderen</lintje-button>`
      dialog.querySelector('[autofocus]')!.addEventListener('click', () => (dialog.open = false))
      return hosted(dialog)
    },
    // The safe answer, so Enter never confirms by itself.
    first: (element) => focusTarget(element.querySelector<HTMLElement>('[autofocus]')!),
    closers: [['annuleren', (element) => element.querySelector<HTMLElement>('[autofocus]')]],
    label: 'Aanvraag verwijderen?',
    description: 'De aanvraag en de 2 bijlagen worden verwijderd.',
    tree: { role: 'alertdialog', description: 'De aanvraag en de 2 bijlagen worden verwijderd.' },
  },
  {
    name: 'lintje-filter-sheet',
    phone: true,
    mount: () => {
      const sheet = document.createElement('lintje-filter-sheet')
      sheet.innerHTML = '<lintje-text-input label="Zaaknummer"></lintje-text-input>'
      return hosted(sheet, 'lintje-sheet-close')
    },
    first: (element) => shadow(element, '.lintje-filter-sheet__close'),
    closers: [['de sluitknop', (element) => shadow(element, '.lintje-filter-sheet__close')]],
  },
  ...[false, true].map((standalone): Row => ({
    name: `lintje-filter-bar${standalone ? ' standalone' : ''} op 390 px`,
    closesOnMove: !standalone,
    phone: true,
    mount: () => {
      const element = Object.assign(document.createElement('lintje-filter-bar'), {
        data: { standalone, filters: [ZAAKNUMMER] } satisfies FilterBarData,
      })
      document.body.append(element)
      // The sentence under the header opens the sheet.
      return { element, trigger: (bar) => filterSentence(bar) }
    },
    first: (bar) =>
      filterSheet(bar)?.shadowRoot?.querySelector<HTMLElement>('.lintje-filter-sheet__close'),
    closers: [
      [
        'de sluitknop',
        (bar) => filterSheet(bar)?.shadowRoot?.querySelector('.lintje-filter-sheet__close'),
      ],
    ],
  })),
  {
    name: 'lintje-app-search',
    mount: () => hosted(document.createElement('lintje-app-search')),
    first: (element) => shadow(element, '.lintje-app-search__input'),
    closers: [['de achtergrond', (element) => shadow(element, '.lintje-app-search__scrim')]],
  },
  {
    name: 'lintje-app-search op 390 px',
    phone: true,
    mount: () => hosted(document.createElement('lintje-app-search')),
    first: (element) => shadow(element, '.lintje-app-search__input'),
    closers: [['de sluitknop', (element) => shadow(element, '.lintje-app-search__close')]],
  },
  {
    name: 'lintje-dialog alert persistent',
    mount: () => {
      const dialog = Object.assign(document.createElement('lintje-dialog'), {
        alert: true,
        persistent: true,
        heading: 'Je sessie verloopt over 1 minuut',
      })
      dialog.innerHTML = `Je invoer wordt bewaard in deze browser. Blijf aangemeld om door te werken.
        <lintje-button slot="actions" variant="tertiary">Afmelden</lintje-button>
        <lintje-button slot="actions" variant="primary" autofocus>Aangemeld blijven</lintje-button>`
      dialog.querySelector('[autofocus]')!.addEventListener('click', () => (dialog.open = false))
      return hosted(dialog)
    },
    first: (element) => focusTarget(element.querySelector<HTMLElement>('[autofocus]')!),
    escapeIgnored: true,
    closers: [
      ['aangemeld blijven', (element) => element.querySelector<HTMLElement>('[autofocus]')],
    ],
    label: 'Je sessie verloopt over 1 minuut',
    description: 'Je invoer wordt bewaard in deze browser. Blijf aangemeld om door te werken.',
  },
  {
    name: 'lintje-notifications op 390 px',
    phone: true,
    mount: () => {
      const element = Object.assign(document.createElement('lintje-notifications'), {
        items: [
          { id: 'm1', title: 'Export klaar', when: 'zojuist', unread: true },
          { id: 'm2', title: 'Rapport gedeeld', when: 'gisteren' },
        ],
      })
      document.body.append(element)
      return { element, trigger: () => shadow(element, '.lintje-notifications__bell') }
    },
    first: (element) => shadow(element, '.lintje-notifications__close'),
    closers: [['de sluitknop', (element) => shadow(element, '.lintje-notifications__close')]],
  },
  {
    name: 'lintje-shell menu op 390 px',
    phone: true,
    mount: () => {
      const { element } = shell()
      return {
        element,
        trigger: () => shadow(element, '.lintje-mobile-header__button--menu'),
      }
    },
    // The sheet's own close button, as in every sheet: the bar lies under the veil.
    first: (element) => shadow(element, '.lintje-mobile-menu__close'),
    // The sheet from below has its own close button; the bar's button lies under its veil.
    closers: [['de sluitknop', (element) => shadow(element, '.lintje-mobile-menu__close')]],
  },
  {
    name: 'lintje-shell Delen op 390 px',
    phone: true,
    mount: () => {
      const { element } = shell()
      return {
        element,
        // "Delen" is a row at the top of the menu's panel: the menu opens first.
        trigger: () => {
          if (!(element as LintjeShell).menuOpen) (element as LintjeShell).menuOpen = true
          return shadow(element, '.lintje-mobile-menu__tools .lintje-share__button')
        },
      }
    },
    first: (element) => shadow(element, '.lintje-share__close'),
    closers: [['de sluitknop', (element) => shadow(element, '.lintje-share__close')]],
  },
]

const labelsOf = (row: Row): string[] => [
  'de focus gaat erin',
  'Tab blijft erin',
  'Shift+Tab blijft erin',
  row.escapeIgnored ? 'Escape laat hem open' : 'Escape sluit',
  ...(row.escapeIgnored ? [] : ['de focus keert terug na Escape']),
  ...row.closers.flatMap(([name]) => [`${name} sluit`, `de focus keert terug na ${name}`]),
  'de pagina scrolt niet',
  'verplaatst blijft hij modaal',
  'de naam en beschrijving vinden hun doel',
  ...(row.tree ? ['de toegankelijkheidsboom'] : []),
]
const LABELS = ROWS.flatMap((row) => labelsOf(row).map((name) => `${row.name} :: ${name}`))

/** Runs one check; a failure that `KNOWN` holds passes, and says so by returning false. */
async function check(row: Row, name: string, body: () => Promise<void>): Promise<boolean> {
  const label = `${row.name} :: ${name}`
  ran.push(label)
  const entry = KNOWN.find((known) => known.test(label))
  try {
    await body()
  } catch (error) {
    if (!entry) throw error
    seen.add(entry)
    return false
  }
  return true
}

/** Every element under a node, through every shadow root. */
function deep(root: ParentNode, found: Element[] = []): Element[] {
  for (const element of root.querySelectorAll('*')) {
    found.push(element)
    if (element.shadowRoot) deep(element.shadowRoot, found)
  }
  return found
}

/** The modal dialogs a reader meets now. */
const dialogs = (): HTMLElement[] =>
  deep(document.body).filter(
    (element): element is HTMLElement =>
      element instanceof HTMLElement &&
      element.getAttribute('aria-modal') === 'true' &&
      element.checkVisibility(),
  )

/** The text a node shows, slotted content and a slot's fallback included. */
function textOf(node: Node): string {
  if (node instanceof HTMLSlotElement)
    return node.assignedNodes({ flatten: true }).map(textOf).join('')
  if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? ''
  return Array.from(node.childNodes, textOf).join('')
}
const words = (text: string): string => text.replace(/\s+/g, ' ').trim()

/** What scrolls the page, as `lockScroll()` picks it. */
function pageScroller(): HTMLElement {
  const root = scrollRoot()
  return !root || root === document.scrollingElement ? document.body : root
}
const locked = (): boolean => getComputedStyle(pageScroller()).overflow === 'hidden'

const tab = (): Promise<void> => userEvent.keyboard(TAB)
const shiftTab = (): Promise<void> => userEvent.keyboard(SHIFT_TAB)

interface Opened {
  element: HTMLElement
  trigger: HTMLElement
  dialog: HTMLElement
  /** The dialogs already open under it, which stay: the shell's menu under "Delen". */
  under: number
}

/** Mounts the row, opens it from its focused trigger and waits for the first focus. */
async function open(row: Row): Promise<Opened> {
  // A sentinel the pointer can reach: it gives the test's frame the keyboard in WebKit.
  const sentinel = Object.assign(document.createElement('button'), {
    type: 'button',
    textContent: 'Begin',
  })
  document.body.append(sentinel)
  await userEvent.click(sentinel)
  sentinel.remove()
  const { element, trigger: find } = row.mount()
  if (row.phone) {
    await page.viewport(390, 844)
    // WebKit resizes the frame after `viewport()` resolves; a media query's `change` comes a frame later.
    await expect.poll(() => window.innerWidth).toBe(390)
    await frames(2)
  }
  await expect.poll(() => find(element)?.checkVisibility() ?? false).toBe(true)
  const trigger = find(element)!
  trigger.focus()
  expect(deepActiveElement()).toBe(trigger)
  const under = dialogs().length
  trigger.click()
  await expect.poll(() => dialogs().length).toBe(under + 1)
  return { element, trigger, dialog: dialogs()[under]!, under }
}

/** After a close: no dialog left, the focus on the trigger. */
async function closes(
  row: Row,
  path: string,
  view: Opened,
  act: () => Promise<void>,
): Promise<void> {
  await act()
  const closed = await check(row, `${path} sluit`, async () => {
    await expect.poll(() => dialogs().length).toBe(view.under)
  })
  if (!closed) return
  await check(row, `de focus keert terug na ${path}`, async () => {
    await expect.poll(() => deepActiveElement()).toBe(view.trigger)
  })
}

interface AXNode {
  role?: { value?: string }
  name?: { value?: string }
  description?: { value?: string }
}

/** Chromium's own accessibility tree of every frame: the test runs in an iframe. */
async function axNodes(): Promise<AXNode[]> {
  const session = cdp()
  await session.send('Accessibility.enable')
  const { frameTree } = (await session.send('Page.getFrameTree')) as {
    frameTree: { frame: { id: string }; childFrames?: unknown[] }
  }
  const ids: string[] = []
  const walk = (tree: { frame: { id: string }; childFrames?: unknown[] }): void => {
    ids.push(tree.frame.id)
    for (const child of tree.childFrames ?? []) walk(child as typeof tree)
  }
  walk(frameTree)
  const trees = await Promise.all(
    ids.map((frameId) => session.send('Accessibility.getFullAXTree', { frameId })),
  )
  return trees.flatMap((tree) => (tree as { nodes: AXNode[] }).nodes)
}

afterEach(async () => {
  // The viewport goes back while the element is still on the page.
  await page.viewport(1440, 900)
  await expect.poll(() => window.innerWidth).toBe(1440)
  document.body.replaceChildren()
})

describe.each(ROWS)('$name', (row) => {
  it('takes the focus in from its trigger', async () => {
    await check(row, 'de focus gaat erin', async () => {
      const view = await open(row)
      // A field may draw after the dialog opens: look it up on every poll.
      await expect
        .poll(() => {
          const first = row.first(view.element)
          return first != null && deepActiveElement() === first
        })
        .toBe(true)
      expect(holdsFocus(view.dialog)).toBe(true)
    })
  })

  it('keeps Tab and Shift+Tab inside', async () => {
    const view = await open(row)
    await expect.poll(() => holdsFocus(view.dialog)).toBe(true)
    const stops = tabbables(view.dialog)
    await check(row, 'Tab blijft erin', async () => {
      stops.at(-1)!.focus()
      await tab()
      expect(holdsFocus(view.dialog)).toBe(true)
      expect(deepActiveElement()).toBe(stops[0])
    })
    await check(row, 'Shift+Tab blijft erin', async () => {
      stops[0]!.focus()
      await shiftTab()
      expect(holdsFocus(view.dialog)).toBe(true)
      expect(deepActiveElement()).toBe(stops.at(-1))
    })
  })

  if (row.escapeIgnored) {
    it('stays open on Escape', async () => {
      const view = await open(row)
      await expect.poll(() => holdsFocus(view.dialog)).toBe(true)
      await check(row, 'Escape laat hem open', async () => {
        await userEvent.keyboard('{Escape}')
        expect(dialogs().slice(view.under)).toEqual([view.dialog])
        expect(holdsFocus(view.dialog)).toBe(true)
      })
    })
  } else {
    it('closes on Escape and gives the focus back', async () => {
      const view = await open(row)
      await expect.poll(() => holdsFocus(view.dialog)).toBe(true)
      await closes(row, 'Escape', view, () => userEvent.keyboard('{Escape}'))
    })
  }

  it.each(row.closers)('closes by %s and gives the focus back', async (path, control) => {
    const view = await open(row)
    await expect.poll(() => holdsFocus(view.dialog)).toBe(true)
    // The scrim is under the panel: its corner is what a pointer reaches.
    const position = path === 'de achtergrond' ? { position: { x: 4, y: 4 } } : {}
    // A phone-only control comes a frame after the width: `matchMedia` reports its change late.
    await expect.poll(() => control(view.element)).toBeTruthy()
    await closes(row, path, view, () => userEvent.click(control(view.element)!, position))
  })

  it('holds the page still while open', async () => {
    expect(locked()).toBe(false)
    const view = await open(row)
    await expect.poll(() => holdsFocus(view.dialog)).toBe(true)
    await check(row, 'de pagina scrolt niet', async () => {
      expect(locked()).toBe(true)
      const [path, control] = row.closers[0]!
      const position = path === 'de achtergrond' ? { position: { x: 4, y: 4 } } : {}
      await expect.poll(() => control(view.element)).toBeTruthy()
      await userEvent.click(control(view.element)!, position)
      await expect.poll(() => dialogs().length).toBe(view.under)
      // A dialog under it keeps the page still.
      expect(locked()).toBe(view.under > 0)
    })
  })

  it('stays modal when it is moved on the page', async () => {
    const view = await open(row)
    await expect.poll(() => holdsFocus(view.dialog)).toBe(true)
    // A framework that reorders its nodes moves an open window; it stays the modal one.
    await check(row, 'verplaatst blijft hij modaal', async () => {
      const place = document.createElement('div')
      document.body.append(place)
      place.append(view.element)
      if (row.closesOnMove) {
        await expect.poll(() => dialogs().length).toBe(view.under)
        return expect(locked()).toBe(false)
      }
      await expect.poll(() => dialogs().length).toBe(view.under + 1)
      await expect.poll(locked).toBe(true)
      await expect.poll(() => holdsFocus(dialogs()[view.under]!)).toBe(true)
    })
  })

  it('names itself in its own root', async () => {
    const view = await open(row)
    await check(row, 'de naam en beschrijving vinden hun doel', async () => {
      const { dialog } = view
      const root = dialog.getRootNode() as Document | ShadowRoot
      const targets = (attribute: string): HTMLElement[] =>
        (dialog.getAttribute(attribute) ?? '')
          .split(/\s+/)
          .filter(Boolean)
          .map((id) => root.getElementById(id) as HTMLElement)
      const labelledBy = targets('aria-labelledby')
      const describedBy = targets('aria-describedby')
      for (const target of [...labelledBy, ...describedBy]) {
        expect(target, 'an id that is not in the dialog’s root').not.toBeNull()
        expect(words(textOf(target))).not.toBe('')
      }
      if (!labelledBy.length) expect(dialog.getAttribute('aria-label')?.trim()).toBeTruthy()
      if (row.label) expect(words(labelledBy.map(textOf).join(' '))).toBe(row.label)
      if (row.description) expect(words(describedBy.map(textOf).join(' '))).toBe(row.description)
      // Element reflection reads the same elements.
      const reflected = dialog as HTMLElement & {
        ariaLabelledByElements?: Element[] | null
        ariaDescribedByElements?: Element[] | null
      }
      if (labelledBy.length && 'ariaLabelledByElements' in reflected) {
        expect(reflected.ariaLabelledByElements).toEqual(labelledBy)
      }
      if (describedBy.length && 'ariaDescribedByElements' in reflected) {
        expect(reflected.ariaDescribedByElements).toEqual(describedBy)
      }
    })
  })

  if (row.tree) {
    const { role, description } = row.tree
    it.runIf(server.browser === 'chromium')('is named and described in the tree', async () => {
      await open(row)
      await check(row, 'de toegankelijkheidsboom', async () => {
        const node = (await axNodes()).find((item) => item.role?.value === role)
        expect(node?.name?.value).toBe(row.label)
        expect(node?.description?.value).toBe(description)
      })
    })
  }
})

// --- windows over windows ----------------------------------------------------------------

type Window = HTMLElement & { open: boolean }

/** An open window as a host puts it on the page, with how often it asked to close. */
function openWindow(tag: 'lintje-drawer' | 'lintje-modal' | 'lintje-dialog'): {
  element: Window
  asked: () => number
} {
  const element = Object.assign(document.createElement(tag), { heading: 'Melding' }) as Window
  element.innerHTML =
    tag === 'lintje-dialog'
      ? `Je hebt deze melding gewijzigd.
        <lintje-button slot="actions" variant="secondary" autofocus>Verder bewerken</lintje-button>`
      : '<p>Ingediend op 3 maart.</p><button type="button">Bewerken</button>'
  let asked = 0
  element.addEventListener('lintje-close', () => asked++)
  document.body.append(element)
  element.open = true
  return { element, asked: () => asked }
}

/** The element a pointer meets at a point, through every shadow root. */
function hitAt(x: number, y: number): Element | null {
  let hit = document.elementFromPoint(x, y)
  while (hit?.shadowRoot) {
    const inner = hit.shadowRoot.elementFromPoint(x, y)
    if (!inner || inner === hit) break
    hit = inner
  }
  return hit
}

const middle = (element: Element): [number, number] => {
  const box = element.getBoundingClientRect()
  return [box.left + box.width / 2, box.top + box.height / 2]
}

/** Until the windows stand still: the drawer slides in, a frame rises. */
async function settled(...elements: HTMLElement[]): Promise<void> {
  for (const element of elements) {
    await (element as HTMLElement & { updateComplete: Promise<unknown> }).updateComplete
    await Promise.all(element.shadowRoot!.getAnimations().map((animation) => animation.finished))
  }
}

async function atWidth(width: number): Promise<void> {
  await page.viewport(width, width < 768 ? 844 : 900)
  await expect.poll(() => window.innerWidth).toBe(width)
  await frames()
}

describe.each([1440, 390])('a window over a drawer, at %i px', (width) => {
  it.each(['lintje-modal', 'lintje-dialog'] as const)(
    '%s lies above it, and the drawer takes no click',
    async (tag) => {
      await atWidth(width)
      const drawer = openWindow('lintje-drawer')
      await settled(drawer.element)
      const over = openWindow(tag)
      await settled(drawer.element, over.element)
      const panel = shadow(drawer.element, '.lintje-drawer')!
      const frame = shadow(
        over.element,
        tag === 'lintje-modal' ? '.lintje-modal' : '.lintje-dialog',
      )!
      // Over the panel lies the window's scrim; on a phone the frame itself.
      const hit = hitAt(...middle(panel))
      expect(standsIn(hit!, over.element)).toBe(true)
      if (width < 768) expect(standsIn(hitAt(...middle(frame))!, frame)).toBe(true)
      // A press on the drawer's close button lands on the window above it.
      const close = shadow(drawer.element, '.lintje-drawer__close')!
      expect(standsIn(hitAt(...middle(close))!, over.element)).toBe(true)
      await userEvent.click(close, { force: true })
      expect(drawer.asked()).toBe(0)
    },
  )
})

// --- windows over the search panel and the notifications sheet ---------------------------

const NOTES = [
  { id: 'm1', title: 'Export klaar', when: 'zojuist', unread: true },
  { id: 'm2', title: 'Rapport gedeeld', when: 'gisteren' },
]

type Layer = HTMLElement & { open: boolean; updateComplete: Promise<unknown> }

/** Each panel open as a host has it, with the surface a pointer meets and a control on it. */
const UNDER: {
  name: string
  widths: number[]
  openPanel(): Promise<{
    element: Layer
    surface: HTMLElement
    control: HTMLElement
    asked: () => number
  }>
}[] = [
  {
    name: 'an open search panel',
    widths: [1440, 390],
    openPanel: async () => {
      const element = document.createElement('lintje-app-search') as Layer
      let asked = 0
      element.addEventListener('lintje-close', () => asked++)
      document.body.append(element)
      element.open = true
      await settled(element)
      return {
        element,
        surface: shadow(element, '.lintje-app-search')!,
        control: shadow(element, '.lintje-app-search__input')!,
        asked: () => asked,
      }
    },
  },
  {
    name: 'the notifications sheet',
    widths: [390],
    openPanel: async () => {
      const element = Object.assign(document.createElement('lintje-notifications'), {
        items: NOTES,
      }) as Layer
      document.body.append(element)
      element.open = true
      await settled(element)
      return {
        element,
        surface: shadow(element, '.lintje-notifications__sheet')!,
        control: shadow(element, '.lintje-notifications__close')!,
        asked: () => (element.open ? 0 : 1),
      }
    },
  },
  {
    name: 'the notifications sheet of the shell',
    widths: [390],
    openPanel: async () => {
      const host = Object.assign(document.createElement('lintje-shell'), {
        data: { ...SHELL, notifications: NOTES },
      }) as LintjeShell
      host.innerHTML = '<p>Inhoud</p>'
      document.body.append(host)
      await host.updateComplete
      const element = host.shadowRoot!.querySelector('lintje-notifications') as Layer
      element.open = true
      await settled(element)
      return {
        element,
        surface: shadow(element, '.lintje-notifications__sheet')!,
        control: shadow(element, '.lintje-notifications__close')!,
        asked: () => (element.open ? 0 : 1),
      }
    },
  },
]

describe.each(UNDER)('a window over $name', ({ widths, openPanel }) => {
  it.each(
    widths.flatMap((width) =>
      (['lintje-modal', 'lintje-dialog'] as const).map((tag) => ({ width, tag })),
    ),
  )('$tag lies above it at $width px, and the panel takes no click', async ({ width, tag }) => {
    await atWidth(width)
    const under = await openPanel()
    const over = openWindow(tag)
    await settled(over.element)
    const frame = shadow(over.element, tag === 'lintje-modal' ? '.lintje-modal' : '.lintje-dialog')!
    expect(standsIn(hitAt(...middle(under.surface))!, over.element)).toBe(true)
    expect(standsIn(hitAt(...middle(frame))!, frame)).toBe(true)
    expect(standsIn(hitAt(...middle(under.control))!, over.element)).toBe(true)
    await userEvent.click(under.control, { force: true })
    expect(under.asked()).toBe(0)
    expect(under.element.open).toBe(true)
  })
})

describe.each(['lintje-modal', 'lintje-drawer'] as const)('a popover in a %s', (tag) => {
  it('stands above its window', async () => {
    const window = openWindow(tag)
    const button = Object.assign(document.createElement('button'), {
      type: 'button',
      textContent: 'Uitleg',
    })
    const popover = Object.assign(document.createElement('lintje-popover'), {
      label: 'Uitleg',
      anchor: button,
    }) as HTMLElement & { open: boolean; label: string; anchor: HTMLElement }
    popover.textContent = 'De aanvraag is op 3 maart ingediend.'
    window.element.append(button, popover)
    await settled(window.element)
    popover.open = true
    await expect
      .poll(() => shadow(popover, '.lintje-popover')?.checkVisibility() ?? false)
      .toBe(true)
    const surface = shadow(popover, '.lintje-popover')!
    expect(standsIn(hitAt(...middle(surface))!, popover)).toBe(true)
  })
})

describe.each([1440, 390])('a toast while a window is open, at %i px', (width) => {
  it.each(['lintje-modal', 'lintje-drawer'] as const)(
    'over a %s: seen, in Tab’s reach, and its close works',
    async (tag) => {
      await atWidth(width)
      const view = openWindow(tag)
      await settled(view.element)
      const toast = Object.assign(document.createElement('lintje-toast'), { kind: 'error' })
      toast.textContent = 'De melding is niet opgeslagen.'
      let closed = 0
      toast.addEventListener('lintje-close', () => {
        closed++
        toast.remove()
      })
      document.body.append(toast)
      await expect
        .poll(() => shadow(toast, '.lintje-toast__close')?.checkVisibility() ?? false)
        .toBe(true)
      await Promise.all(toast.shadowRoot!.getAnimations().map((animation) => animation.finished))
      const close = shadow(toast, '.lintje-toast__close')!
      expect(standsIn(hitAt(...middle(close))!, toast)).toBe(true)

      // The keyboard: from the window's last stop, Tab goes into the toast and Enter closes it.
      const dialog = dialogs()[0]!
      await expect.poll(() => holdsFocus(dialog)).toBe(true)
      tabbables(dialog).at(-1)!.focus()
      await tab()
      expect(deepActiveElement()).toBe(close)
      // Shift+Tab goes back into the window, and Tab again into the toast.
      await shiftTab()
      expect(deepActiveElement()).toBe(tabbables(dialog).at(-1))
      await tab()
      expect(deepActiveElement()).toBe(close)
      await userEvent.keyboard('{Enter}')
      // It fades out first, and tells the host after.
      await expect.poll(() => closed).toBe(1)
      expect(view.asked()).toBe(0)
      expect(holdsFocus(dialog)).toBe(true)

      // The pointer: shown again, it closes by a click, and the window stays.
      document.body.append(toast)
      await expect
        .poll(() => shadow(toast, '.lintje-toast__close')?.checkVisibility() ?? false)
        .toBe(true)
      await userEvent.click(shadow(toast, '.lintje-toast__close')!)
      await expect.poll(() => closed).toBe(2)
      expect(view.asked()).toBe(0)
      expect(dialogs()).toEqual([dialog])
    },
  )
})

/** A toast that stays, with an action, as a host shows it; resolves once it stands still. */
async function lastingToast(): Promise<HTMLElement> {
  const toast = Object.assign(document.createElement('lintje-toast'), {
    kind: 'error' as const,
    action: 'Opnieuw proberen',
  })
  toast.textContent = 'De melding is niet opgeslagen.'
  document.body.append(toast)
  await expect
    .poll(() => shadow(toast, '.lintje-toast__close')?.checkVisibility() ?? false)
    .toBe(true)
  await Promise.all(toast.shadowRoot!.getAnimations().map((animation) => animation.finished))
  return shadow(toast, '.lintje-toast')!
}

/** Focuses each footer button in turn and finds it clear of the toast. */
async function buttonsClear(element: HTMLElement, box: HTMLElement): Promise<void> {
  for (const button of element.querySelectorAll('lintje-button')) {
    const target = focusTarget(button as HTMLElement)
    target.focus()
    expect(deepActiveElement()).toBe(target)
    await expect
      .poll(
        () => {
          const a = box.getBoundingClientRect()
          const b = target.getBoundingClientRect()
          return a.bottom <= b.top || a.top >= b.bottom || a.right <= b.left || a.left >= b.right
        },
        { message: `${button.textContent} lies under the toast` },
      )
      .toBe(true)
  }
}

/** A window with a footer of two buttons and content `height` px tall. */
function footedWindow(
  tag: 'lintje-drawer' | 'lintje-modal' | 'lintje-dialog',
  height: number,
): Window {
  const element = Object.assign(document.createElement(tag), { heading: 'Melding' }) as Window
  const slot = tag === 'lintje-drawer' ? 'footer' : 'actions'
  element.innerHTML = `<p style="height: ${height}px">Ingediend op 3 maart.</p>
    <lintje-button slot="${slot}" variant="tertiary">Annuleren</lintje-button>
    <lintje-button slot="${slot}" variant="primary">Opslaan</lintje-button>`
  document.body.append(element)
  element.open = true
  return element
}

describe.each([1440, 390])('a lasting toast over a window, at %i px', (width) => {
  it.each(['lintje-drawer', 'lintje-modal'] as const)(
    'does not cover the focused footer button of a %s',
    async (tag) => {
      await atWidth(width)
      // Tall content puts the footer at the bottom of the screen.
      const element = footedWindow(tag, 2000)
      await settled(element)
      const box = await lastingToast()
      const dialog = dialogs()[0]!
      await buttonsClear(element, box)
      expect(dialogs()).toEqual([dialog])
    },
  )
})

describe('a lasting toast beside a dialog', () => {
  it('stays in its corner when the dialog stands in the middle, at 1440 px', async () => {
    await atWidth(1440)
    const box = await lastingToast()
    const corner = box.getBoundingClientRect().bottom
    const element = footedWindow('lintje-dialog', 40)
    await settled(element)
    await frames()
    expect(box.getBoundingClientRect().bottom).toBe(corner)
  })

  it('keeps the buttons of a dialog on a low phone screen clear', async () => {
    await page.viewport(390, 420)
    await expect.poll(() => window.innerHeight).toBe(420)
    // Content taller than the screen: the dialog's footer reaches the toast's place.
    const element = footedWindow('lintje-dialog', 600)
    await settled(element)
    const box = await lastingToast()
    await buttonsClear(element, box)
  })
})

/** A window inside its scrim: only a press that starts and ends on the scrim asks to close. */
const SCRIMS: { name: string; tag: string; frame: string; scrim: string }[] = [
  {
    name: 'lintje-modal',
    tag: 'lintje-modal',
    frame: '.lintje-modal',
    scrim: '.lintje-modal__scrim',
  },
  {
    name: 'lintje-dialog',
    tag: 'lintje-dialog',
    frame: '.lintje-dialog',
    scrim: '.lintje-dialog__scrim',
  },
  {
    name: 'lintje-app-search',
    tag: 'lintje-app-search',
    frame: '.lintje-app-search',
    scrim: '.lintje-app-search__scrim',
  },
]

describe.each(SCRIMS)('$name with a real pointer', ({ tag, frame, scrim }) => {
  // The scrim's corner: the window covers its middle.
  const corner = { x: 4, y: 4 }

  async function opened(): Promise<{ element: HTMLElement; asked: () => number }> {
    const element = Object.assign(document.createElement(tag) as HTMLElement & { open: boolean }, {
      heading: 'Venster',
    })
    element.innerHTML = '<p>Inhoud van het venster</p>'
    let asked = 0
    element.addEventListener('lintje-close', () => asked++)
    document.body.append(element)
    element.open = true
    await expect.poll(() => shadow(element, frame)?.checkVisibility() ?? false).toBe(true)
    return { element, asked: () => asked }
  }

  it('closes nothing on a drag out of the window onto the scrim', async () => {
    const { element, asked } = await opened()
    await userEvent.dragAndDrop(shadow(element, frame)!, shadow(element, scrim)!, {
      targetPosition: corner,
    })
    expect(asked()).toBe(0)
  })

  it('closes nothing on a drag from the scrim into the window', async () => {
    const { element, asked } = await opened()
    await userEvent.dragAndDrop(shadow(element, scrim)!, shadow(element, frame)!, {
      sourcePosition: corner,
    })
    expect(asked()).toBe(0)
  })

  it('asks to close on a click on the scrim', async () => {
    const { element, asked } = await opened()
    await userEvent.click(shadow(element, scrim)!, { position: corner })
    await expect.poll(asked).toBe(1)
  })
})

describe('header content in a dialog', () => {
  it('is in the Tab order after the heading and before the close button', async () => {
    const dialog = Object.assign(document.createElement('lintje-dialog'), {
      heading: 'Naam wijzigen',
      open: true,
    })
    dialog.innerHTML = `<lintje-button slot="header" variant="tertiary">Uitleg</lintje-button>
      <lintje-text-input label="Naam"></lintje-text-input>`
    document.body.append(dialog)
    const help = dialog.querySelector<HTMLElement>('lintje-button')!
    await expect.poll(() => focusTarget(help).checkVisibility()).toBe(true)
    const close = dialog.shadowRoot!.querySelector<HTMLElement>('.lintje-dialog__close')!
    const field = dialog
      .querySelector('lintje-text-input')!
      .shadowRoot!.querySelector<HTMLElement>('input')!
    const frame = dialog.shadowRoot!.querySelector<HTMLElement>('.lintje-dialog')!
    expect(tabbables(frame)).toEqual([focusTarget(help), close, field])
    focusTarget(help).focus()
    await tab()
    expect(deepActiveElement()).toBe(close)
    await shiftTab()
    expect(deepActiveElement()).toBe(focusTarget(help))
    // From the last stop, Tab wraps to the header content first.
    field.focus()
    await tab()
    expect(deepActiveElement()).toBe(focusTarget(help))
  })

  it('takes a line under the heading at 390 px, the close button beside the heading', async () => {
    const dialog = Object.assign(document.createElement('lintje-dialog'), {
      heading: 'Behandeltermijn van de aanvraag voor een evenementenvergunning verlengen',
      open: true,
    })
    dialog.innerHTML = `<lintje-badge slot="header">Concept</lintje-badge>
      <lintje-button slot="header" variant="tertiary">Uitleg</lintje-button>Tekst.`
    document.body.append(dialog)
    // Mounted first, then resized: WebKit keeps the media queries of a sheet no connected element
    // adopts as they were.
    await dialog.updateComplete
    await page.viewport(390, 844)
    await expect.poll(() => window.innerWidth).toBe(390)
    const root = dialog.shadowRoot!
    await expect
      .poll(() => root.querySelector('.lintje-dialog__extra')?.checkVisibility())
      .toBe(true)
    const box = (selector: string): DOMRect => root.querySelector(selector)!.getBoundingClientRect()
    const frame = box('.lintje-dialog')
    const heading = box('.lintje-dialog__heading')
    const close = box('.lintje-dialog__close')
    const extra = box('.lintje-dialog__extra')
    expect(close.right).toBeLessThanOrEqual(frame.right)
    expect(close.top).toBeLessThan(heading.bottom)
    expect(extra.top).toBeGreaterThanOrEqual(heading.bottom)
    // The heading keeps the row but for the close button and the gap.
    expect(heading.width).toBeGreaterThan(frame.width - close.width - 80)
    for (const item of dialog.querySelectorAll('[slot="header"]')) {
      expect(item.getBoundingClientRect().width).toBeGreaterThan(40)
    }
  })
})

describe('the known failures', () => {
  it('are all still failing', () => {
    const stale = KNOWN.filter(
      (entry) =>
        !seen.has(entry) &&
        (ran.some((label) => entry.test(label)) || !LABELS.some((label) => entry.test(label))),
    ).map(String)
    expect(stale, `fixed, so take out of KNOWN:\n${stale.join('\n')}`).toHaveLength(0)
  })
})

/* examples/meldingen: the answer in the dialog closes the drawer below it too. */
describe('a dialog over a drawer', () => {
  it.each(['the drawer', 'the dialog'])(
    'gives the focus to what opened the drawer, with %s closed first',
    async (first) => {
      document.body.innerHTML = `<main tabindex="-1"><div style="height: 1500px"></div>
        <button id="opener">Open</button><div style="height: 1500px"></div></main>
        <lintje-drawer heading="Melding"><button id="inside">Sluiten</button></lintje-drawer>
        <lintje-dialog heading="Weggooien?"><button id="answer">Ja</button></lintje-dialog>`
      const part = <T extends HTMLElement>(selector: string): T =>
        document.querySelector<T>(selector)!
      type Layer = HTMLElement & { open: boolean; updateComplete: Promise<unknown> }
      const drawer = part<Layer>('lintje-drawer')
      const dialog = part<Layer>('lintje-dialog')
      const opener = part('#opener')
      opener.scrollIntoView({ block: 'center' })
      opener.focus()
      const top = opener.getBoundingClientRect().top
      drawer.open = true
      await expect.poll(() => part('#inside').checkVisibility()).toBe(true)
      part('#inside').focus()
      dialog.open = true
      await expect.poll(() => dialog.contains(document.activeElement)).toBe(true)
      for (const layer of first === 'the drawer' ? [drawer, dialog] : [dialog, drawer])
        layer.open = false
      await expect.poll(() => document.activeElement).toBe(opener)
      expect(opener.getBoundingClientRect().top).toBeCloseTo(top, 0)
    },
  )

  it('leaves the focus in the drawer when the dialog opened with nothing focused', async () => {
    document.body.innerHTML = `<main tabindex="-1"><button id="opener">Open</button></main>
      <lintje-drawer heading="Melding"><button id="inside">Verwijderen</button></lintje-drawer>
      <lintje-dialog heading="Weggooien?"><button id="answer">Ja</button></lintje-dialog>`
    type Layer = HTMLElement & { open: boolean; updateComplete: Promise<unknown> }
    const [drawer, dialog] = ['lintje-drawer', 'lintje-dialog'].map((tag) =>
      document.querySelector<Layer>(tag)!,
    ) as [Layer, Layer]
    document.querySelector<HTMLElement>('#opener')!.focus()
    drawer.open = true
    const inside = document.querySelector<HTMLElement>('#inside')!
    await expect.poll(() => inside.checkVisibility()).toBe(true)
    inside.focus()
    inside.remove()
    dialog.open = true
    await expect.poll(() => holdsFocus(dialog)).toBe(true)
    dialog.open = false
    await expect.poll(() => holdsFocus(drawer)).toBe(true)
    // Again, and now the drawer goes first: what opened it takes the focus.
    ;(document.activeElement as HTMLElement).blur()
    dialog.open = true
    await expect.poll(() => holdsFocus(dialog)).toBe(true)
    drawer.open = false
    await drawer.updateComplete
    dialog.open = false
    await expect.poll(() => document.activeElement?.id).toBe('opener')
  })
})

describe('een blad dat halverwege omkeert', () => {
  const motion = (value: 'reduce' | 'no-preference'): Promise<unknown> =>
    cdp().send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value }],
    })

  it.skipIf(server.browser !== 'chromium')('gaat verder van waar het staat', async () => {
    await motion('no-preference')
    const element = document.createElement('lintje-filter-sheet')
    document.body.append(element)
    element.open = true
    await element.updateComplete
    const sheet = shadow(element, '.lintje-sheet')!
    const down = (): number => new DOMMatrixReadOnly(getComputedStyle(sheet).transform).m42
    const running = (): Animation => sheet.getAnimations()[0]!
    // Held halfway, so the test does not race the clock.
    running().currentTime = 60
    const entering = down()
    expect(entering).toBeGreaterThan(20)
    element.open = false
    await element.updateComplete
    running().currentTime = 0
    expect(Math.abs(down() - entering)).toBeLessThan(40)
    running().currentTime = 60
    const leaving = down()
    element.open = true
    await element.updateComplete
    running().currentTime = 0
    expect(Math.abs(down() - leaving)).toBeLessThan(40)
    await motion('reduce')
  })
})
