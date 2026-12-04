/**
 * `<lintje-checkbox>` — a checkbox; `indeterminate` shows a dash.
 *
 * Events: `lintje-change` `{ value: boolean }`, `lintje-values-change` `{ [name]: value }` (with a
 * `name`), `lintje-reset` (the reset link was pressed).
 */
import { html, nothing, type PropertyDeclarations, type TemplateResult } from 'lit'
import { classMap } from 'lit/directives/class-map.js'
import { define } from '../../../core/element'
import { shadowCss } from '../../../core/styles'
import { iconStyles, renderIcon } from '../../../icons/render'
import { MISSING_CHECK, LintjeInputElement } from '../shared/input'
import inputCss from '../shared/input.css?inline'

export class LintjeCheckbox extends LintjeInputElement {
  protected override get missingText(): string {
    return MISSING_CHECK
  }

  static override styles = [iconStyles, shadowCss(inputCss)]

  static override properties: PropertyDeclarations = {
    checked: { type: Boolean, reflect: true },
    indeterminate: { type: Boolean, reflect: true },
    icon: { type: String },
  }

  /** The value: a boolean, not `value` (the string a native checkbox submits). */
  checked: boolean = false
  indeterminate: boolean = false
  /**
   * An icon before the label, named as in the icon folder; hidden from a reader, since the label
   * already says what the box is.
   */
  declare icon?: string

  private change(event: Event): void {
    this.checked = (event.target as HTMLInputElement).checked
    this.indeterminate = false
    this.commit(this.checked)
  }

  protected override render(): TemplateResult {
    const dash = this.indeterminate && !this.checked
    return html`<div class="lintje-field">
      <label class=${classMap({ 'lintje-choice': true, 'is-disabled': this.isDisabled })}>
        <input
          type="checkbox"
          class="lintje-choice__input"
          .checked=${this.checked}
          .indeterminate=${dash}
          aria-describedby=${this.describedBy}
          aria-invalid=${this.error ? 'true' : nothing}
          aria-required=${this.required ? 'true' : nothing}
          ?disabled=${this.isDisabled}
          @change=${this.change}
        />
        <span class="lintje-choice__box" aria-hidden="true"
          ><span class="lintje-choice__mark">${dash ? '–' : '✓'}</span></span
        >
        ${
          this.icon && !this.hideLabel
            ? html`<span class="lintje-choice__icon">${renderIcon(this.icon, { size: 16 })}</span>`
            : nothing
        }
        <span
          class=${classMap({
            'lintje-choice__label': true,
            'is-modified': this.modified && !this.hideLabel,
            // The screen reader still needs the name on the box itself.
            'visually-hidden': this.hideLabel,
          })}
          >${this.label} ${this.renderLabelSuffix()}</span
        >
        ${
          this.modified && !this.hideLabel
            ? html`<span class="lintje-label__dot"><span class="visually-hidden">afwijkend van standaard</span></span>`
            : nothing
        }
      </label>
      ${this.renderMessages()}${this.renderFoot()}
    </div>`
  }
}

define('lintje-checkbox', LintjeCheckbox)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-checkbox': LintjeCheckbox
  }
}
