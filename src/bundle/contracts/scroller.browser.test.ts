/**
 * Every scroller the keyboard must reach (WCAG 2.1.1): it is a Tab stop with a role and a name,
 * and the arrow keys scroll it. Safari gives a scroller no Tab stop of its own, so an element
 * that scrolls what the host gave it takes one. A block in running text takes it only while it
 * scrolls, and gives it up when it fits.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { server, userEvent } from 'vitest/browser'
import { deepActiveElement, tabbables } from '../../core/focus'
import { TAB } from '../../core/test-keys'
import '../../components/content/code/code'
import '../../components/content/prose/prose'
import '../../components/layout/tile/tile'
import '../../components/tables/data-table/data-table'
import '../../components/content/document-viewer/document-viewer'
import { pageProse } from '../../../scripts/page-prose.mjs'
import proseCss from '../../components/content/prose/prose.css?raw'
import resetCss from '../../components/content/prose/prose-page.css?raw'

interface Row {
  name: string
  /** The element, holding more than its box shows. */
  mount: () => HTMLElement
  scroller: (element: HTMLElement) => HTMLElement | null | undefined
  /** The name a reader hears. */
  label: string
  /** The key that scrolls it. */
  key: '{ArrowRight}' | '{ArrowDown}'
  /** A Tab stop only while it scrolls. */
  onlyWhenScrolling?: true
}

const LONG_LINE =
  'GET /api/loketten/amsterdam-centrum/wachttijd?van=2026-10-01&tot=2026-10-07&per=kwartier&mediaan=true'

/** HTML in the slot of `lintje-prose`, which takes its look from the page's `prose.css`. */
function slotted(html: string): HTMLElement {
  const element = document.createElement('lintje-prose')
  element.innerHTML = html
  return element
}

/** A page of a document that needs no request. */
const PAGE =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="90"><rect width="160" height="90" fill="#ccc"/></svg>',
  )

const pageSheet = document.createElement('style')
pageSheet.textContent = pageProse(proseCss, resetCss)
document.head.append(pageSheet)

const ROWS: Row[] = [
  {
    name: 'lintje-code',
    mount: () => Object.assign(document.createElement('lintje-code'), { text: LONG_LINE }),
    scroller: (element) => element.shadowRoot?.querySelector('pre'),
    label: 'Codeblok',
    key: '{ArrowRight}',
  },
  {
    name: 'lintje-prose :: a block of code in its html',
    mount: () =>
      Object.assign(document.createElement('lintje-prose'), {
        html: `<p>Zo vraag je het op:</p><pre><code>${LONG_LINE.replaceAll('&', '&amp;')}</code></pre>`,
      }),
    scroller: (element) => element.shadowRoot?.querySelector('pre'),
    label: 'Codeblok',
    key: '{ArrowRight}',
    onlyWhenScrolling: true,
  },
  {
    name: 'lintje-prose :: a wide table in its html',
    mount: () =>
      Object.assign(document.createElement('lintje-prose'), {
        // A cell wraps at a slash; a name has no place to break.
        html: `<table><thead><tr><th>Sleutel</th></tr></thead><tbody><tr><td><code>${LONG_LINE.replaceAll(/\W/g, '_')}</code></td></tr></tbody></table>`,
      }),
    scroller: (element) => element.shadowRoot?.querySelector('.lintje-prose__table'),
    label: 'Tabel',
    key: '{ArrowRight}',
    onlyWhenScrolling: true,
  },
  {
    name: 'lintje-prose :: a block of code in its slot',
    mount: () =>
      slotted(
        `<p>Zo vraag je het op:</p><pre><code>${LONG_LINE.replaceAll('&', '&amp;')}</code></pre>`,
      ),
    scroller: (element) => element.querySelector('pre'),
    label: 'Codeblok',
    key: '{ArrowRight}',
    onlyWhenScrolling: true,
  },
  {
    name: 'lintje-prose :: a wide table in its slot',
    mount: () =>
      slotted(
        `<table><thead><tr><th>Sleutel</th></tr></thead><tbody><tr><td><code>${LONG_LINE.replaceAll(/\W/g, '_')}</code></td></tr></tbody></table>`,
      ),
    scroller: (element) => element.querySelector('.lintje-prose__table'),
    label: 'Tabel',
    key: '{ArrowRight}',
    onlyWhenScrolling: true,
  },
  {
    name: 'lintje-data-table :: a table wider than its tile',
    mount: () =>
      Object.assign(document.createElement('lintje-data-table'), {
        data: {
          caption: 'Loketten met hun cijfers',
          columns: Array.from({ length: 6 }, (_, i) => ({
            key: `c${i}`,
            header: `Kolom met een lange kop ${i}`,
          })),
          rows: [
            Object.fromEntries(
              Array.from({ length: 6 }, (_, i) => [`c${i}`, `een_lange_waarde_${i}`]),
            ),
          ],
        },
      }),
    scroller: (element) => element.shadowRoot?.querySelector('.lintje-data-table__scroller'),
    label: 'Loketten met hun cijfers',
    key: '{ArrowRight}',
    onlyWhenScrolling: true,
  },
  {
    name: 'lintje-document-viewer',
    mount: () => {
      const viewer = Object.assign(document.createElement('lintje-document-viewer'), {
        name: 'Besluit.pdf',
        pages: [PAGE, PAGE],
      })
      viewer.style.height = '240px'
      return viewer
    },
    scroller: (element) => element.shadowRoot?.querySelector('.lintje-document-viewer__view'),
    label: 'Besluit.pdf',
    key: '{ArrowDown}',
  },
  {
    name: 'lintje-tile :: content-scroll',
    mount: () => {
      const tile = Object.assign(document.createElement('lintje-tile'), {
        heading: 'Toelichting per loket',
        contentScroll: true,
      })
      tile.style.height = '200px'
      tile.innerHTML = Array.from(
        { length: 12 },
        (_, index) => `<p>Loket ${index + 1}: de wachttijd ligt binnen de norm.</p>`,
      ).join('')
      return tile
    },
    scroller: (element) => element.shadowRoot?.querySelector('.lintje-tile__content'),
    label: 'Toelichting per loket',
    key: '{ArrowDown}',
  },
]

/** The name from `aria-label`, or from what `aria-labelledby` points at in the same root. */
function nameOf(element: HTMLElement): string {
  const label = element.getAttribute('aria-label')
  if (label) return label
  const root = element.getRootNode() as Document | ShadowRoot
  return (element.getAttribute('aria-labelledby') ?? '')
    .split(' ')
    .map((id) => root.getElementById(id)?.textContent?.trim() ?? '')
    .join(' ')
    .trim()
}

afterEach(() => document.body.replaceChildren())

describe.each(ROWS)('$name', (row) => {
  it('is a Tab stop with a role and a name, and scrolls with the arrow keys', async () => {
    const before = Object.assign(document.createElement('button'), { textContent: 'Begin' })
    const box = document.createElement('div')
    box.style.width = '320px'
    const element = row.mount()
    box.append(element)
    document.body.append(before, box)
    await (element as HTMLElement & { updateComplete?: Promise<unknown> }).updateComplete
    await expect.poll(() => row.scroller(element)).toBeTruthy()
    const scroller = row.scroller(element)!
    const sideways = row.key === '{ArrowRight}'
    // There is something to scroll to, once a page's picture has loaded.
    await expect
      .poll(() =>
        sideways
          ? scroller.scrollWidth > scroller.clientWidth
          : scroller.scrollHeight > scroller.clientHeight,
      )
      .toBe(true)

    // A click, not `focus()`: it gives the test's frame the keyboard in WebKit.
    await userEvent.click(before)
    // Tab comes from the stop before the scroller: the element's toolbar may stand in between.
    if (row.onlyWhenScrolling) await expect.poll(() => scroller.getAttribute('tabindex')).toBe('0')
    const order = tabbables(document.body)
    const at = order.indexOf(scroller)
    if (at > 0) order[at - 1]!.focus()
    await userEvent.keyboard(TAB)
    await expect.poll(() => deepActiveElement()).toBe(scroller)
    expect(scroller.getAttribute('role')).toBe('region')
    expect(nameOf(scroller)).toBe(row.label)

    // The browser scrolls a focused scroller itself; Playwright's WebKit delivers the arrow to it
    // only now and then, so there the Tab stop is the proof.
    if (server.browser === 'webkit') return
    await userEvent.keyboard(row.key)
    await expect
      .poll(() => (sideways ? scroller.scrollLeft : scroller.scrollTop))
      .toBeGreaterThan(0)
  })
})

describe.each(ROWS.filter((row) => row.onlyWhenScrolling))('$name, when it fits', (row) => {
  it('is no Tab stop and no region, and becomes one when it no longer fits', async () => {
    const box = document.createElement('div')
    box.style.width = '2000px'
    const element = row.mount()
    box.append(element)
    document.body.append(box)
    await (element as HTMLElement & { updateComplete?: Promise<unknown> }).updateComplete
    await expect.poll(() => row.scroller(element)).toBeTruthy()
    const scroller = row.scroller(element)!
    expect(scroller.scrollWidth).toBeLessThanOrEqual(scroller.clientWidth)
    await expect.poll(() => scroller.hasAttribute('tabindex')).toBe(false)
    expect(scroller.hasAttribute('role')).toBe(false)
    expect(scroller.hasAttribute('aria-label')).toBe(false)

    box.style.width = '320px'
    await expect.poll(() => scroller.getAttribute('tabindex')).toBe('0')
    expect(scroller.getAttribute('role')).toBe('region')
    expect(nameOf(scroller)).toBe(row.label)

    box.style.width = '2000px'
    await expect.poll(() => scroller.hasAttribute('tabindex')).toBe(false)
    expect(scroller.hasAttribute('role')).toBe(false)
  })
})
