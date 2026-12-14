/**
 * `<lintje-checkbox-group>` — several options under one label, a checkbox per line, with one hint
 * and one message for the group; `variant="tags"` draws them as short words beside each other.
 *
 * Only the group tells the host: its rows carry no `name`. `required` sets no ARIA, since a group
 * cannot carry `aria-required`: Lintje's message says what is missing. A container sets the rows'
 * height with `--lintje-choice-height` (inherited; tags keep their own).
 *
 * Events: `lintje-change` `{ value: string[] }` (the checked values), `lintje-other-change`
 * `{ text }` (the field's text, on leaving it or Enter), `lintje-values-change`
 * `{ [name]: value, [name-other]: text | null }` (with a `name`; the second key with `other`),
 * `lintje-reset` (the reset link was pressed).
 *
 * `selected`, the old name of `value`, works until 1.0.0.
 */
import { html, nothing, type PropertyDeclarations, type TemplateResult } from 'lit'
import { classMap } from 'lit/directives/class-map.js'
import { live } from 'lit/directives/live.js'
import { define } from '../../../core/element'
import { shadowCss } from '../../../core/styles'
import { iconStyles } from '../../../icons/render'
import { OTHER_VALUE } from '../../shared/controls'
import { leafOptions } from '../../shared/leaf-options'
import { renderOtherField } from '../../shared/other'
import { LintjeChoiceGroupElement } from '../shared/input'
import '../text-input/text-input'
import '../checkbox/checkbox'
import { isEmptyCount, renderChoiceCount } from '../shared/count'
import inputCss from '../shared/input.css?inline'
import checkboxGroupCss from './checkbox-group.css?inline'
import type { FilterOption } from '../../../types'

export class LintjeCheckboxGroup extends LintjeChoiceGroupElement {
  static override styles = [iconStyles, shadowCss(inputCss), shadowCss(checkboxGroupCss)]

  static override properties: PropertyDeclarations = {
    options: { attribute: false },
    value: { attribute: false },
    selected: { attribute: false },
    variant: { type: String, reflect: true },
    truncate: { type: Boolean, reflect: true },
    gaps: { attribute: false },
  }

  /**
   * A `description` stands under its option, a `count` at the end of its row (`null` draws
   * nothing; 0 mutes the label, and the row keeps working). A `disabled` option is drawn off. An
   * option with `children` (one level) is a parent, its children indented under it and always
   * open: never a value itself, its box checks or clears its enabled children and shows the dash
   * while only some are checked.
   */
  declare options?: FilterOption[]
  /**
   * The checked values, in the order of `options`, `other` after them; a value the options do not
   * hold is kept at the end, a parent's value is dropped. A property, not an attribute: a
   * server-rendered page sets it as data.
   */
  value: string[] = []
  /**
   * `tags`: short words as buttons beside each other, wrapping, for a filter of keywords; without
   * "Anders" and without descriptions.
   */
  variant: 'lines' | 'tags' = 'lines'
  /** Every row's label on one line, cut with an ellipsis: for a list that keeps its height. */
  truncate: boolean = false
  /**
   * The values of the rows that stand under three dots: options were left out before them, in a
   * list that shows a part. The host says elsewhere how many. Plain rows only.
   */
  declare gaps?: string[]

  /** @deprecated The old name of `value`; it works until 1.0.0. */
  get selected(): string[] {
    return this.value
  }
  set selected(next: string[] | undefined) {
    this.value = next ?? []
  }

  protected override get otherChosen(): boolean {
    return (this.value ?? []).includes(OTHER_VALUE)
  }

  protected override get otherOption(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>('.lintje-checkbox-group__other')
  }

  protected override get drawsOther(): boolean {
    if (!super.drawsOther) return false
    if (this.variant !== 'tags') return true
    this.warnOnce('tags', '"other" draws nothing with variant="tags"; use the plain rows.')
    return false
  }

  private toggle(values: string[], checked: boolean): void {
    const chosen = new Set(this.value)
    for (const value of values) {
      if (checked) chosen.add(value)
      else chosen.delete(value)
    }
    const options = this.options ?? []
    const parents = options
      .filter((option) => option.children?.length)
      .map((option) => option.value)
    const known = [
      ...leafOptions(options).map((option) => option.value),
      ...(this.drawsOther ? [OTHER_VALUE] : []),
    ]
    const next = [
      ...known.filter((item) => chosen.has(item)),
      ...[...chosen].filter((item) => !known.includes(item) && !parents.includes(item)),
    ]
    this.value = next
    this.announce(next)
  }

  // The natives of the rows sit in their own roots, out of reach of the base's query.
  protected override get focusTarget(): HTMLElement | null {
    const row = this.renderRoot.querySelector('lintje-checkbox')
    if (row) return row.shadowRoot?.querySelector<HTMLElement>('input') ?? null
    return this.renderRoot.querySelector<HTMLElement>('.lintje-checkbox-group__tag input')
  }

  private onRow(values: string[]) {
    return (event: CustomEvent<{ value: boolean }>): void => {
      event.stopPropagation()
      this.toggle(values, event.detail.value)
    }
  }

  private renderRow(option: FilterOption, selected: string[]): TemplateResult {
    const gap = this.gaps?.includes(option.value)
    return html`${gap ? html`<span class="lintje-checkbox-group__gap" aria-hidden="true"></span>` : nothing}<lintje-checkbox
      class="lintje-checkbox-group__option"
      label=${option.label}
      hint=${option.description ?? nothing}
      .count=${option.count}
      .checked=${selected.includes(option.value)}
      ?truncate=${this.truncate}
      ?disabled=${this.isDisabled || Boolean(option.disabled)}
      @lintje-change=${this.onRow([option.value])}
    ></lintje-checkbox>`
  }

  /**
   * The parent's box follows its children: checked when all are, the dash when some are. Its
   * press checks the enabled children, or clears them when they are all checked already; `live`
   * puts the box back where the press changed nothing (a child that is off keeps the dash).
   */
  private renderParent(option: FilterOption, selected: string[]): TemplateResult {
    const children = option.children ?? []
    const on = children.filter((child) => selected.includes(child.value))
    const enabled = this.isDisabled ? [] : children.filter((child) => !child.disabled)
    const enabledOn = enabled.every((child) => selected.includes(child.value))
    const all = on.length === children.length
    return html`<lintje-checkbox
        class="lintje-checkbox-group__option lintje-checkbox-group__parent"
        label=${option.label}
        hint=${option.description ?? nothing}
        .count=${option.count}
        .checked=${live(all)}
        .indeterminate=${live(on.length > 0 && !all)}
        ?truncate=${this.truncate}
        ?disabled=${!enabled.length}
        @lintje-change=${(event: CustomEvent<{ value: boolean }>) => {
          event.stopPropagation()
          this.toggle(
            enabled.map((child) => child.value),
            !enabledOn,
          )
        }}
      ></lintje-checkbox>
      <div class="lintje-checkbox-group__children" role="group" aria-label=${option.label}>
        ${children.map((child) => this.renderRow(child, selected))}
      </div>`
  }

  private renderTag(option: FilterOption, selected: string[]): TemplateResult {
    const checked = selected.includes(option.value)
    const disabled = this.isDisabled || Boolean(option.disabled)
    return html`<label
      class=${classMap({
        'lintje-choice': true,
        'lintje-checkbox-group__tag': true,
        'is-selected': checked,
        'is-disabled': disabled,
      })}
    >
      <input
        type="checkbox"
        class="lintje-choice__input"
        .checked=${live(checked)}
        ?disabled=${disabled}
        @change=${(event: Event) =>
          this.toggle([option.value], (event.target as HTMLInputElement).checked)}
      />
      <span
        class=${classMap({
          'lintje-checkbox-group__tag-label': true,
          'bold-room': true,
          'is-empty': isEmptyCount(option.count),
        })}
        data-text=${option.label}
        >${option.label}</span
      >${renderChoiceCount(option.count)}
    </label>`
  }

  protected override render(): TemplateResult {
    const selected = this.value ?? []
    const tags = this.variant === 'tags'
    return html`<div
      class="lintje-field"
      @pointerdown=${this.revealRow}
      @keydown=${this.revealRow}
      @focusin=${this.revealRow}
      role="group"
      aria-labelledby=${this.labelId}
      aria-describedby=${this.describedBy}
      aria-invalid=${this.error || (this.otherOpen && this.otherError) ? 'true' : nothing}
    >
      ${this.renderLabel()}
      ${this.renderMessages()}
      <div
        class=${classMap({
          'lintje-checkbox-group': true,
          'lintje-checkbox-group--tags': tags,
        })}
      >
        ${
          tags
            ? leafOptions(this.options ?? []).map((option) => this.renderTag(option, selected))
            : (this.options ?? []).map((option) =>
                option.children?.length
                  ? this.renderParent(option, selected)
                  : this.renderRow(option, selected),
              )
        }
        ${
          this.drawsOther
            ? html`<lintje-checkbox
              class="lintje-checkbox-group__option lintje-checkbox-group__other"
              label=${this.otherLabel}
              .checked=${this.otherChosen}
              ?disabled=${this.isDisabled}
              @lintje-change=${this.onRow([OTHER_VALUE])}
            ></lintje-checkbox>`
            : nothing
        }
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

define('lintje-checkbox-group', LintjeCheckboxGroup)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-checkbox-group': LintjeCheckboxGroup
  }
}
