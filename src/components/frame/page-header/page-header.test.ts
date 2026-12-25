/**
 * The heading outline of a page: the shell's name is the one `h1`, the page header's title the
 * `h2`, a tile's title an `h3`.
 *
 * happy-dom has no layout, so in the side layout both the top bar and the mobile header are in
 * the tree; on a real page one of the two is `display: none` at every width. The outline is
 * therefore read twice — once without the mobile header (the desktop path) and once without the
 * top bar (below 768 px).
 */
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import '../shell/shell'
import './page-header'
import { getFrameState } from '../../../core/frame-state'
import '../../layout/tile/tile'
import type { LintjeShell } from '../shell/shell'
import type { LintjePageHeader } from './page-header'
import type { LintjeTile } from '../../layout/tile/tile'

beforeAll(() => {
  // The shell observes its navigation bar and the page header its title; happy-dom has neither.
  const Stub = class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  globalThis.ResizeObserver ??= Stub as unknown as typeof ResizeObserver
  globalThis.IntersectionObserver ??= Stub as unknown as typeof IntersectionObserver
})

const viewport = (width: number): void =>
  (
    window as unknown as { happyDOM: { setViewport(size: { width: number }): void } }
  ).happyDOM.setViewport({ width })

const mounted: HTMLElement[] = []
afterEach(() => {
  for (const element of mounted.splice(0)) element.remove()
  viewport(1024)
})

async function mountPage(): Promise<HTMLElement> {
  const page = document.createElement('div')
  const shell = document.createElement('lintje-shell') as LintjeShell
  shell.data = {
    name: 'Dashboard Vergunningen',
    layout: 'side',
    navigation: [],
    user: { initials: 'MV', name: 'M. Visser', role: 'Analist' },
    pageName: 'Overzicht',
  }
  const header = document.createElement('lintje-page-header') as LintjePageHeader
  header.slot = 'header'
  header.data = { kicker: 'Dashboard Vergunningen', title: 'Overzicht' }
  const tile = document.createElement('lintje-tile') as LintjeTile
  tile.heading = 'Aanvragen per uur'
  shell.append(header, tile)
  page.append(shell)
  document.body.append(page)
  mounted.push(page)
  await Promise.all([shell.updateComplete, header.updateComplete, tile.updateComplete])
  return page
}

/**
 * Every heading in document order, through shadow roots, skipping `skip`. The light DOM is walked
 * after the shadow root, so the slotted header and tile land in `main`'s place.
 */
function outline(node: Element, skip: string): string[] {
  if (node.matches(skip)) return []
  const own = /^H[1-6]$/.test(node.tagName) ? [`${node.tagName}:${node.textContent?.trim()}`] : []
  const children = [...(node.shadowRoot?.children ?? []), ...node.children]
  return [...own, ...children.flatMap((child) => outline(child, skip))]
}

describe('the heading outline', () => {
  it('runs h1 → h2 → h3 on the desktop path', async () => {
    const page = await mountPage()
    expect(outline(page, '.lintje-mobile-header')).toEqual([
      'H1:Dashboard Vergunningen',
      'H2:Overzicht',
      'H3:Aanvragen per uur',
    ])
  })

  it('runs h1 → h2 → h3 below 768 px', async () => {
    viewport(390)
    const page = await mountPage()
    expect(outline(page, '.lintje-top-bar')).toEqual([
      'H1:Dashboard Vergunningen',
      'H2:Overzicht',
      'H3:Aanvragen per uur',
    ])
  })
})

describe('lintje-page-header', () => {
  it('renders the page title as an h2 and no h1', async () => {
    const page = await mountPage()
    const header = page.querySelector('lintje-page-header')!.shadowRoot!
    expect(header.querySelector('.lintje-page-header__title')!.tagName).toBe('H2')
    expect(header.querySelector('h1')).toBeNull()
  })
})

describe('lintje-page-header without a shell', () => {
  async function mountAlone(markup = ''): Promise<LintjePageHeader> {
    const header = document.createElement('lintje-page-header') as LintjePageHeader
    header.innerHTML = markup
    header.data = { title: 'Meldingen', description: '32 meldingen' }
    document.body.append(header)
    mounted.push(header)
    await header.updateComplete
    return header
  }

  it('draws the title and description without a kicker', async () => {
    const root = (await mountAlone()).shadowRoot!
    expect(root.querySelector('h2')!.textContent).toBe('Meldingen')
    expect(root.querySelector('.lintje-page-header__description')!.textContent).toBe('32 meldingen')
    expect(root.querySelector('.lintje-page-header__kicker')).toBeNull()
  })

  it('keeps the description under the title below 768 px', async () => {
    viewport(390)
    const header = document.createElement('lintje-page-header') as LintjePageHeader
    header.data = { kicker: 'Beheer', title: 'Meldingen', description: '32 meldingen' }
    document.body.append(header)
    mounted.push(header)
    await header.updateComplete
    const root = header.shadowRoot!
    // The kicker only stands there below 768 px, so it proves the phone view is drawn.
    expect(root.querySelector('.lintje-page-header__kicker')!.textContent).toBe('Beheer')
    expect(root.querySelector('.lintje-page-header__description')!.textContent).toBe('32 meldingen')
  })

  it('puts breadcrumbs above the title and actions on its right, through named slots', async () => {
    const header = await mountAlone(
      '<nav slot="breadcrumbs">Beheer</nav><button slot="actions">Exporteren</button>',
    )
    const root = header.shadowRoot!
    const crumbs = root.querySelector<HTMLSlotElement>('slot[name="breadcrumbs"]')!
    const actions = root.querySelector<HTMLSlotElement>('slot[name="actions"]')!
    expect(crumbs.assignedElements()[0]!.textContent).toBe('Beheer')
    expect(actions.assignedElements()[0]!.textContent).toBe('Exporteren')
    // The trail comes before the title, the actions after it.
    const title = root.querySelector('h2')!
    expect(crumbs.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(actions.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy()
    actions.dispatchEvent(new Event('slotchange'))
    await header.updateComplete
    expect(root.querySelector('.lintje-page-header__actions')!.classList.contains('is-empty')).toBe(
      false,
    )
  })

  it('takes hidden tabs for no tabs, and follows them when they show', async () => {
    const header = await mountAlone('<div slot="tabs" hidden>Delen</div>')
    const slot = header.shadowRoot!.querySelector<HTMLSlotElement>('slot[name="tabs"]')!
    slot.dispatchEvent(new Event('slotchange'))
    expect(header.hasTabs).toBe(false)
    ;(header.firstElementChild as HTMLElement).hidden = false
    await new Promise((resolve) => setTimeout(resolve))
    expect(header.hasTabs).toBe(true)
  })

  it('leaves an empty actions slot out of the layout', async () => {
    const root = (await mountAlone()).shadowRoot!
    expect(root.querySelector('.lintje-page-header__actions')!.classList.contains('is-empty')).toBe(
      true,
    )
  })
})

/** How many title observers `mount` creates, with a counting stand-in for the observer. */
async function countObservers(
  mount: () => Promise<LintjePageHeader>,
): Promise<{ created: number; header: LintjePageHeader }> {
  const original = globalThis.IntersectionObserver
  let created = 0
  globalThis.IntersectionObserver = class {
    constructor() {
      created++
    }
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  } as unknown as typeof IntersectionObserver
  try {
    const header = await mount()
    return { created, header }
  } finally {
    globalThis.IntersectionObserver = original
  }
}

describe('lintje-page-header in the shell', () => {
  async function mountInShell(slot = 'header'): Promise<LintjePageHeader> {
    const shell = document.createElement('lintje-shell') as LintjeShell
    shell.data = { name: 'Beheer', navigation: [] }
    const header = document.createElement('lintje-page-header') as LintjePageHeader
    header.slot = slot
    header.data = { title: 'Meldingen', description: '32 meldingen' }
    shell.append(header)
    document.body.append(shell)
    mounted.push(shell)
    await Promise.all([shell.updateComplete, header.updateComplete])
    return header
  }

  it('stands flush as the title row, with its description', async () => {
    const root = (await mountInShell()).shadowRoot!
    expect(root.querySelector('.lintje-page-header')!.classList).toContain(
      'lintje-page-header--shell',
    )
    expect(root.querySelector('.lintje-page-header__description')).not.toBeNull()
  })

  it("stands as a band, not flush, outside the shell's header slot", async () => {
    const root = (await mountInShell('')).shadowRoot!
    expect(root.querySelector('.lintje-page-header')!.classList).not.toContain(
      'lintje-page-header--shell',
    )
  })

  it('watches no title for a top bar and tells the store nothing', async () => {
    const counted = await countObservers(() => mountInShell())
    expect(counted.created).toBe(0)
    counted.header.remove()
    expect(getFrameState().titleHidden).toBe(false)
  })

  it('does watch its title outside the shell, so the count above is a real one', async () => {
    const counted = await countObservers(async () => {
      const header = document.createElement('lintje-page-header') as LintjePageHeader
      header.data = { title: 'Overzicht' }
      document.body.append(header)
      mounted.push(header)
      await header.updateComplete
      return header
    })
    expect(counted.created).toBeGreaterThan(0)
  })
})

describe('lintje-page-header editable', () => {
  it('puts a pencil beside the title that asks to rename, only when editable', async () => {
    const header = document.createElement('lintje-page-header') as LintjePageHeader
    header.data = { title: 'Teamoverleg 2 oktober' }
    document.body.append(header)
    mounted.push(header)
    await header.updateComplete
    expect(header.shadowRoot!.querySelector('.lintje-page-header__edit')).toBeNull()
    header.editable = true
    await header.updateComplete
    const pencil = header.shadowRoot!.querySelector<HTMLElement>('.lintje-page-header__edit')!
    expect(pencil.getAttribute('label')).toBe('Naam wijzigen')
    let asked = 0
    header.addEventListener('lintje-title-edit', () => (asked += 1))
    pencil.click()
    expect(asked).toBe(1)
  })
})

describe('lintje-page-header in a shell with a light menu', () => {
  it('is the band while the shell says nav-tone="light", and follows a change', async () => {
    const shell = document.createElement('lintje-shell')
    shell.setAttribute('nav-tone', 'light')
    const header = document.createElement('lintje-page-header') as LintjePageHeader
    header.slot = 'header'
    header.data = { title: 'Overzicht' }
    shell.append(header)
    document.body.append(shell)
    // happy-dom connects the child before the shell has mirrored its tone: a tick for the observer.
    await new Promise((resolve) => setTimeout(resolve))
    await header.updateComplete
    const block = () => header.shadowRoot!.querySelector('.lintje-page-header')!
    expect(block().classList.contains('lintje-page-header--band')).toBe(true)
    shell.removeAttribute('nav-tone')
    await new Promise((resolve) => setTimeout(resolve))
    await header.updateComplete
    expect(block().classList.contains('lintje-page-header--band')).toBe(false)
  })

  it('stays off the band deeper in the content, as in a specimen', async () => {
    const shell = document.createElement('lintje-shell')
    shell.setAttribute('nav-tone', 'light')
    const stage = document.createElement('div')
    const header = document.createElement('lintje-page-header') as LintjePageHeader
    header.data = { title: 'Overzicht' }
    stage.append(header)
    shell.append(stage)
    document.body.append(shell)
    mounted.push(shell)
    await new Promise((resolve) => setTimeout(resolve))
    await header.updateComplete
    const block = header.shadowRoot!.querySelector('.lintje-page-header')!
    expect(block.classList.contains('lintje-page-header--band')).toBe(false)
  })
})

describe('the kind before the title', () => {
  async function header(data: LintjePageHeader['data']): Promise<ShadowRoot> {
    const element = document.createElement('lintje-page-header') as LintjePageHeader
    element.data = data
    document.body.append(element)
    mounted.push(element)
    await element.updateComplete
    return element.shadowRoot!
  }

  it('stands on its surface, named, larger than on a phone', async () => {
    const kind = { icon: 'functioneel-info', iconColor: 'sky-blue', iconLabel: 'Aanvraag' } as const
    const mark = (await header({ title: 'Vergunning', ...kind })).querySelector<HTMLElement>(
      '.lintje-page-header__title-row > .lintje-page-header__mark',
    )!
    expect(mark.getAttribute('aria-label')).toBe('Aanvraag')
    expect(mark.style.width).toBe('48px')
    expect(mark.nextElementSibling?.tagName).toBe('H2')
  })

  it('is the plain icon without a colour', async () => {
    const root = await header({ title: 'Vergunning', icon: 'functioneel-info' })
    expect(root.querySelector('.lintje-page-header__icon')).not.toBeNull()
    expect(root.querySelector('.lintje-icon-surface')).toBeNull()
  })

  it('draws the chevron of the more link as the icon file, not as a character', async () => {
    const root = await header({ title: 'Vergunning', more: { href: '#meer' } })
    const more = root.querySelector('.lintje-page-header__more')!
    expect(more.textContent!.trim()).toBe('Meer over deze cijfers')
    expect(more.querySelector('svg')).not.toBeNull()
  })
})
