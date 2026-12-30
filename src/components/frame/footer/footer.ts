/**
 * `<lintje-footer>` — the foot of a site or an application: a line that says what it is, columns
 * of links under a heading, and a row of the links every page carries (privacy, accessibility).
 *
 * It stands on the menu's own fill and runs edge to edge; in `lintje-shell` it goes in the
 * `footer` slot. Below 768 px the columns stand under each other. With `compact` it is the foot
 * of a form or a task page: the tagline and the fixed links on one row on the subtle surface,
 * without columns. `variant="compact"` is the old form of `compact` and works until 1.0.0.
 * With `back-to-top` the bottom row ends in "Naar boven", for a long page to read: it goes to the
 * top of the page and starts the Tab order there again.
 *
 * Events: `lintje-navigate` `{ href }` (a plain click on a link).
 */
import {
  html,
  nothing,
  type PropertyDeclarations,
  type PropertyValues,
  type TemplateResult,
} from 'lit'
import { classMap } from 'lit/directives/class-map.js'
import { LintjeElement, define } from '../../../core/element'
import { isPlainClick } from '../../../core/links'
import { shadowCss } from '../../../core/styles'
import { iconStyles, renderIcon } from '../../../icons/render'
import footerCss from './footer.css?inline'
import screenOnlyCss from '../../shared/screen-only.css?inline'
import externalMarkCss from '../../shared/external-mark.css?inline'
import { externalMark, externalTarget } from '../../shared/external-mark'

export interface FooterLink {
  label: string
  href: string
  /** A page on another site: it opens in a new tab, with the external-link mark. */
  external?: boolean
}

export interface FooterColumn {
  heading: string
  links: FooterLink[]
}

export interface FooterData {
  /** One line that says what the site is: "Datacatalogus — alle producten van het dataplatform". */
  tagline?: string
  columns?: FooterColumn[]
  /** The links every page carries, in the bottom row. */
  links?: FooterLink[]
  /** A short line beside them: the version, the last change. */
  note?: string
}

export class LintjeFooter extends LintjeElement {
  static override styles = [
    iconStyles,
    shadowCss(footerCss),
    shadowCss(screenOnlyCss),
    shadowCss(externalMarkCss),
  ]

  static override properties: PropertyDeclarations = {
    data: { attribute: false },
    compact: { type: Boolean, reflect: true },
    variant: { type: String },
    backToTop: { type: Boolean, attribute: 'back-to-top' },
  }

  /** The footer's tagline, link columns, bottom links and note (`FooterData`). */
  declare data?: FooterData
  /** The tagline and the fixed links on one row on the subtle surface, for a form or a task page; `columns` are left out. */
  compact: boolean = false
  /** Ends the bottom row in "Naar boven", for a site whose pages are long to read. */
  backToTop: boolean = false
  /** @deprecated `variant="compact"` is the old form of `compact`; it sets that until 1.0.0. */
  declare variant?: 'default' | 'compact'

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed)
    if (changed.has('variant') && this.variant != null) this.compact = this.variant === 'compact'
  }

  private onLink(event: MouseEvent, item: FooterLink): void {
    if (!item.external && isPlainClick(event)) this.followLink(item.href, event)
  }

  private link(item: FooterLink, className: string, chevron = false): TemplateResult {
    const { target, rel } = externalTarget(item.external)
    return html`<a
      class=${className}
      href=${item.href}
      target=${target}
      rel=${rel}
      @click=${(event: MouseEvent) => this.onLink(event, item)}
      >${chevron ? html`<span class="lintje-footer__chevron">${renderIcon('functioneel-delta-rechts', { size: 16 })}</span>` : nothing}${item.label}${externalMark(item.external)}</a
    >`
  }

  private toTop(): void {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    // The body takes the focus for a moment, so the next Tab starts at the top: the skip link.
    const body = document.body
    const had = body.hasAttribute('tabindex')
    if (!had) body.tabIndex = -1
    body.focus({ preventScroll: true })
    if (!had) body.addEventListener('blur', () => body.removeAttribute('tabindex'), { once: true })
  }

  protected override render(): TemplateResult {
    const data = this.data ?? {}
    const compact = this.compact
    const columns = compact ? [] : (data.columns ?? [])
    const links = data.links ?? []
    return html`<footer class=${classMap({ 'lintje-footer': true, 'lintje-footer--compact': compact })}>
      <div class="lintje-footer__inner">
        ${data.tagline ? html`<p class="lintje-footer__tagline">${data.tagline}</p>` : nothing}
        ${
          columns.length
            ? html`<div class="lintje-footer__columns">
                ${columns.map(
                  (column) => html`<section class="lintje-footer__column">
                    <h2 class="lintje-footer__heading">${column.heading}</h2>
                    <ul class="lintje-footer__list" role="list">
                      ${column.links.map((item) => html`<li>${this.link(item, 'lintje-footer__link', this.isNewStyle)}</li>`)}
                    </ul>
                  </section>`,
                )}
              </div>`
            : nothing
        }
        ${
          links.length || data.note || this.backToTop
            ? html`<div class="lintje-footer__bottom">
                ${
                  links.length
                    ? html`<ul class="lintje-footer__meta" role="list">
                        ${links.map((item) => html`<li>${this.link(item, 'lintje-footer__meta-link')}</li>`)}
                      </ul>`
                    : nothing
                }
                ${data.note ? html`<p class="lintje-footer__note">${data.note}</p>` : nothing}
                ${
                  this.backToTop
                    ? html`<button class="lintje-footer__top" type="button" @click=${() => this.toTop()}>
                        ${renderIcon('functioneel-pijl-omhoog', { size: 16 })}Naar boven
                      </button>`
                    : nothing
                }
              </div>`
            : nothing
        }
      </div>
    </footer>`
  }
}

define('lintje-footer', LintjeFooter)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-footer': LintjeFooter
  }
}
