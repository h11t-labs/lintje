/**
 * The icon of a kind keeps the kind's name when its file is missing, and while it loads, in each
 * element that draws one; a list row without the file is a row without an icon.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadIcon, resetIcons, setIconSource } from '../../icons/loader'
import '../tables/list/list'
import '../tables/card/card'
import '../layout/tile/tile'
import '../frame/page-header/page-header'
import type { LintjeList } from '../tables/list/list'
import type { LintjeCard } from '../tables/card/card'
import type { LintjeTile } from '../layout/tile/tile'
import type { LintjePageHeader } from '../frame/page-header/page-header'

const NAME = 'functioneel-niet-in-de-bundel'
const KIND = { icon: NAME, iconColor: 'sky-blue', iconLabel: 'Aanvraag' } as const

beforeAll(() => {
  // The page header observes its title; happy-dom has no observer.
  const Stub = class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  globalThis.ResizeObserver ??= Stub as unknown as typeof ResizeObserver
  globalThis.IntersectionObserver ??= Stub as unknown as typeof IntersectionObserver
})

beforeEach(() => {
  resetIcons()
  setIconSource({ base: '/icons/' })
})

afterEach(() => {
  vi.unstubAllGlobals()
  resetIcons()
  document.body.replaceChildren()
})

/** A fetch that never answers: the file stays on its way. */
const loading = (): void => {
  vi.stubGlobal('fetch', () => new Promise(() => {}))
}

/** A fetch that answers 404: the name has no file. */
const absent = async (): Promise<void> => {
  vi.stubGlobal('fetch', async () => ({ ok: false, status: 404, text: async () => '' }))
  await loadIcon(NAME)
}

async function mount<T extends HTMLElement & { updateComplete: Promise<boolean> }>(
  tag: string,
  props: Partial<T>,
): Promise<ShadowRoot> {
  const element = Object.assign(document.createElement(tag) as T, props)
  document.body.append(element)
  await element.updateComplete
  return element.shadowRoot!
}

const ELEMENTS: [name: string, draw: () => Promise<ShadowRoot>][] = [
  [
    'lintje-list',
    () => mount<LintjeList>('lintje-list', { items: [{ id: 'a', title: 'Vergunning', ...KIND }] }),
  ],
  [
    'lintje-card',
    () => mount<LintjeCard>('lintje-card', { data: { id: 'a', title: 'Vergunning', ...KIND } }),
  ],
  ['lintje-tile', () => mount<LintjeTile>('lintje-tile', { heading: 'Vergunning', ...KIND })],
  [
    'lintje-page-header',
    () => mount<LintjePageHeader>('lintje-page-header', { data: { title: 'Vergunning', ...KIND } }),
  ],
]

describe.each(ELEMENTS)('%s with the kind on a surface', (_, draw) => {
  it('names the kind on the surface while the file loads', async () => {
    loading()
    const surface = (await draw()).querySelector('.lintje-icon-surface')!
    expect(surface.getAttribute('role')).toBe('img')
    expect(surface.getAttribute('aria-label')).toBe('Aanvraag')
  })

  it('keeps the name as hidden text without a file', async () => {
    await absent()
    const root = await draw()
    expect(root.querySelector('.lintje-icon-surface')).toBeNull()
    const names = [...root.querySelectorAll('.visually-hidden')].map((node) => node.textContent)
    expect(names).toContain('Aanvraag')
  })
})

describe('lintje-list without the file', () => {
  const rowOf = (root: ShadowRoot): HTMLElement => root.querySelector('.lintje-list__row')!

  it('draws the row without an icon column', async () => {
    await absent()
    const root = await mount<LintjeList>('lintje-list', {
      items: [{ id: 'a', title: 'Vergunning', ...KIND }],
    })
    expect(rowOf(root).classList.contains('has-icon')).toBe(false)
    expect(root.querySelector('.lintje-list--marks')).toBeNull()
  })

  it('draws a plain icon without a file as a row without an icon too', async () => {
    await absent()
    const root = await mount<LintjeList>('lintje-list', {
      items: [{ id: 'a', title: 'Vergunning', icon: NAME }],
    })
    expect(rowOf(root).classList.contains('has-icon')).toBe(false)
  })

  it('keeps the icon column while the file loads, so nothing shifts when it lands', async () => {
    loading()
    const root = await mount<LintjeList>('lintje-list', {
      items: [{ id: 'a', title: 'Vergunning', ...KIND }],
    })
    expect(rowOf(root).classList.contains('has-icon')).toBe(true)
    expect(root.querySelector('.lintje-list--marks')).not.toBeNull()
  })
})
