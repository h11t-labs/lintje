/**
 * `<lintje-button>` — a button or, with `href`, a link with the same look.
 *
 * `disabled` and `busy` keep it in the tab order but swallow the press: no listener on the host
 * and no form sees it. ARIA on the host never reaches the inner control, so what a host needs
 * there is a property; focusing the host focuses the inner control.
 */
import { LitElement, html, nothing, type PropertyDeclarations, type TemplateResult } from 'lit'
import { classMap } from 'lit/directives/class-map.js'
import { LintjeElement, define } from '../../../core/element'
import { shadowCss } from '../../../core/styles'
import { iconStyles, renderIcon } from '../../../icons/render'
import buttonCss from './button.css?inline'
import screenOnlyCss from '../../shared/screen-only.css?inline'
import { titleWhenCut } from '../../shared/cut-text'
import { BUTTON_ICON_SIZE } from '../shared/button-icon'

/**
 * `tertiary` is a word in the primary without a box, the house style's third weight; `inverse`
 * and `inverse-secondary` stand on a theme fill, such as the primary band of a hero.
 */
export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'tertiary'
  | 'inverse'
  | 'inverse-secondary'
  | 'link'
  | 'danger'
  | 'danger-secondary'
export type ButtonSize = 'regular' | 'compact' | 'chrome'

const REASON_ID = 'lintje-button-reason'
const DESCRIPTION_ID = 'lintje-button-description'

export class LintjeButton extends LintjeElement {
  static override styles = [iconStyles, shadowCss(buttonCss), shadowCss(screenOnlyCss)]
  static override shadowRootOptions: ShadowRootInit = {
    ...LitElement.shadowRootOptions,
    delegatesFocus: true,
  }

  static override properties: PropertyDeclarations = {
    variant: { type: String, reflect: true },
    size: { type: String, reflect: true },
    icon: { type: String },
    iconRight: { type: String, attribute: 'icon-right' },
    disabled: { type: Boolean, reflect: true },
    busy: { type: Boolean, reflect: true },
    type: { type: String },
    href: { type: String },
    target: { type: String },
    rel: { type: String },
    download: { type: String },
    label: { type: String },
    expanded: { type: Boolean },
    reason: { type: String },
    pressed: { type: Boolean },
    haspopup: { type: String },
    keyshortcuts: { type: String },
    accessibleName: { type: String, attribute: 'accessible-name' },
    description: { type: String },
    invalid: { type: Boolean },
    block: { type: Boolean, reflect: true },
    attached: { type: String },
    slotted: { state: true },
  }

  /** Visual weight of the button; defaults to `secondary`. */
  variant: ButtonVariant = 'secondary'
  /** Height of the button; defaults to `regular`. */
  size: ButtonSize = 'regular'
  /** Icon file name before the label. */
  declare icon?: string
  /** Icon file name after the label (`icon-right`). */
  declare iconRight?: string
  /** Unavailable: disabled gray and `aria-disabled`, still focusable. */
  disabled: boolean = false
  /** Why it is disabled, read with the button. Say it on the page as well: a mouse does not hear it. */
  declare reason?: string
  /** At work: `aria-disabled`, with the variant's colours and the exact width kept. */
  busy: boolean = false
  /**
   * `submit` and `reset` act on the nearest `<form>` themselves: the inner `<button>` has no form
   * owner in a shadow root.
   */
  type: 'button' | 'submit' | 'reset' = 'button'
  /**
   * Makes the button an `<a>` with the same look; `type` is then ignored. Disabled or busy, the
   * link has no `href` but stays focusable, with `role="link"`.
   */
  declare href?: string
  /** The link's browsing context; `_blank` without a `rel` gets `noopener noreferrer`. */
  declare target?: string
  /** Link relationship; defaults to `noopener noreferrer` for `target="_blank"`. */
  declare rel?: string
  /** The link downloads its target; the value is the suggested file name. */
  declare download?: string
  /** The label for a host that passes a property; slotted children win. */
  declare label?: string
  /** `aria-expanded` on the inner control, for a button that opens something; unset: none. */
  declare expanded?: boolean
  /** `aria-pressed` on the inner button, for a toggle; unset: none. */
  declare pressed?: boolean
  /** `aria-haspopup` on the inner control: `menu`, `dialog`, `listbox`… */
  declare haspopup?: string
  /** `aria-keyshortcuts` on the inner control, e.g. `/`. */
  declare keyshortcuts?: string
  /** The name when the visible label alone does not say enough; it starts with that label. */
  declare accessibleName?: string
  /** Extra description read after the name, e.g. a field's hint or error. */
  declare description?: string
  /** `aria-invalid` on the inner control, for a button that stands for a field. */
  invalid: boolean = false
  /** Fills the width of the line it stands on, as one action under a message or in a narrow column. */
  block: boolean = false
  /**
   * The side that stands against the field the button belongs to, drawn square so field and
   * button read as one frame: `start` for the button at the end of a field. For a field's own
   * button; a free-standing button leaves it unset.
   */
  declare attached?: 'start'

  /** Whether the slot holds anything. The empty label span is hidden, not removed: removing the
   * `<slot>` could make `slotchange` fire again. */
  slotted: boolean = false

  constructor() {
    super()
    // Capture on the host runs before every listener a host adds.
    this.addEventListener('click', this.refuseWhileUnavailable, { capture: true })
    this.addEventListener('click', this.actOnForm)
  }

  /**
   * A submit or reset button acts on the host's form. A task later, so every listener has seen
   * the click and may have prevented it.
   */
  private actOnForm = (event: Event): void => {
    if (this.disabled || this.busy || this.href !== undefined) return
    const type = this.type
    if (type !== 'submit' && type !== 'reset') return
    setTimeout(() => {
      if (event.defaultPrevented) return
      const form = this.closest('form')
      if (!form) return
      if (type === 'reset') form.reset()
      else if (typeof form.requestSubmit === 'function') form.requestSubmit()
    })
  }

  private refuseWhileUnavailable = (event: Event): void => {
    if (!this.disabled && !this.busy) return
    event.preventDefault()
    event.stopImmediatePropagation()
  }

  private onSlotChange(event: Event): void {
    const nodes = (event.target as HTMLSlotElement).assignedNodes({ flatten: true })
    this.slotted = nodes.some(
      (node) => node.nodeType !== Node.TEXT_NODE || (node.textContent ?? '').trim() !== '',
    )
  }

  protected override render(): TemplateResult {
    const unavailable = this.disabled || this.busy
    const classes = classMap({
      'lintje-button': true,
      [`lintje-button--${this.variant}`]: true,
      [`lintje-button--${this.size}`]: true,
      'is-disabled': this.disabled && !this.busy,
      'is-busy': this.busy,
      'lintje-button--attached-start': this.attached === 'start',
    })
    const busy = this.busy ? 'true' : nothing
    const disabled = unavailable ? 'true' : nothing
    // A browser reads one description: `aria-describedby` beats `aria-description`, so with a
    // reason the description comes through `aria-describedby` too, before it.
    const reasoned = this.hasReason()
    const why = reasoned
      ? [this.description ? DESCRIPTION_ID : '', REASON_ID].filter(Boolean).join(' ')
      : nothing
    const description = reasoned ? nothing : this.description || nothing
    if (this.href !== undefined) {
      const rel = this.rel ?? (this.target === '_blank' ? 'noopener noreferrer' : undefined)
      return html`<a
        class=${classes}
        href=${unavailable ? nothing : this.href}
        role=${unavailable ? 'link' : nothing}
        tabindex=${unavailable ? '0' : nothing}
        target=${this.target ?? nothing}
        rel=${rel ?? nothing}
        download=${this.download ?? nothing}
        aria-busy=${busy}
        aria-disabled=${disabled}
        aria-describedby=${why}
        aria-label=${this.accessibleName || nothing}
        aria-description=${description}
        aria-keyshortcuts=${this.keyshortcuts || nothing}
        >${this.renderContent()}</a
      >${this.renderReason()}`
    }
    return html`<button
      class=${classes}
      type=${this.type}
      aria-busy=${busy}
      aria-disabled=${disabled}
      aria-describedby=${why}
      aria-expanded=${this.expanded === undefined ? nothing : String(this.expanded)}
      aria-pressed=${this.pressed === undefined ? nothing : String(this.pressed)}
      aria-haspopup=${this.haspopup || nothing}
      aria-keyshortcuts=${this.keyshortcuts || nothing}
      aria-label=${this.accessibleName || nothing}
      aria-description=${description}
      aria-invalid=${this.invalid ? 'true' : nothing}
    >
      ${this.renderContent()}
    </button>${this.renderReason()}`
  }

  private hasReason(): boolean {
    return this.disabled && !this.busy && !!this.reason
  }

  private renderReason(): TemplateResult | typeof nothing {
    if (!this.hasReason()) return nothing
    return html`${
      this.description
        ? html`<span id=${DESCRIPTION_ID} class="visually-hidden">${this.description}</span>`
        : nothing
    }<span id=${REASON_ID} class="visually-hidden">${this.reason}</span>`
  }

  private renderContent(): TemplateResult {
    return html`${this.busy ? html`<span class="lintje-button__busy" aria-hidden="true"></span>` : nothing}
      ${
        this.icon
          ? renderIcon(this.icon, { size: BUTTON_ICON_SIZE, className: 'lintje-button__icon' })
          : nothing
      }
      <span
        class="lintje-button__label"
        ?hidden=${!this.slotted && !this.label}
        @pointerenter=${titleWhenCut}
        >${this.label ?? nothing}<slot @slotchange=${this.onSlotChange}></slot
      ></span>
      ${
        this.iconRight
          ? renderIcon(this.iconRight, {
              size: BUTTON_ICON_SIZE,
              className: 'lintje-button__icon',
              // A trailing chevron points up while what it opens is open (⌄ ⌃).
              rotate:
                this.expanded && this.iconRight === 'functioneel-delta-omlaag' ? 180 : undefined,
            })
          : nothing
      }`
  }
}

define('lintje-button', LintjeButton)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-button': LintjeButton
  }
}
