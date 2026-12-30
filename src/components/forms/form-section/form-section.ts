/**
 * `<lintje-form-section>` — a group of fields with a heading and an explanation: a `<fieldset>`
 * whose legend holds an `<h3>`, so the heading is in the page's outline.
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
import { shadowCss } from '../../../core/styles'
import { PropertyHold, disableableControls } from '../../shared/controls'
import formSectionCss from './form-section.css?inline'

export type FormSectionVariant = 'plain' | 'tile'

export class LintjeFormSection extends LintjeElement {
  static override styles = shadowCss(formSectionCss)

  static override properties: PropertyDeclarations = {
    heading: { type: String },
    description: { type: String },
    variant: { type: String, reflect: true },
    disabled: { type: Boolean, reflect: true },
  }

  /** The legend; as a tile, the tile title. */
  heading: string = ''
  /** Help text below the section heading, read with the group. */
  declare description?: string
  /** `plain`: bare, inside a tile; `tile`: a tile itself. */
  variant: FormSectionVariant = 'plain'
  /**
   * Sets `disabled` on every slotted control and hands back what each had: a
   * `<fieldset disabled>` in a shadow root disables nothing slotted.
   */
  disabled: boolean = false

  readonly #disabled = new PropertyHold('disabled')

  // A control that joins, at any depth, is taken after every other section has handed back
  // what left it, so a control moved from one disabled section to another stays off.
  readonly #joined = new MutationObserver((records) => {
    this.#disabled.releaseOutside(this)
    if (!this.disabled || !records.some((record) => record.addedNodes.length)) return
    queueMicrotask(() => this.isConnected && this.#hold())
  })

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed)
    if (changed.has('disabled')) this.#hold()
  }

  override connectedCallback(): void {
    super.connectedCallback()
    this.#joined.observe(this, { childList: true, subtree: true })
    // Moved on the page: the disconnect let the controls go.
    if (this.hasUpdated && this.disabled) this.#hold()
  }

  override disconnectedCallback(): void {
    this.#joined.disconnect()
    this.#disabled.release()
    super.disconnectedCallback()
  }

  #hold(): void {
    if (this.disabled) this.#disabled.apply(disableableControls(this), true)
    else this.#disabled.release()
  }

  protected override render(): TemplateResult {
    return html`<fieldset
      class=${classMap({
        'lintje-form-section': true,
        'lintje-form-section--tile': this.variant === 'tile',
      })}
      aria-describedby=${this.description ? 'lintje-form-section-description' : nothing}
      ?disabled=${this.disabled}
    >
      <legend class="lintje-form-section__legend">
        <h3 class="lintje-form-section__heading">${this.heading}</h3>
      </legend>
      <p
        id="lintje-form-section-description"
        class="lintje-form-section__description"
        ?hidden=${!this.description}
      >
        ${this.description ?? ''}
      </p>
      <div class="lintje-form-section__fields">
        <slot></slot>
      </div>
    </fieldset>`
  }
}

define('lintje-form-section', LintjeFormSection)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-form-section': LintjeFormSection
  }
}
