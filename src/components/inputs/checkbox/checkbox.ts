/**
 * `<lintje-checkbox>` — a checkbox; `indeterminate` shows a dash. With `count` a figure stands at
 * the end of the row, muted, and is read with the label ("Dataproducten, 5"); a count of 0 mutes
 * the label, and the box keeps working. A container sets the row's height with
 * `--lintje-choice-height` (inherited; `--h-target` by default). `truncate` keeps the label on one
 * line, for a list that keeps its height.
 *
 * Events: `lintje-change` `{ value: boolean }`, `lintje-values-change` `{ [name]: value }` (with a
 * `name`), `lintje-reset` (the reset link was pressed).
 */
import { html, nothing, type PropertyDeclarations, type TemplateResult } from 'lit'
import { classMap } from 'lit/directives/class-map.js'
import { live } from 'lit/directives/live.js'
import { define } from '../../../core/element'
import { shadowCss } from '../../../core/styles'
import { iconStyles, renderIcon } from '../../../icons/render'
import { MISSING_CHECK, LintjeInputElement } from '../shared/input'
import { isEmptyCount, renderChoiceCount } from '../shared/count'
import { titleWhenCut } from '../../shared/cut-text'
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
    count: { type: Number },
    truncate: { type: Boolean, reflect: true },
  }

  /** The value: a boolean, not `value` (the string a native checkbox submits). */
  checked: boolean = false
  /** Shows a dash while unchecked; the element clears it when the reader changes the checkbox. */
  indeterminate: boolean = false
  /**
   * An icon before the label, named as in the icon folder; hidden from a reader, since the label
   * already says what the box is.
   */
  declare icon?: string
  /**
   * How many items would remain with this choice, as the host counts. `undefined` draws nothing;
   * `null` is "no figure" and draws nothing either, never a 0.
   */
  declare count?: number | null
  /**
   * The label on one line, cut with an ellipsis: whole in its tooltip, under the keyboard's focus
   * and where nothing hovers.
   */
  truncate: boolean = false

  private change(event: Event): void {
    this.checked = (event.target as HTMLInputElement).checked
    this.indeterminate = false
    this.commit(this.checked)
  }

  protected override render(): TemplateResult {
    const dash = this.indeterminate && !this.checked
    return html`<div class="lintje-field">
      <label
        class=${classMap({
          'lintje-choice': true,
          'lintje-choice--truncate': this.truncate,
          'is-disabled': this.isDisabled,
        })}
      >
        <input
          type="checkbox"
          class="lintje-choice__input"
          .checked=${live(this.checked)}
          .indeterminate=${live(dash)}
          aria-describedby=${this.describedBy}
          aria-invalid=${this.error ? 'true' : nothing}
          aria-required=${this.required ? 'true' : nothing}
          ?disabled=${this.isDisabled}
          @change=${this.change}
        />
        <span class="lintje-choice__box" aria-hidden="true"
          ><span class="lintje-choice__mark"
            >${renderIcon(dash ? 'functioneel-minus' : 'functioneel-vinkje', { size: 16 })}</span
          ></span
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
            'is-empty': isEmptyCount(this.count),
            // The screen reader still needs the name on the box itself.
            'visually-hidden': this.hideLabel,
          })}
          @pointerenter=${this.truncate ? titleWhenCut : nothing}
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

define('lintje-checkbox', LintjeCheckbox)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-checkbox': LintjeCheckbox
  }
}
