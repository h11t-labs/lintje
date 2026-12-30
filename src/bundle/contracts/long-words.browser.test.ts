/**
 * A word longer than its column, as a compound, a file name or an address is: it breaks inside
 * its box on a phone. It never runs out of the element, nor under a button, a count or the text
 * beside it, and what stands beside it never squeezes it to a few letters a line.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { page } from 'vitest/browser'
import '../../components/charts/kpi/kpi'
import '../../components/chat/chat-strip/chat-strip'
import '../../components/content/attachment/attachment'
import '../../components/content/gallery/gallery'
import '../../components/content/transcript/transcript'
import '../../components/feedback/announcement/announcement'
import '../../components/feedback/error-page/error-page'
import '../../components/feedback/progress-bar/progress-bar'
import '../../components/forms/error-summary/error-summary'
import '../../components/forms/page-feedback/page-feedback'
import '../../components/frame/breadcrumbs/breadcrumbs'
import '../../components/frame/footer/footer'
import '../../components/frame/hero/hero'
import '../../components/frame/page-header/page-header'
import '../../components/frame/sub-nav/sub-nav'
import '../../components/inputs/checkbox-group/checkbox-group'
import '../../components/inputs/radio-group/radio-group'
import '../../components/inputs/tag-input/tag-input'
import '../../components/layout/expander/expander'
import '../../components/layout/tabs/tabs'
import '../../components/layout/tile/tile'
import '../../components/overlays/dialog/dialog'
import '../../components/overlays/drawer/drawer'
import '../../components/overlays/modal/modal'
import '../../components/feedback/job-list/job-list'
import '../../components/tables/card/card'
import '../../components/tables/download-list/download-list'
import '../../components/tables/link-list/link-list'
import '../../components/tables/list/list'
import { frames } from '../../core/test-frames'

const WORD = 'Omgevingsvergunningsaanvraagprocedure'
const FILE = 'Beschikking_omgevingsvergunning_2026_definitief.pdf'
const MAIL = 'j.vandenberg-vanderheijden@dienstvergunningen.example.nl'

interface Row {
  name: string
  tag: string
  props: Record<string, unknown>
  /** The box the text stays in, when it is not the element's own: a window. */
  room?: string
  /** The column the element stands in on a wide screen, when 260 px is none it is made for. */
  wide?: number
}

const options = [
  { value: 'a', label: 'Arbeidsongeschiktheidsverzekering', count: 1234 },
  { value: 'b', label: 'Bijstand', count: 3 },
]

const ROWS: Row[] = [
  {
    name: 'dialog',
    tag: 'lintje-dialog',
    props: { open: true, heading: WORD },
    room: '.lintje-dialog',
  },
  {
    name: 'drawer',
    tag: 'lintje-drawer',
    props: { open: true, heading: WORD, subtitle: MAIL },
    room: '.lintje-drawer',
  },
  {
    name: 'modal',
    tag: 'lintje-modal',
    props: { open: true, heading: WORD, subtitle: MAIL },
    room: '.lintje-modal',
  },
  {
    name: 'announcement',
    tag: 'lintje-announcement',
    props: {
      data: {
        kind: 'error',
        title: `${FILE} is niet geüpload.`,
        text: `Kies ${FILE} opnieuw.`,
        dismissible: true,
      },
    },
  },
  {
    name: 'job list',
    tag: 'lintje-job-list',
    props: {
      jobs: [
        {
          id: '3',
          name: 'Vertaling',
          state: 'error',
          detail: `${FILE} is beschadigd`,
        },
      ],
    },
  },
  {
    name: 'list',
    tag: 'lintje-list',
    props: { items: [{ id: 'a', title: 'Zaak', sub: FILE, meta: '3 dagen' }] },
  },
  { name: 'progress bar', tag: 'lintje-progress-bar', props: { label: FILE, value: 40 } },
  {
    name: 'gallery',
    tag: 'lintje-gallery',
    props: { items: [{ src: 'data:,', alt: 'x', caption: FILE }] },
  },
  { name: 'error page', tag: 'lintje-error-page', props: { links: [{ label: FILE, href: '#' }] } },
  {
    name: 'attachment',
    tag: 'lintje-attachment',
    props: { data: { id: 'a', name: 'a.pdf', state: 'error', message: FILE } },
  },
  {
    name: 'transcript',
    tag: 'lintje-transcript',
    props: {
      segments: [
        {
          id: 'a',
          start: 62,
          speaker: 'Voorzitter Nieuwenhuizen',
          text: `Zie ${FILE}`,
          tags: [{ label: 'Actiepunt' }],
        },
        { id: 'b', start: 4000, speaker: 'mw. Van den Heuvel-Eibrink', text: 'Dank u.' },
      ],
    },
  },
  {
    name: 'tag input',
    tag: 'lintje-tag-input',
    props: { label: 'Woorden', value: [`https://www.example.nl/${WORD}`, 'kort'] },
  },
  { name: 'radio group', tag: 'lintje-radio-group', props: { label: 'Regeling', options } },
  { name: 'checkbox group', tag: 'lintje-checkbox-group', props: { label: 'Regeling', options } },
  {
    name: 'error summary',
    tag: 'lintje-error-summary',
    props: { items: [{ name: 'a', label: WORD, message: `${WORD} ontbreekt.` }] },
  },
  {
    name: 'chat strip',
    tag: 'lintje-chat-strip',
    props: {
      items: [
        { key: 'a', label: 'Regio', value: WORD },
        { key: 'b', label: 'Periode', value: WORD, options: [{ value: WORD, label: WORD }] },
        { key: 'c', label: WORD, value: WORD, pressed: false },
      ],
    },
  },
  {
    name: 'panel tabs',
    wide: 480,
    tag: 'lintje-tabs',
    props: {
      variant: 'panel',
      tabs: [
        { value: 'a', label: 'Contactgegevens', hint: 'Naam en telefoonnummer' },
        { value: 'b', label: 'Vergunningen', hint: 'Afgegeven en lopend' },
        { value: 'c', label: 'Bezwaarschriften', hint: 'Ingediende bezwaren' },
      ],
    },
  },
  { name: 'tile', tag: 'lintje-tile', props: { heading: WORD, subtitle: MAIL } },
  {
    name: 'expander',
    tag: 'lintje-expander',
    props: { heading: WORD, subtitle: MAIL, open: true },
  },
  {
    name: 'breadcrumbs',
    tag: 'lintje-breadcrumbs',
    props: { items: [{ label: 'Start', href: '#' }, { label: WORD, href: '#b' }, { label: 'Nu' }] },
  },
  {
    name: 'sub navigation',
    tag: 'lintje-sub-nav',
    props: { groups: [{ label: WORD, items: [{ label: MAIL, href: '#', active: true }] }] },
  },
  {
    name: 'page header',
    tag: 'lintje-page-header',
    props: { data: { title: WORD, description: MAIL } },
  },
  { name: 'hero', tag: 'lintje-hero', props: { heading: WORD, description: MAIL } },
  {
    name: 'link list',
    tag: 'lintje-link-list',
    props: { heading: WORD, items: [{ label: WORD, href: '#a', external: true }] },
  },
  {
    name: 'download list',
    tag: 'lintje-download-list',
    props: {
      heading: WORD,
      items: [
        {
          title: FILE,
          href: '#a',
          format: 'PDF',
          size: 1_200_000,
          description: WORD,
          versions: [{ label: WORD, href: '#b', format: 'ODT' }],
        },
      ],
    },
  },
  { name: 'page feedback', tag: 'lintje-page-feedback', props: { question: `${WORD}?` } },
  {
    name: 'card without a frame',
    tag: 'lintje-card',
    props: {
      plain: true,
      data: {
        title: WORD,
        description: WORD,
        href: '#a',
        icon: 'zoeken',
        meta: [WORD],
        facts: [{ label: WORD, value: 'Ja' }],
        status: { label: WORD, tone: 'success' },
      },
    },
  },
  {
    name: 'footer',
    tag: 'lintje-footer',
    props: {
      data: {
        tagline: WORD,
        columns: [{ heading: WORD, links: [{ label: WORD, href: '#a', external: true }] }],
        links: [{ label: WORD, href: '#b', external: true }],
      },
      backToTop: true,
    },
  },
]

/** Every element under `root`, shadow roots and slotted content included. */
function deep(root: Element | ShadowRoot): Element[] {
  return [...root.querySelectorAll('*')].flatMap((element) => [
    element,
    ...(element.shadowRoot ? deep(element.shadowRoot) : []),
  ])
}

interface Text {
  words: string
  owner: Element
  lines: DOMRect[]
}

/** Whether the text is cut with an ellipsis by its own box or one around it. */
function isCut(owner: Element | null): boolean {
  if (!owner) return false
  return getComputedStyle(owner).textOverflow === 'ellipsis' || isCut(owner.parentElement)
}

/** The lines of each piece of text on screen; one cut with an ellipsis stays in its own box. */
function texts(host: Element): Text[] {
  return deep(host.shadowRoot!).flatMap((owner) => {
    if (owner.closest('.visually-hidden, svg, style') || isCut(owner)) return []
    if (!owner.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return []
    return [...owner.childNodes].flatMap((node) => {
      if (node.nodeType !== Node.TEXT_NODE || !node.textContent!.trim()) return []
      const range = document.createRange()
      range.selectNodeContents(node)
      const lines = [...range.getClientRects()].filter((line) => line.width > 1)
      return lines.length ? [{ words: node.textContent!.trim(), owner, lines }] : []
    })
  })
}

const meet = (a: DOMRect, b: DOMRect): boolean =>
  Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
  Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 4

const width = window.innerWidth
const height = window.innerHeight
beforeEach(() => page.viewport(320, 900))
afterEach(async () => {
  document.body.innerHTML = ''
  delete document.documentElement.dataset.styleVersion
  await page.viewport(width, height)
})

describe.each(ROWS)('a long word in the $name', ({ tag, props, room, wide }) => {
  it.each([
    [320, 'classic'],
    [320, 'new'],
    [390, 'classic'],
    [390, 'new'],
    [1024, 'new'],
  ])('breaks inside its box at %i px, %s style', async (screen, style) => {
    await page.viewport(screen, 900)
    if (style === 'new') document.documentElement.dataset.styleVersion = 'new'
    const box = document.createElement('div')
    // On a wide screen the element stands in a side column.
    box.style.width = `${screen === 1024 ? (wide ?? 260) : screen - 32}px`
    const element = Object.assign(document.createElement(tag), props)
    box.append(element)
    document.body.append(box)
    await (element as unknown as { updateComplete: Promise<unknown> }).updateComplete
    await frames(3)

    const bounds = (room ? element.shadowRoot!.querySelector(room)! : box).getBoundingClientRect()
    const found = texts(element)
    expect(found.length).toBeGreaterThan(0)
    for (const { words, lines } of found) {
      for (const line of lines) {
        expect(line.left, words).toBeGreaterThanOrEqual(bounds.left - 1)
        expect(line.right, words).toBeLessThanOrEqual(bounds.right + 1)
      }
      if (lines.length > 1) {
        expect(Math.max(...lines.map((line) => line.width)), words).toBeGreaterThan(56)
      }
    }
    found.forEach((one, at) => {
      for (const other of found.slice(at + 1)) {
        const over = one.lines.some((a) => other.lines.some((b) => meet(a, b)))
        expect(over, `"${one.words}" over "${other.words}"`).toBe(false)
      }
    })
    const buttons = deep(element.shadowRoot!).filter((item) => item.matches('button, a'))
    for (const button of buttons) {
      const rect = button.getBoundingClientRect()
      for (const { words, owner, lines } of found) {
        const own = owner.getRootNode() === button.getRootNode() && button.contains(owner)
        const inside =
          owner.shadowRoot?.contains(button) ||
          (owner.getRootNode() as ShadowRoot).host?.contains?.(button)
        if (own || inside || rect.width === 0) continue
        expect(
          lines.some((line) => meet(line, rect)),
          `${words} under a button`,
        ).toBe(false)
      }
      if (rect.width && button.matches('button'))
        expect(rect.right).toBeLessThanOrEqual(bounds.right + 9)
    }
  })
})
