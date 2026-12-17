/**
 * `<lintje-expander>` — a title you press; what is slotted under it shows or hides.
 *
 * An outlined card, or in the new house style its accordion row: a line above and under it, the
 * chevron before the title in the primary colour, the content in line with the title. Closed,
 * the content stays in the DOM, out of the tab order and the accessibility tree. What is slotted in `actions` stands
 * beside the title, outside its button: a few icon buttons about the content.
 *
 * Events: `lintje-toggle` `{ open }` (open, after the reader pressed the title, or after the
 * `lintje-accordion` it stands in opened or closed it for the reader).
 */
import { html, type PropertyDeclarations, type PropertyValues, type TemplateResult } from 'lit'
import { classMap } from 'lit/directives/class-map.js'
import { define } from '../../../core/element'
import { LintjeGridItemElement } from '../../shared/grid-item-element'
import { shadowCss } from '../../../core/styles'
import { iconStyles } from '../../../icons/render'
import { DisclosureSettle, disclosureBody, disclosureHeader } from '../../shared/disclosure'
import { uniqueId } from '../../../core/id'
import type { HeadingLevel } from '../../shared/heading'
import disclosureCss from '../../shared/disclosure.css?inline'

export class LintjeExpander extends LintjeGridItemElement {
  static override styles = [iconStyles, shadowCss(disclosureCss)]

  static override properties: PropertyDeclarations = {
    heading: { type: String },
    subtitle: { type: String },
    icon: { type: String },
    open: { type: Boolean, reflect: true },
    plain: { type: Boolean, reflect: true },
    flat: { type: Boolean },
    card: { type: Boolean, reflect: true },
    leading: { type: Boolean, reflect: true },
    columns: { type: Boolean, reflect: true },
    level: { type: Number },
  }

  /** Heading on the disclosure trigger. */
  heading: string = ''
  /** Optional secondary text on the disclosure trigger. */
  declare subtitle?: string
  /** An icon file name. Decorative. */
  declare icon?: string
  /** Whether the content is expanded; the element toggles it and sends `lintje-toggle`. */
  open: boolean = false
  /** No lines and no surface of its own: an expander inside a tile is not a second card. */
  plain: boolean = false
  /** @deprecated The old name of `plain`; it does the same until 1.0.0. */
  flat: boolean = false
  /** In the new style: an outlined card on the surface instead of the two lines, for one expander on its own. */
  card: boolean = false
  /** The chevron before the title, the content under the title's text: expanders read as rows. The new style's row always. */
  leading: boolean = false
  /**
   * The title in a column of its own (`--lintje-expander-label`), the content beside it, as rows
   * of text beside their speaker; a narrow expander stacks them again.
   */
  columns: boolean = false
  /** The title's heading level, 2 to 6; `h3` when unset. */
  declare level?: HeadingLevel

  readonly #bodyId = uniqueId('lintje-disclosure')
  readonly #settle = new DisclosureSettle(this)

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed)
    this.#settle.observe(
      this.open,
      this.renderRoot.querySelector<HTMLElement>('.lintje-disclosure__body'),
    )
  }

  /** The new style's row leads with the chevron; the earlier one on request or in columns. */
  private get leadingNow(): boolean {
    return this.leading || this.columns || this.isNewStyle
  }

  protected override render(): TemplateResult {
    const plain = this.plain || this.flat
    return html`<section
      class=${classMap({
        'lintje-disclosure': true,
        'lintje-expander': true,
        'lintje-expander--plain': plain,
        'lintje-expander--card': this.card && !plain,
        'lintje-disclosure--leading': this.leadingNow,
        'lintje-expander--columns': this.columns,
        'is-open': this.open,
        'is-settled': this.#settle.settled,
      })}
    >
      <div class="lintje-expander__top">
        ${disclosureHeader({
          bodyId: this.#bodyId,
          open: this.open,
          title: this.heading,
          subtitle: this.subtitle,
          icon: this.icon,
          leading: this.leadingNow,
          level: this.level,
          toggle: () => {
            this.open = !this.open
            this.emit('lintje-toggle', { open: this.open })
          },
        })}<slot name="actions" class="lintje-expander__actions"></slot>
      </div>
      ${disclosureBody(this.#bodyId, html`<slot></slot>`, 'lintje-expander__content')}
    </section>`
  }
}

define('lintje-expander', LintjeExpander)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-expander': LintjeExpander
  }
}
