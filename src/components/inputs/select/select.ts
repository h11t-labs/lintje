/**
 * `<lintje-select>` — a select.
 *
 * In a filter bar it is `hide-label` and nameless. Its width is the host's, so the filter layout
 * can narrow it from outside.
 *
 * Events: `lintje-change` `{ value: string }`, `lintje-values-change` `{ [name]: value }` (with a
 * `name`), `lintje-reset` (the reset link was pressed).
 */
import {
  html,
  nothing,
  type PropertyDeclarations,
  type PropertyValues,
  type TemplateResult,
} from 'lit'
import { classMap } from 'lit/directives/class-map.js'
import { define } from '../../../core/element'
import { shadowCss } from '../../../core/styles'
import { iconStyles, renderIcon } from '../../../icons/render'
import { MISSING_CHOICE, LintjeInputElement } from '../shared/input'
import inputCss from '../shared/input.css?inline'
import selectCss from './select.css?inline'
import type { FilterOption } from '../../../types'

export class LintjeSelect extends LintjeInputElement {
  protected override get missingText(): string {
    return MISSING_CHOICE
  }

  static override styles = [iconStyles, shadowCss(inputCss), shadowCss(selectCss)]

  static override properties: PropertyDeclarations = {
    value: { type: String },
    bold: { type: Boolean },
    stacked: { type: Boolean, reflect: true },
    options: { attribute: false },
  }

  /** Value of the selected option; defaults to an empty string. */
  value: string = ''
  /**
   * @deprecated Draws nothing: a value off its default carries the label's accent and the dot.
   * Accepted until 1.0.0.
   */
  bold: boolean = false
  /** Gives the field full width and touch height, as in a filter sheet. */
  stacked: boolean = false
  /** Options in display order, each with a value and label. */
  declare options?: FilterOption[]

  private choose(event: Event): void {
    this.value = (event.target as HTMLSelectElement).value
    this.commit(this.value)
  }

  // The native select takes a value only once its option stands in it, and drops its choice when
  // that option is renamed: the choice is set after the options are drawn.
  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed)
    const control = this.renderRoot.querySelector('select')
    const options = [...(control?.options ?? [])]
    // A value without an option shows the first, as the browser does at the start.
    const option = options.find(({ value }) => value === this.value) ?? options[0]
    if (option && !option.selected) option.selected = true
  }

  protected override render(): TemplateResult {
    return html`<div class="lintje-field">
      ${this.renderLabel(this.controlId)}
      ${this.renderMessages()}
      <div class="lintje-select">
        <select
          id=${this.controlId}
          class=${classMap({
            'lintje-select__control': true,
            'is-error': Boolean(this.error),
          })}
          aria-labelledby=${this.labelId}
          aria-describedby=${this.describedBy}
          aria-invalid=${this.error ? 'true' : nothing}
          aria-required=${this.required ? 'true' : nothing}
          ?disabled=${this.isDisabled}
          .value=${this.value}
          @change=${this.choose}
        >
          ${(this.options ?? []).map(
            (option) =>
              html`<option value=${option.value} ?selected=${option.value === this.value}>
                ${option.label}
              </option>`,
          )}
        </select>
        <span class="lintje-select__box" aria-hidden="true"
          >${renderIcon('functioneel-delta-omlaag', { size: 16 })}</span
        >
      </div>
      ${this.renderFoot()}
    </div>`
  }
}

define('lintje-select', LintjeSelect)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-select': LintjeSelect
  }
}
