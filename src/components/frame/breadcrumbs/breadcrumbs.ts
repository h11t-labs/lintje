/**
 * `<lintje-breadcrumbs>` — the breadcrumb trail above a page's title.
 *
 * The last item is the current page, never a link. In the new house style the trail shows only
 * the levels above the page, as the house style draws it: a last item without `href` is the page
 * itself and stays out, every level shown is a link. Past four levels the middle collapses into
 * a "…" menu. It never reads the URL: the host passes the levels.
 *
 * Events: `lintje-navigate` `{ href }`.
 */
import { html, nothing, type PropertyDeclarations, type TemplateResult } from 'lit'
import { LintjeElement, define } from '../../../core/element'
import { MediaController, MOBILE } from '../../../core/media'
import { shadowCss } from '../../../core/styles'
import { iconStyles, renderIcon } from '../../../icons/render'
import '../../actions/menu-button/menu-button'
import type { MenuItem } from '../../actions/menu-button/menu-button'
import breadcrumbsCss from './breadcrumbs.css?inline'
import { isPlainClick } from '../../../core/links'

/** Without `href` a level is not a link. */
export interface Crumb {
  label: string
  href?: string
}

export const MAX_LEVELS = 4

export interface Trail {
  head: Crumb[]
  folded: Crumb[]
  tail: Crumb[]
}

export function trail(items: Crumb[]): Trail {
  if (items.length <= MAX_LEVELS) return { head: items, folded: [], tail: [] }
  return { head: items.slice(0, 1), folded: items.slice(1, -2), tail: items.slice(-2) }
}

export class LintjeBreadcrumbs extends LintjeElement {
  static override styles = [iconStyles, shadowCss(breadcrumbsCss)]

  static override properties: PropertyDeclarations = {
    items: { attribute: false },
    label: { type: String },
  }

  /** Path from the first ancestor to the current page, in order. */
  items: Crumb[] = []
  /** Accessible name of the breadcrumb navigation; defaults to `Kruimelpad`. */
  label: string = 'Kruimelpad'

  #mobile = new MediaController(this, MOBILE)

  private follow(event: MouseEvent, href: string): void {
    if (isPlainClick(event)) this.followLink(href, event)
  }

  private renderCrumb(item: Crumb, current: boolean): TemplateResult {
    if (current) {
      return html`<span class="lintje-breadcrumbs__current" aria-current="page">${item.label}</span>`
    }
    if (!item.href) return html`<span class="lintje-breadcrumbs__text">${item.label}</span>`
    const href = item.href
    return html`<a
      class="lintje-breadcrumbs__link"
      href=${href}
      @click=${(event: MouseEvent) => this.follow(event, href)}
      >${item.label}</a
    >`
  }

  private renderMenu(folded: Crumb[]): TemplateResult {
    const items: MenuItem[] = folded.map((crumb, index) => ({
      value: String(index),
      label: crumb.label,
      href: crumb.href,
      disabled: !crumb.href,
    }))
    // The menu's `lintje-navigate` crosses to the host; its `lintje-action` stops here.
    return html`<lintje-menu-button
      variant="ellipsis"
      label="Tussenliggende niveaus tonen"
      .items=${items}
      @lintje-action=${(event: Event) => event.stopPropagation()}
    ></lintje-menu-button>`
  }

  /** The levels drawn: in the new house style without the page itself. */
  private get shown(): Crumb[] {
    return this.isNewStyle && !this.items.at(-1)?.href ? this.items.slice(0, -1) : this.items
  }

  // The nearest level up that is a page: a group without one ("Beheer") is skipped.
  private renderPhone(): TemplateResult | typeof nothing {
    const levels = this.isNewStyle ? this.shown : this.items.slice(0, -1)
    const back = [...levels].reverse().find((item) => item.href)
    if (!back?.href) return nothing
    const href = back.href
    return html`<nav class="lintje-breadcrumbs lintje-breadcrumbs--back" aria-label=${this.label}>
      <a
        class="lintje-breadcrumbs__back"
        href=${href}
        @click=${(event: MouseEvent) => this.follow(event, href)}
      >
        ${renderIcon('functioneel-delta-rechts', { size: 16, flip: 'horizontal' })}${back.label}
      </a>
    </nav>`
  }

  protected override render(): TemplateResult | typeof nothing {
    const shown = this.shown
    if (!shown.length) return nothing
    if (this.#mobile.matches) return this.renderPhone()
    const { head, folded, tail } = trail(shown)
    // The new style draws no current page: what is left of the trail is the levels above it.
    const last = this.isNewStyle ? -1 : shown.length - 1
    const entries: TemplateResult[] = head.map((item, index) =>
      this.renderCrumb(item, index === last),
    )
    if (folded.length) {
      entries.push(this.renderMenu(folded))
      tail.forEach((item, index) =>
        entries.push(this.renderCrumb(item, !this.isNewStyle && index === tail.length - 1)),
      )
    }
    return html`<nav class="lintje-breadcrumbs" aria-label=${this.label}>
      <ol class="lintje-breadcrumbs__list">
        ${entries.map(
          (entry, index) =>
            html`<li class="lintje-breadcrumbs__item">
              ${
                index
                  ? html`<span class="lintje-breadcrumbs__separator" aria-hidden="true">›</span>`
                  : nothing
              }${entry}
            </li>`,
        )}
      </ol>
    </nav>`
  }
}

define('lintje-breadcrumbs', LintjeBreadcrumbs)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-breadcrumbs': LintjeBreadcrumbs
  }
}
