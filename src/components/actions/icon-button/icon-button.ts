/**
 * `<lintje-icon-button>` — a square button with one icon, or its Dutch label as text when the
 * icon has no file. With `href` it is a link with the same look, for a control that goes to a
 * page: a reader hears a link, and it opens in a new tab like any other.
 *
 * `disabled` keeps it focusable but swallows the press: no listener on the host sees it.
 */
import { html, nothing, type TemplateResult } from 'lit'
import { classMap } from 'lit/directives/class-map.js'
import { LintjeElement, define } from '../../../core/element'
import { shadowCss } from '../../../core/styles'
import { iconStyles, renderIcon } from '../../../icons/render'
import iconButtonCss from './icon-button.css?inline'
import screenOnlyCss from '../../shared/screen-only.css?inline'

export type IconButtonVariant = 'flat' | 'outlined' | 'tile'

export class LintjeIconButton extends LintjeElement {
  static override styles = [iconStyles, shadowCss(iconButtonCss), shadowCss(screenOnlyCss)]

  static override properties = {
    icon: { type: String },
    label: { type: String },
    variant: { type: String, reflect: true },
    active: { type: Boolean, reflect: true },
    disabled: { type: Boolean, reflect: true },
    pressed: { type: Boolean },
    expanded: { type: Boolean },
    description: { type: String },
    live: { type: Boolean, reflect: true },
    href: { type: String },
    target: { type: String },
    rel: { type: String },
  }

  /** Icon file name. If the file is missing, the button shows its Dutch label. */
  declare icon?: string
  /** The accessible name and the tooltip. Required: the button has no text. */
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
      'is-active': this.active,
      'is-live': live,
      'is-disabled': this.disabled,
    })
    const content = html`${asText ? html`<span class="lintje-icon-button__label">${this.label}</span>` : glyph}`
    if (isLink) {
      const rel = this.rel ?? (this.target === '_blank' ? 'noopener noreferrer' : undefined)
      return html`<a
        class=${classes}
        href=${this.disabled ? nothing : this.href}
        role=${this.disabled ? 'link' : nothing}
        tabindex=${this.disabled ? '0' : nothing}
        target=${this.target ?? nothing}
        rel=${rel ?? nothing}
        title=${this.label}
        aria-label=${this.label}
        aria-description=${this.description || nothing}
        aria-disabled=${this.disabled ? 'true' : nothing}
        >${content}</a
      >`
    }
    return html`<button
      class=${classes}
      type="button"
      title=${this.label}
      aria-label=${this.label}
      aria-pressed=${this.pressed === undefined ? nothing : String(this.pressed)}
      aria-expanded=${this.expanded === undefined ? nothing : String(this.expanded)}
      aria-description=${this.description || nothing}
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
    </button>`
  }
}

define('lintje-icon-button', LintjeIconButton)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-icon-button': LintjeIconButton
  }
}
