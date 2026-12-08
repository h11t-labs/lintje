/**
 * `<lintje-toggle>` — a switch for immediate effect: it commits when switched, never in a form.
 *
 * A value that waits for a button is a checkbox. With `count` a figure stands at the end of the
 * row, muted, and is read with the label; a count of 0 mutes the label. A container sets the
 * row's height with `--lintje-choice-height` (inherited; `--h-target` by default).
 *
 * Events: `lintje-change` `{ value: boolean }`, `lintje-values-change` `{ [name]: value }` (with a
 * `name`), `lintje-reset` (the reset link was pressed).
 */
import { html, nothing, type PropertyDeclarations, type TemplateResult } from 'lit'
import { classMap } from 'lit/directives/class-map.js'
import { define } from '../../../core/element'
import { shadowCss } from '../../../core/styles'
import { iconStyles } from '../../../icons/render'
import { MISSING_CHECK, LintjeInputElement } from '../shared/input'
import { isEmptyCount, renderChoiceCount } from '../shared/count'
import inputCss from '../shared/input.css?inline'

export class LintjeToggle extends LintjeInputElement {
  protected override get missingText(): string {
    return MISSING_CHECK
  }

  static override styles = [iconStyles, shadowCss(inputCss)]

  static override properties: PropertyDeclarations = {
    checked: { type: Boolean, reflect: true },
    count: { type: Number },
  }

  /** Whether the switch is on; defaults to `false`. */
  checked: boolean = false
  /**
   * How many items would remain with the switch on, as the host counts. `undefined` draws nothing;
   * `null` is "no figure" and draws nothing either, never a 0.
   */
  declare count?: number | null

  private change(event: Event): void {
    this.checked = (event.target as HTMLInputElement).checked
    this.commit(this.checked)
  }

  protected override render(): TemplateResult {
    return html`<div class="lintje-field">
      <label class=${classMap({ 'lintje-choice': true, 'is-disabled': this.isDisabled })}>
        <input
          type="checkbox"
          role="switch"
          class="lintje-choice__input"
          .checked=${this.checked}
          aria-describedby=${this.describedBy}
          aria-invalid=${this.error ? 'true' : nothing}
          ?disabled=${this.isDisabled}
          @change=${this.change}
        />
        <span class="lintje-choice__switch" aria-hidden="true">
          <span class="lintje-choice__knob"></span>
        </span>
        <span
          class=${classMap({
            'lintje-choice__label': true,
            'is-modified': this.modified && !this.hideLabel,
            'is-empty': isEmptyCount(this.count),
            // The screen reader still needs the name on the switch itself.
            'visually-hidden': this.hideLabel,
          })}
          >${this.label} ${this.renderLabelSuffix()}</span
        >
        ${
          this.modified && !this.hideLabel
            ? html`<span class="lintje-label__dot"><span class="visually-hidden">afwijkend van standaard</span></span>`
            : nothing
        }
        ${renderChoiceCount(this.count)}
      </label>
      ${this.renderMessages()}${this.renderFoot()}
    </div>`
  }
}

define('lintje-toggle', LintjeToggle)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-toggle': LintjeToggle
  }
}
