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
  }

  declare icon?: string
  /** The accessible name and the tooltip. Required: the button has no text. */
  label: string = ''
  variant: IconButtonVariant = 'outlined'
  active: boolean = false
  disabled: boolean = false
  declare pressed?: boolean
  declare expanded?: boolean
  /** Extra description read after the name; a wrapping `lintje-tooltip` sets its text here. */
  declare description?: string
  /**
   * It listens or speaks now (dictating, reading aloud): the primary fill, with moving bars beside
   * the icon. The host still sets `pressed` and the label that stops it.
   */
  live: boolean = false
  /** Where it leads: a link instead of a button. `pressed` and `expanded` do not apply then. */
  declare href?: string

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
    const classes = classMap({
      'lintje-icon-button': true,
      [`lintje-icon-button--${this.variant}`]: true,
      'lintje-icon-button--text': asText,
      'is-active': this.active,
      'is-live': this.live && !asText,
      'is-disabled': this.disabled,
    })
    const content = html`${asText ? html`<span class="lintje-icon-button__label">${this.label}</span>` : glyph}`
    // A disabled link has nowhere to go: it stays the disabled button.
    if (this.href && !this.disabled) {
      return html`<a
        class=${classes}
        href=${this.href}
        title=${this.label}
        aria-label=${this.label}
        aria-description=${this.description || nothing}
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
        this.live && !asText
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
