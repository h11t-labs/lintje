/**
 * `<lintje-icon-button>` — a square button with one icon, or its Dutch label as text when the
 * icon has no file. With `href` it is a link with the same look, for a control that goes to a
 * page: a reader hears a link, and it opens in a new tab like any other.
 *
 * `disabled` keeps it focusable but swallows the press: no listener on the host sees it.
 */
import { LitElement, html, nothing, type TemplateResult } from 'lit'
import { classMap } from 'lit/directives/class-map.js'
import { LintjeElement, define } from '../../../core/element'
import { shadowCss } from '../../../core/styles'
import { iconStyles, renderIcon } from '../../../icons/render'
import iconButtonCss from './icon-button.css?inline'
import screenOnlyCss from '../../shared/screen-only.css?inline'
import { nameTip } from '../../shared/name-tip'

export type IconButtonVariant = 'flat' | 'outlined' | 'tile'

const REASON_ID = 'lintje-icon-button-reason'
const DESCRIPTION_ID = 'lintje-icon-button-description'

export class LintjeIconButton extends LintjeElement {
  static override styles = [iconStyles, shadowCss(iconButtonCss), shadowCss(screenOnlyCss)]
  static override shadowRootOptions: ShadowRootInit = {
    ...LitElement.shadowRootOptions,
    delegatesFocus: true,
  }

  static override properties = {
    icon: { type: String },
    label: { type: String },
    variant: { type: String, reflect: true },
    active: { type: Boolean, reflect: true },
    disabled: { type: Boolean, reflect: true },
    pressed: { type: Boolean },
    expanded: { type: Boolean },
    description: { type: String },
    reason: { type: String },
    live: { type: Boolean, reflect: true },
    href: { type: String },
    target: { type: String },
    rel: { type: String },
  }

  /** Icon file name. If the file is missing, the button shows its Dutch label. */
  declare icon?: string
  /**
   * The accessible name, shown in Lintje's tooltip on hover and keyboard focus (not inside a
   * `lintje-tooltip`, which shows its own). Required: the button has no text.
   */
  label: string = ''
  /** Visual weight of the button; defaults to `outlined`. */
  variant: IconButtonVariant = 'outlined'
  /** Applies the active styling independently of the announced toggle state. */
  active: boolean = false
  /** Prevents activation and keeps the button in the tab order. */
  disabled: boolean = false
  /** Toggle state announced as `aria-pressed`; unset omits it. */
  declare pressed?: boolean
  /** Disclosure state announced as `aria-expanded`; unset omits it. */
  declare expanded?: boolean
  /** Extra description read after the name; a wrapping `lintje-tooltip` sets its text here. */
  declare description?: string
  /** Why it is disabled, read with the button. Say it on the page as well: a mouse does not hear it. */
  declare reason?: string
  /**
   * It listens or speaks now (dictating, reading aloud): the primary fill, with moving bars beside
   * the icon. The host still sets `pressed` and the label that stops it.
   */
  live: boolean = false
  /**
   * Makes it an `<a>` with the same look; `pressed`, `expanded` and `live` do not apply then.
   * Disabled, the link has no `href` but stays focusable, with `role="link"`.
   */
  declare href?: string
  /** The link's browsing context; `_blank` without a `rel` gets `noopener noreferrer`. */
  declare target?: string
  /** Link relationship; defaults to `noopener noreferrer` for `target="_blank"`. */
  declare rel?: string

  constructor() {
    super()
    this.addEventListener('click', this.refuseWhileDisabled, { capture: true })
  }

  private refuseWhileDisabled = (event: Event): void => {
    if (!this.disabled) return
    event.preventDefault()
    event.stopImmediatePropagation()
  }

  protected override render(): TemplateResult {
    // 16 px keeps filled house icons from reading too heavily.
    const glyph = this.icon
      ? renderIcon(this.icon, { size: 16, className: 'lintje-icon-button__glyph' })
      : nothing
    // No file with that name (yet): the label becomes the text; a button needs one of the two.
    const asText = Boolean(this.icon) && glyph === nothing
    const isLink = this.href !== undefined
    // A link has no bars: live on it would be the fill alone, colour as the only sign.
    const live = this.live && !asText && !isLink
    const classes = classMap({
      'lintje-icon-button': true,
      [`lintje-icon-button--${this.variant}`]: true,
      'lintje-icon-button--text': asText,
      'is-pressed': this.active,
      'is-live': live,
      'is-disabled': this.disabled,
    })
    const content = html`${asText ? html`<span class="lintje-icon-button__label">${this.label}</span>` : glyph}`
    // A Lintje tooltip around the button already shows the label; as text the label is visible.
    const wrapped = this.parentElement?.localName === 'lintje-tooltip'
    const tip = (control: TemplateResult): TemplateResult =>
      wrapped ? control : nameTip(asText ? '' : this.label, control)
    // A browser reads one description: `aria-describedby` beats `aria-description`, so with a
    // reason the description comes through `aria-describedby` too, before it.
    const reasoned = this.disabled && !!this.reason
    const why = reasoned
      ? [this.description ? DESCRIPTION_ID : '', REASON_ID].filter(Boolean).join(' ')
      : nothing
    const description = reasoned ? nothing : this.description || nothing
    if (isLink) {
      const rel = this.rel ?? (this.target === '_blank' ? 'noopener noreferrer' : undefined)
      return html`${tip(html`<a
        class=${classes}
        href=${this.disabled ? nothing : this.href}
        role=${this.disabled ? 'link' : nothing}
        tabindex=${this.disabled ? '0' : nothing}
        target=${this.target ?? nothing}
        rel=${rel ?? nothing}
        aria-label=${this.label}
        aria-describedby=${why}
        aria-description=${description}
        aria-disabled=${this.disabled ? 'true' : nothing}
        >${content}</a
      >`)}${this.renderReason(reasoned)}`
    }
    return html`${tip(html`<button
      class=${classes}
      type="button"
      aria-label=${this.label}
      aria-pressed=${this.pressed === undefined ? nothing : String(this.pressed)}
      aria-expanded=${this.expanded === undefined ? nothing : String(this.expanded)}
      aria-describedby=${why}
      aria-description=${description}
      aria-disabled=${this.disabled ? 'true' : nothing}
    >
      ${content}
      ${
        live
          ? html`<span class="lintje-icon-button__waves" aria-hidden="true"
              >${[0, 1, 2, 3].map(() => html`<span class="lintje-icon-button__wave"></span>`)}</span
            >`
          : nothing
      }
    </button>`)}${this.renderReason(reasoned)}`
  }

  private renderReason(reasoned: boolean): TemplateResult | typeof nothing {
    if (!reasoned) return nothing
    return html`${
      this.description
        ? html`<span id=${DESCRIPTION_ID} class="visually-hidden">${this.description}</span>`
        : nothing
    }<span id=${REASON_ID} class="visually-hidden">${this.reason}</span>`
  }
}

define('lintje-icon-button', LintjeIconButton)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-icon-button': LintjeIconButton
  }
}
