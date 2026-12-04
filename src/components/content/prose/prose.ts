/**
 * `<lintje-prose>` — a block of text on the type scale: `html`, else `text`, else the slot.
 *
 * `html` is for formatted content: the host renders the markdown and sanitises it, and it is
 * written into the shadow root as it stands. `text` is one paragraph. HTML in the slot stays in
 * the page, for anchors, search and a page without script, and takes the same look from the
 * page's `prose.css`; without that sheet it has the block's font and colour only. The same sheet
 * styles a block with `class="lintje-prose"`. A table in `html` or in the slot gets a wrapper,
 * `lintje-prose__table`, that scrolls it sideways; in a block with the class the host writes it.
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

  // A block of the host's code and a table scroll sideways, and Safari gives a scroller no Tab
  // stop of its own: each takes one, a code block named as lintje-code names it (WCAG 2.1.1).
  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed)
    scrollers(this.renderRoot)
  }

  #slotted(event: Event): void {
    for (const child of (event.target as HTMLSlotElement).assignedElements()) scrollers(child)
  }

  protected override render(): TemplateResult {
    const classes = classMap({
      'lintje-prose': true,
      [`lintje-prose--${this.tone}`]: this.tone !== 'default',
    })
    if (this.html) return html`<div class=${classes}>${unsafeHTML(this.html)}</div>`
    if (this.text) return html`<div class=${classes}><p>${this.text}</p></div>`
    return html`<div class=${classes}><slot @slotchange=${this.#slotted}></slot></div>`
  }
}

/** Every code block and table in a root or under an element, the element itself included. */
function scrollers(root: ParentNode): void {
  const all = <T extends Element>(selector: string): T[] => [
    ...(root instanceof Element && root.matches(selector) ? [root as T] : []),
    ...root.querySelectorAll<T>(selector),
  ]
  for (const block of all<HTMLElement>('pre')) scroller(block, 'Codeblok')
  for (const table of all<HTMLTableElement>('table')) {
    if (table.parentElement?.classList.contains('lintje-prose__table')) continue
    const wrapper = document.createElement('div')
    wrapper.className = 'lintje-prose__table'
    table.replaceWith(wrapper)
    wrapper.append(table)
    scroller(wrapper, 'Tabel')
  }
}

function scroller(element: HTMLElement, label: string): void {
  element.tabIndex = 0
  element.setAttribute('role', 'region')
  element.setAttribute('aria-label', label)
}

define('lintje-prose', LintjeProse)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-prose': LintjeProse
  }
}
