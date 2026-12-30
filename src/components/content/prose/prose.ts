/**
 * `<lintje-prose>` — a block of text on the type scale: `html`, else `text`, else the slot.
 *
 * `html` is for formatted content: the host renders the markdown and sanitises it, and it is
 * written into the shadow root as it stands. `text` is one paragraph. HTML in the slot stays in
 * the page, for anchors, search and a page without script, and takes the same look from the
 * page's `prose.css`; without that sheet it has the block's font and colour only. The same sheet
 * styles a block with `class="lintje-prose"`. A table in `html` or in the slot gets a wrapper,
 * `lintje-prose__table`, that scrolls it sideways; in a block with the class the host writes it.
 * An article's opening paragraph takes `class="lintje-prose__lead"`, and a text frame is a `div`
 * with `class="lintje-prose__frame"`.
 */
import { html, type PropertyDeclarations, type PropertyValues, type TemplateResult } from 'lit'
import { unsafeHTML } from 'lit/directives/unsafe-html.js'
import { classMap } from 'lit/directives/class-map.js'
import { define } from '../../../core/element'
import { LintjeGridItemElement } from '../../shared/grid-item-element'
import { shadowCss } from '../../../core/styles'
import proseCss from './prose.css?inline'

export type ProseTone = 'default' | 'muted'

export class LintjeProse extends LintjeGridItemElement {
  static override styles = shadowCss(proseCss)

  static override properties: PropertyDeclarations = {
    html: { attribute: false },
    text: { type: String },
    tone: { type: String, reflect: true },
  }

  /** Formatted content: server-rendered, server-sanitised HTML. A property only. */
  declare html?: string
  /** One paragraph. Ignored when `html` is set. */
  declare text?: string
  /** `muted` suits a caption or a source line. */
  tone: ProseTone = 'default'

  // A code block and a table scroll sideways, and Safari gives a scroller no Tab stop of its own
  // (WCAG 2.1.1). Only one that scrolls takes one: a block that fits would be a stop with nothing
  // to do, and ten of them ten regions of the same name.
  #blocks: HTMLElement[] = []
  #resize = new ResizeObserver(() => this.#mark())

  override connectedCallback(): void {
    super.connectedCallback()
    this.#observe()
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback()
    this.#resize.disconnect()
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed)
    this.#collect()
  }

  #collect(): void {
    const slot = this.renderRoot.querySelector('slot')
    const roots: ParentNode[] = slot ? slot.assignedElements() : [this.renderRoot]
    this.#resize.disconnect()
    this.#blocks = roots.flatMap(scrollers)
    this.#observe()
    this.#mark()
  }

  // A table can grow in a wrapper that keeps its size, so the table is watched too.
  #observe(): void {
    for (const block of this.#blocks) {
      this.#resize.observe(block)
      const table = block.firstElementChild
      if (table instanceof HTMLTableElement) this.#resize.observe(table)
    }
  }

  /** Numbers the names of the blocks that scroll, per kind. */
  #mark(): void {
    const count = new Map<string, number>()
    for (const block of this.#blocks) {
      const kind = block.localName === 'pre' ? 'Codeblok' : 'Tabel'
      // WebKit can measure a block that fits 1 px wider than its box.
      if (block.scrollWidth - block.clientWidth <= 1) {
        block.removeAttribute('tabindex')
        block.removeAttribute('role')
        block.removeAttribute('aria-label')
        continue
      }
      const n = (count.get(kind) ?? 0) + 1
      count.set(kind, n)
      block.tabIndex = 0
      block.setAttribute('role', 'region')
      block.setAttribute('aria-label', n === 1 ? kind : `${kind} ${n}`)
    }
  }

  protected override render(): TemplateResult {
    const classes = classMap({
      'lintje-prose': true,
      [`lintje-prose--${this.tone}`]: this.tone !== 'default',
    })
    if (this.html) return html`<div class=${classes}>${unsafeHTML(this.html)}</div>`
    if (this.text) return html`<div class=${classes}><p>${this.text}</p></div>`
    return html`<div class=${classes}><slot @slotchange=${this.#collect}></slot></div>`
  }
}

/** Every code block and table in a root or under an element, the element itself included. */
function scrollers(root: ParentNode): HTMLElement[] {
  const all = <T extends Element>(selector: string): T[] => [
    ...(root instanceof Element && root.matches(selector) ? [root as T] : []),
    ...root.querySelectorAll<T>(selector),
  ]
  const tables = all<HTMLTableElement>('table').map((table) => {
    const parent = table.parentElement
    if (parent?.classList.contains('lintje-prose__table')) return parent
    const wrapper = document.createElement('div')
    wrapper.className = 'lintje-prose__table'
    table.replaceWith(wrapper)
    wrapper.append(table)
    return wrapper
  })
  return [...all<HTMLElement>('pre'), ...tables]
}

define('lintje-prose', LintjeProse)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-prose': LintjeProse
  }
}
