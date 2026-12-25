/**
 * `<lintje-link-list>` — short references with a chevron first: the ways on from a page.
 *
 * For links that need no more than their own words; a link with a text, a picture or a date is a
 * `lintje-card`, and rows with facts are a `lintje-list`. It stands loose on the page, in a
 * `lintje-hero` on a photo, or with `tone="primary"` as a band of its own, edge to edge: in
 * `lintje-shell` that goes in the `full` slot. Below 768 px the links stand under each other.
 *
 * Events: `lintje-navigate` `{ href }` (a plain click on a link that opens in the same tab).
 */
import { html, nothing, type PropertyDeclarations, type TemplateResult } from 'lit'
import { classMap } from 'lit/directives/class-map.js'
import { LintjeElement, define } from '../../../core/element'
import { isPlainClick } from '../../../core/links'
import { shadowCss } from '../../../core/styles'
import { styleProps } from '../../../core/style-props'
import { iconStyles, renderIcon } from '../../../icons/render'
import { renderHeading } from '../../shared/heading'
import linkListCss from './link-list.css?inline'
import externalMarkCss from '../../shared/external-mark.css?inline'
import { externalMark, externalTarget } from '../../shared/external-mark'

export interface LinkListItem {
  label: string
  href: string
  /** Opens in a new tab, with the external-link mark and a word for a screen reader. */
  external?: boolean
}

export class LintjeLinkList extends LintjeElement {
  static override styles = [iconStyles, shadowCss(linkListCss), shadowCss(externalMarkCss)]

  static override properties: PropertyDeclarations = {
    items: { attribute: false },
    heading: { type: String },
    level: { type: Number },
    label: { type: String },
    maxColumns: { type: Number, attribute: 'max-columns' },
    tone: { type: String, reflect: true },
  }

  /** The links, in reading order; without any, nothing is drawn. */
  items: LinkListItem[] = []
  /** The line above the links ("Direct naar"); it also names the list. */
  declare heading?: string
  /** The level of the heading, 2 to 6. */
  level: 2 | 3 | 4 | 5 | 6 = 3
  /** Names the list for a screen reader when it has no `heading`. */
  declare label?: string
  /** The most links side by side; unset, one, and three on a band, which never has more. */
  declare maxColumns?: number
  /** `primary`: a band in the primary colour, edge to edge, its links in the content column. */
  declare tone?: 'primary'

  private onLink(event: MouseEvent, item: LinkListItem): void {
    if (!item.external && isPlainClick(event)) this.followLink(item.href, event)
  }

  private renderLink(item: LinkListItem): TemplateResult {
    return html`<li class="lintje-link-list__item">
      <a
        class="lintje-link-list__link"
        href=${item.href}
        target=${externalTarget(item.external).target}
        rel=${externalTarget(item.external).rel}
        @click=${(event: MouseEvent) => this.onLink(event, item)}
        ><span class="lintje-link-list__mark">${renderIcon('functioneel-delta-rechts', { size: 16 })}</span
        ><span class="lintje-link-list__label">${item.label}${externalMark(item.external)}</span></a
      >
    </li>`
  }

  protected override render(): TemplateResult | typeof nothing {
    if (!this.items.length) return nothing
    const band = this.tone === 'primary'
    const columns = Math.max(1, this.maxColumns ?? (band ? 3 : 1))
    return html`<div class=${classMap({ 'lintje-link-list': true, 'lintje-link-list--primary': band })}>
      ${this.heading ? renderHeading(this.level, 'lintje-link-list__heading', this.heading, 'heading') : nothing}
      <ul
        class="lintje-link-list__list"
        role="list"
        aria-labelledby=${this.heading ? 'heading' : nothing}
        aria-label=${!this.heading && this.label ? this.label : nothing}
        ${styleProps({ '--link-list-columns': String(band ? Math.min(3, columns) : columns) })}
      >
        ${this.items.map((item) => this.renderLink(item))}
      </ul>
    </div>`
  }
}

define('lintje-link-list', LintjeLinkList)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-link-list': LintjeLinkList
  }
}
