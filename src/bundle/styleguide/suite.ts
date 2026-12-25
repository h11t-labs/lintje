/**
 * The style guide in a real browser: every element's specimens, drawn as the style guide draws
 * them, in light and dark, at 1440 and 390 px — those of every group too, and each state an
 * element switches on the first specimen of every group. An element passes when its tags are defined,
 * nothing reaches `console.error`, every icon it names has a file, every hidden
 * label it draws stays inside it and axe finds no WCAG A or AA violation. It does not look at the page and it does not listen to a screen reader.
 *
 * Each part keeps all modes and widths of the specimens it draws.
 */
import type { Rows, Events } from '../../../scripts/rendered.mjs'
import { NO_FILE_ON_PURPOSE } from '../../../examples/styleguide/shared.js'
import { takeEvents } from '../event-guard'
import axe from 'axe-core'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { commands, page } from 'vitest/browser'
import { iconIsMissing } from '../../icons/loader'
import '../index'
import '../../../examples/styleguide/chat.css'
import { ELEMENTS, nameOf, type GuideElement } from './specimens'

declare module 'vitest/browser' {
  interface BrowserCommands {
    parkPointer: () => Promise<void>
    inspectContracts: (rows: Rows, events: Events) => Promise<string[]>
  }
}

const MODES = ['light', 'dark'] as const
/* Both house styles: the earlier one is the default, the new one every #317 change draws under. */
const STYLES = ['classic', 'new'] as const
const VIEWPORTS = [
  { name: '1440 px', width: 1440, height: 900 },
  { name: '390 px', width: 390, height: 844 },
]
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

export const PARTS = 4

/**
 * What axe finds today, per element: each entry has its GitHub issue above it and matches the
 * finding's line below. A finding that matches none fails its element; an entry that matches
 * nothing in a whole run fails too, so the fix takes its entry out.
 */
const KNOWN: Record<string, RegExp[]> = {}
const seen = new Set<RegExp>()
let drawn = 0

/** The icons asked for by name, so a name without a file is seen. */
const requested = new Set<string>()
const fetches = new Set<Promise<unknown>>()
const nativeFetch = window.fetch.bind(window)
window.fetch = (input, init) => {
  const request = nativeFetch(input, init)
  const url = input instanceof Request ? input.url : String(input)
  const icon = /\/dist-icons\/([^/?]+)\.svg/.exec(url)
  if (icon?.[1]) {
    requested.add(decodeURIComponent(icon[1]))
    const done: Promise<unknown> = request.then(
      () => fetches.delete(done),
      () => fetches.delete(done),
    )
    fetches.add(done)
  }
  return request
}

/** Every element under a node, through every shadow root. */
function deep(root: ParentNode, found: Element[] = []): Element[] {
  for (const element of root.querySelectorAll('*')) {
    found.push(element)
    if (element.shadowRoot) deep(element.shadowRoot, found)
  }
  return found
}

type Updating = Element & { updateComplete?: Promise<unknown>; isUpdatePending?: boolean }

/** The animations and transitions that end, in the document and in every shadow root. */
function ending(elements: Element[]): Animation[] {
  const roots = elements.flatMap((element) => element.shadowRoot ?? [])
  const running = [document, ...roots].flatMap((root) => root.getAnimations())
  // A finished animation that fills (`both`) stays in the list, though it no longer moves.
  return [...new Set(running)].filter(
    (animation) =>
      animation.playState !== 'finished' &&
      animation.effect?.getComputedTiming().endTime !== Infinity,
  )
}

/** A picture or a recording the browser is still reading. */
const loading = (element: Element): boolean =>
  element instanceof HTMLImageElement
    ? !element.complete
    : element instanceof HTMLMediaElement &&
      Boolean(element.getAttribute('src')) &&
      !element.error &&
      element.readyState === HTMLMediaElement.HAVE_NOTHING

/**
 * Waits until the page is still: nothing left to draw or to load, no transition running — three
 * frames in a row, because what an element starts (a child, a media event) lands a frame later.
 */
async function settle(): Promise<void> {
  for (let round = 0, still = 0; round < 120; round++) {
    const before = deep(document.body) as Updating[]
    // The audit covers the entire page without scrolling lazy images into view.
    for (const element of before) {
      if (element instanceof HTMLImageElement && element.loading === 'lazy')
        element.loading = 'eager'
    }
    await Promise.all([...before.map((element) => element.updateComplete), ...fetches])
    for (const animation of ending(before)) animation.finish()
    await new Promise((resolve) => requestAnimationFrame(resolve))
    const after = deep(document.body) as Updating[]
    const moving =
      fetches.size > 0 ||
      ending(after).length > 0 ||
      after.some((element) => element.isUpdatePending || loading(element))
    still = moving ? 0 : still + 1
    if (still === 3) return
  }
  throw new Error('Specimens did not settle within 120 frames')
}

/** One element's specimens on the page, built as `examples/styleguide/shared.js` builds them. */
function draw(item: GuideElement): void {
  const host = document.createElement('main')
  for (const specimen of item.specimens) {
    // A specimen's `log()` writes under the stage's frame: the figure around it.
    const figure = document.createElement('figure')
    figure.className = 'guide__specimen'
    const stage = document.createElement('div')
    stage.className = 'guide__stage'
    stage.innerHTML = specimen.html ?? ''
    figure.append(stage)
    host.append(figure)
    specimen.setup?.(stage)
    const owner = item.owner ?? item.tag
    if (specimen.state?.data && owner)
      for (const node of stage.querySelectorAll<HTMLElement & { data?: object }>(owner))
        if (node.data) node.data = { ...node.data, ...specimen.state.data }
  }
  document.body.append(host)
}

/** The colour a token resolves to on this page, as the browser writes it. */
function colourOf(token: string): string {
  const probe = document.createElement('span')
  probe.style.color = `var(${token})`
  document.body.append(probe)
  const colour = getComputedStyle(probe).color
  probe.remove()
  return colour
}

/** What axe finds and `KNOWN` does not hold, one line per node: the rule, where, and what is wrong. */
async function audit(name: string): Promise<string[]> {
  const disabled = colourOf('--color-text-disabled')
  // With the pointer out of the page: white on `inverse-secondary` over the band is 6:1 at rest and
  // 4.39:1 under the pointer, and a pointer the browser left on a specimen made that a failure now
  // and then — axe reads the hover state it finds.
  await commands.parkPointer()
  const { violations } = await axe.run(document.body, {
    runOnly: { type: 'tag', values: WCAG },
    resultTypes: ['violations'],
    elementRef: true,
  })
  return violations
    .flatMap((violation) =>
      violation.nodes
        // The text of a control that is switched off is outside the contrast criterion.
        .filter(
          (node) =>
            violation.id !== 'color-contrast' ||
            !node.element ||
            getComputedStyle(node.element).color !== disabled,
        )
        .map((node) => {
          const check = [...node.any, ...node.all, ...node.none][0]
          const where = [name, ...node.target.flat()].join(' >> ')
          return `${violation.id} @ ${where} :: ${check?.message ?? violation.help}`
        }),
    )
    .filter((line) => {
      const known = KNOWN[name]?.find((entry) => entry.test(line))
      if (known) seen.add(known)
      return !known
    })
}

/** A box that an absolutely positioned descendant takes as its containing block. */
function holds(style: CSSStyleDeclaration): boolean {
  return (
    style.position !== 'static' ||
    style.transform !== 'none' ||
    style.perspective !== 'none' ||
    style.filter !== 'none' ||
    /layout|paint|strict|content/.test(style.contain)
  )
}

/**
 * Every `.visually-hidden` an element draws whose containing block lies outside it, or outside a
 * box of its own that clips or scrolls: out of flow, the label escapes that clip and every
 * scroller round the element, and makes the page taller.
 */
function escapingLabels(name: string): string[] {
  const escaping: string[] = []
  for (const label of deep(document.body)) {
    const root = label.getRootNode()
    if (!label.classList.contains('visually-hidden') || !(root instanceof ShadowRoot)) continue
    if (!label.checkVisibility()) continue
    let node: Element | null = label
    let reason = 'no containing block in the element'
    while (node && node !== root.host) {
      const parent: Element | null =
        node.assignedSlot ??
        node.parentElement ??
        (node.parentNode instanceof ShadowRoot ? node.parentNode.host : null)
      if (!parent) break
      const style = getComputedStyle(parent)
      if (holds(style)) {
        reason = ''
        break
      }
      if (parent === root.host) break
      if (style.overflowX !== 'visible' || style.overflowY !== 'visible') {
        reason = `outside the clip of .${parent.classList[0] ?? parent.localName}`
        break
      }
      node = parent
    }
    if (reason) {
      const parent = label.parentElement
      const where = parent ? `.${parent.classList[0] ?? parent.localName}` : ':host'
      const text = label.textContent?.trim().slice(0, 24)
      escaping.push(`${name} >> ${root.host.localName} ${where} "${text}" :: ${reason}`)
    }
  }
  return [...new Set(escaping)]
}

/** Draws part `part` (1 … `PARTS`) of the style guide; the first also reads every label. */
export function styleguide(part: number): void {
  // A table has many more specimens than a button. Place the largest sets first.
  const parts = Array.from({ length: PARTS }, () => ({ items: [] as GuideElement[], count: 0 }))
  for (const item of [...ELEMENTS].sort((a, b) => b.specimens.length - a.specimens.length)) {
    const smallest = parts.reduce((a, b) => (a.count <= b.count ? a : b))
    smallest.items.push(item)
    smallest.count += item.specimens.length
  }
  const own = parts[part - 1].items

  beforeAll(() => {
    document.documentElement.lang = 'nl'
    Object.assign(document.body.style, {
      margin: '0',
      background: 'var(--color-bg-page)',
      color: 'var(--color-text-primary)',
      font: 'var(--text-ui)',
      fontFamily: 'var(--font-ui)',
    })
    // As the style guide's page does: the stage hosts slotted markup, so its links take its colour.
    const style = document.createElement('style')
    style.textContent = '.guide__stage a { color: var(--color-link); }'
    document.head.append(style)
  })

  afterEach(() => {
    document.body.replaceChildren()
    requested.clear()
    vi.restoreAllMocks()
  })

  describe.each(STYLES)('the style guide in the %s house style', (style) => {
    describe.each(MODES)('in %s', (mode) => {
      describe.each(VIEWPORTS)('at $name', ({ width, height }) => {
        beforeAll(async () => {
          document.documentElement.dataset.mode = mode
          document.documentElement.dataset.styleVersion = style
          document.documentElement.dataset.theme = 'rijksoverheid'
          await page.viewport(width, height)
        })

        it.each(own.map((item) => [nameOf(item), item] as const))('%s', async (name, item) => {
          const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
          draw(item)
          await settle()
          drawn++

          // Only the host's data crosses the public contract. Children inside a shadow root
          // can have internal shapes of their own.
          const rows: Rows = []
          for (const node of document.querySelectorAll<HTMLElement & { data?: unknown }>(
            '.guide__stage *',
          )) {
            if (node.localName.startsWith('lintje-') && node.data != null)
              rows.push([node.localName, node.data])
          }
          const events = takeEvents()
          if (rows.length || events.length) {
            const issues = await commands.inspectContracts(rows, events)
            expect.soft(issues, issues.join('\n')).toEqual([])
          }

          const undefinedTags = deep(document.body)
            .filter(
              (element) => element.localName.startsWith('lintje-') && !element.matches(':defined'),
            )
            .map((element) => element.localName)
          expect.soft(undefinedTags, `tags without a definition: ${undefinedTags}`).toHaveLength(0)
          const missing = [...requested].filter(
            (icon) => icon !== NO_FILE_ON_PURPOSE && iconIsMissing(icon),
          )
          expect.soft(missing, `icons without a file: ${missing}`).toHaveLength(0)
          const escaping = escapingLabels(name)
          expect
            .soft(escaping, `hidden labels out of the element:\n${escaping.join('\n')}`)
            .toHaveLength(0)
          let found = await audit(name)
          // Halfway a transition is no state of the element: look again once it has landed.
          if (found.length) {
            await settle()
            found = await audit(name)
          }
          const logged = errors.mock.calls.map((call) => call.map(String).join(' '))
          expect.soft(logged, `console.error: ${logged.join(' | ')}`).toHaveLength(0)
          expect.soft(found, `axe:\n${found.join('\n')}`).toHaveLength(0)
        })
      })
    })
  })

  describe('the known findings', () => {
    it('are all still found', ({ skip }) => {
      // A run of part of the style guide cannot say what is fixed.
      if (drawn < own.length * STYLES.length * MODES.length * VIEWPORTS.length) skip()
      const fixed = own
        .flatMap((item) => KNOWN[nameOf(item)] ?? [])
        .filter((entry) => !seen.has(entry))
        .map(String)
      expect(fixed, `fixed, so take out of KNOWN:\n${fixed.join('\n')}`).toHaveLength(0)
    })
  })
}
