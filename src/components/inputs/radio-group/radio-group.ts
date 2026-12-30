/**
 * `<lintje-radio-group>` — one option per line, for options that do not fit `lintje-segmented`.
 *
 * With `other` the last option is "Anders", value `other`, with a text field under it while it is
 * chosen; the focus stays on the option, and the field is the next Tab stop. The group checks
 * nothing: the host sets `error`, and `other-error` for an empty field. Cards draw no "Anders".
 * An option's `count` stands at the end of its row, muted, and is read with its label; a count of
 * 0 mutes the label, and the option can still be chosen. A container sets the rows' height with
 * `--lintje-choice-height` (inherited; `--h-target` by default).
 *
 * Events: `lintje-change` `{ value: string }`, `lintje-other-change` `{ text }` (the field's text,
 * on leaving it or Enter), `lintje-values-change` `{ [name]: value, [name-other]: text | null }`
 * (with a `name`; the second key with `other`), `lintje-reset` (the reset link was pressed).
 */
import { html, nothing, type PropertyDeclarations, type TemplateResult } from 'lit'
import { classMap } from 'lit/directives/class-map.js'
import { live } from 'lit/directives/live.js'
import { define } from '../../../core/element'
import { shadowCss } from '../../../core/styles'
import { iconStyles, renderIcon } from '../../../icons/render'
import { OTHER_VALUE } from '../../shared/controls'
import { renderOtherField } from '../../shared/other'
import { LintjeChoiceGroupElement } from '../shared/input'
import { isEmptyCount, renderChoiceCount } from '../shared/count'
import '../text-input/text-input'
import inputCss from '../shared/input.css?inline'
import radioGroupCss from './radio-group.css?inline'
import type { FilterOption } from '../../../types'

export class LintjeRadioGroup extends LintjeChoiceGroupElement {
  static override styles = [iconStyles, shadowCss(inputCss), shadowCss(radioGroupCss)]

  static override properties: PropertyDeclarations = {
    value: { type: String },
    options: { attribute: false },
    variant: { type: String, reflect: true },
  }

  /**
   * The chosen option's value. A value that names a `disabled` option counts as no value: no
   * radio is checked, a form (native or `lintje-form`) takes it as empty, and no event is sent.
   */
  value: string = ''
  /**
   * A `description` stands under its label, tied to its radio. A `disabled` option is drawn off,
   * and the arrow keys and clicks pass it by. A `count` stands at the end of the row; `null` draws
   * nothing. An `icon` stands before the label, hidden from a reader.
   */
  declare options?: FilterOption[]
  /** `cards`: the options side by side as cards, each with its description. */
  variant: 'lines' | 'cards' = 'lines'

  protected override get otherChosen(): boolean {
    return this.value === OTHER_VALUE
  }

  protected override get otherOption(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>('.lintje-radio-group__other input')
  }

  protected override get drawsOther(): boolean {
    if (!super.drawsOther) return false
    if (this.variant !== 'cards') return true
    this.warnOnce('cards', '"other" draws nothing with variant="cards"; use the plain rows.')
    return false
  }

  private choose(value: string): void {
    this.value = value
    this.commit(value)
  }

  private renderOption(option: FilterOption, index: number, other = false): TemplateResult {
    const cards = this.variant === 'cards'
    const described = Boolean(option.description) && !cards
    const descriptionId = `lintje-radio-group-description-${index}`
    const disabled = this.isDisabled || Boolean(option.disabled)
    const chosen = !option.disabled && option.value === this.value
    const row = html`<label
      class=${classMap({
        'lintje-choice': true,
        'lintje-radio-group__card': cards,
        'lintje-radio-group__other': other,
        'is-selected': cards && chosen,
        'is-disabled': disabled,
      })}
    >
      <input
        type="radio"
        class="lintje-choice__input"
        name=${this.name || 'lintje-radio-group'}
        value=${option.value}
        .checked=${live(chosen)}
        aria-describedby=${described ? descriptionId : nothing}
        ?disabled=${disabled}
        @change=${() => this.choose(option.value)}
      />
      <span class="lintje-choice__radio" aria-hidden="true"></span>
      ${
        option.icon
          ? html`<span class="lintje-choice__icon">${renderIcon(option.icon, { size: 16 })}</span>`
          : nothing
      }
      <span class=${classMap({ 'lintje-choice__label': true, 'is-empty': isEmptyCount(option.count) })}
        >${option.label}${
          cards && option.description
            ? html`<span class="lintje-radio-group__description">${option.description}</span>`
            : nothing
        }</span
      >${renderChoiceCount(option.count)}
    </label>`
    if (!described) return row
    return html`<div class=${classMap({ 'lintje-radio-group__option': true, 'is-disabled': disabled })}>
      ${row}<span id=${descriptionId} class="lintje-field__hint">${option.description}</span>
    </div>`
  }

  protected override render(): TemplateResult {
    const other = this.drawsOther
    return html`<div
      class="lintje-field"
      @pointerdown=${this.revealRow}
      @keydown=${this.revealRow}
      @focusin=${this.revealRow}
      role="radiogroup"
      aria-labelledby=${this.labelId}
      aria-describedby=${this.describedBy}
      aria-invalid=${this.error || (this.otherOpen && this.otherError) ? 'true' : nothing}
      aria-required=${this.required ? 'true' : nothing}
    >
      ${this.renderLabel()}
      ${this.renderMessages()}
      <div
        class=${classMap({ 'lintje-radio-group': true, 'lintje-radio-group--cards': this.variant === 'cards' })}
      >
        ${(this.options ?? []).map((option, index) => this.renderOption(option, index))}
        ${other ? this.renderOption({ value: OTHER_VALUE, label: this.otherLabel }, -1, true) : nothing}
        ${
          this.otherOpen
            ? renderOtherField({
                label: this.otherLabel,
                text: this.otherText,
                placeholder: this.otherPlaceholder,
                error: this.otherError,
                disabled: this.isDisabled,
                className: 'lintje-choice__other',
                onCommit: (text) => this.commitOther(text),
              })
            : nothing
        }
      </div>
      ${this.renderFoot()}
    </div>`
  }
}

define('lintje-radio-group', LintjeRadioGroup)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-radio-group': LintjeRadioGroup
  }
}
