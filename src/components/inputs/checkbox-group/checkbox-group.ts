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
import {
  html,
  nothing,
  type PropertyDeclarations,
  type PropertyValues,
  type TemplateResult,
} from 'lit'
import { classMap } from 'lit/directives/class-map.js'
import { live } from 'lit/directives/live.js'
import { repeat } from 'lit/directives/repeat.js'
import { define } from '../../../core/element'
import { shadowCss } from '../../../core/styles'
import { iconStyles, renderIcon } from '../../../icons/render'
import { OTHER_VALUE } from '../../shared/controls'
import { leafOptions } from '../../shared/leaf-options'
import { renderOtherField } from '../../shared/other'
import { LintjeChoiceGroupElement } from '../shared/input'
import '../text-input/text-input'
import '../checkbox/checkbox'
import { isEmptyCount, renderChoiceCount } from '../shared/count'
import { moveRows } from '../shared/fold-motion'
import { FOLD_FROM, FOLD_ROWS, foldedList, gapsBefore } from '../shared/fold'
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
    fold: { type: String, reflect: true },
    whole: { state: true },
  }

  /**
   * A `description` stands under its option, a `count` at the end of its row (`null` draws
   * nothing; 0 mutes the label, and the row keeps working). A `disabled` option is drawn off. An
   * option with `children` (one level) is a parent, its children indented under it, all in
   * sight unless `fold` shows a part: never a value itself, its box checks or clears its enabled children and shows the dash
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
   * Shows a long list in part: its first five rows, every choice past them with three dots where
   * options are left out, and "Nog n tonen", which opens the rest in place. `rows` folds the
   * options themselves, `children` the children of every parent that has eight or more. Not
   * with `variant="tags"`.
   */
  fold: 'none' | 'rows' | 'children' = 'none'
  /** The lists shown whole: a parent's value, or '' for the options themselves. */
  whole: ReadonlySet<string> = new Set()
  /**
   * The rows past the first five that a folded list shows: the choices. A row the reader unchecks
   * there stays until the list folds again, so nothing moves under the pointer.
   */
  readonly #kept = new Map<string, Set<string>>()
  /** The lists that fold: their rows still stand, until they are gone. */
  readonly #leaving = new Set<string>()
  /** The values the reader left: others come from the host. */
  #own: string[] = []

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

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed)
    const value = this.value ?? []
    if (value.length !== this.#own.length || !value.every((item) => this.#own.includes(item))) {
      this.#own = value
      this.#kept.clear()
    }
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
    this.#own = next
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

  /**
   * Opens or folds one list. Opened, the focus goes to the first row that came; folded, the rows
   * leave the DOM once they are gone, and the button moves up with the list and stays in view.
   */
  async #toggleFold(key: string, moving: string[], button: HTMLElement): Promise<void> {
    const opening = button.getAttribute('aria-expanded') === 'false'
    const list = button.parentElement!.parentElement!
    const whole = new Set(this.whole)
    if (opening) whole.add(key)
    else whole.delete(key)
    this.#kept.delete(key)
    if (opening) this.#leaving.delete(key)
    else this.#leaving.add(key)
    this.whole = whole
    this.requestUpdate()
    await this.updateComplete
    const rows = Array.from(list.children).filter((row): row is HTMLElement =>
      row.matches('lintje-checkbox[data-value], .lintje-checkbox-group__children'),
    )
    const going = new Set<HTMLElement>()
    // A parent's children go with it.
    rows.forEach((row, index) => {
      const own = row.dataset.value
      if (own === undefined ? going.has(rows[index - 1]!) : moving.includes(own)) going.add(row)
    })
    const moved = moveRows(rows, going, !opening)
    if (opening) {
      rows.find((row) => going.has(row))?.focus()
      return
    }
    const release = await moved
    // Opened again meanwhile: the rows stay.
    if (this.whole.has(key)) {
      release()
      return
    }
    this.#leaving.delete(key)
    this.requestUpdate()
    await this.updateComplete
    release()
    button.scrollIntoView({ block: 'nearest' })
  }

  /** The rows of one list, in part while it is folded, and the line with its button. */
  private renderFold(
    key: string,
    label: string,
    options: FilterOption[],
    selected: string[],
    draw: (option: FilterOption) => TemplateResult,
  ): TemplateResult {
    const isChosen = (option: FilterOption): boolean =>
      leafOptions([option]).some((leaf) => selected.includes(leaf.value))
    const later = options.slice(FOLD_ROWS)
    const whole = this.whole.has(key)
    const kept = this.#kept.get(key) ?? new Set<string>()
    if (!whole) {
      for (const option of later) if (isChosen(option)) kept.add(option.value)
      this.#kept.set(key, kept)
    }
    const part = whole ? options : foldedList(options, kept)
    const hidden = options.length - part.length
    const shown = this.#leaving.has(key) ? options : part
    const gaps = gapsBefore(options, shown)
    const moving = (
      hidden
        ? options.filter((option) => !part.includes(option))
        : later.filter((option) => !isChosen(option))
    ).map((option) => option.value)
    const words = hidden ? `Nog ${hidden} tonen` : 'Minder tonen'
    // The line keeps its room when folding would hide nothing: checking the last row moves nothing.
    return html`${repeat(
      shown,
      (option) => option.value,
      (option) =>
        html`${
          gaps.includes(option.value)
            ? html`<span class="lintje-checkbox-group__gap" aria-hidden="true"></span>`
            : nothing
        }${draw(option)}`,
    )}
      <div class="lintje-checkbox-group__rest">
        ${
          later.every(isChosen)
            ? nothing
            : html`<button
                type="button"
                class="lintje-checkbox-group__more"
                aria-expanded=${hidden ? 'false' : 'true'}
                aria-label=${`${words}, ${label}`}
                @click=${(event: Event) =>
                  void this.#toggleFold(key, moving, event.currentTarget as HTMLElement)}
              >
                ${words}
                ${renderIcon('functioneel-delta-omlaag', { size: 16, className: 'lintje-checkbox-group__chevron' })}
              </button>`
        }
      </div>`
  }

  private renderRow(option: FilterOption, selected: string[]): TemplateResult {
    return html`<lintje-checkbox
      class="lintje-checkbox-group__option"
      data-value=${option.value}
      label=${option.label}
      hint=${option.description ?? nothing}
      .count=${option.count}
      .checked=${selected.includes(option.value)}
      ?truncate=${this.truncate}
      ?disabled=${this.isDisabled || Boolean(option.disabled)}
      @lintje-change=${this.onRow([option.value])}
    ></lintje-checkbox>`
  }

  private renderLines(selected: string[]): TemplateResult | TemplateResult[] {
    const options = this.options ?? []
    const draw = (option: FilterOption): TemplateResult =>
      option.children?.length
        ? this.renderParent(option, selected)
        : this.renderRow(option, selected)
    return this.fold === 'rows' && options.length > FOLD_ROWS
      ? this.renderFold('', this.label ?? '', options, selected, draw)
      : options.map(draw)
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
        data-value=${option.value}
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
        ${
          this.fold === 'children' && children.length >= FOLD_FROM
            ? this.renderFold(option.value, option.label, children, selected, (child) =>
                this.renderRow(child, selected),
              )
            : children.map((child) => this.renderRow(child, selected))
        }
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
            : this.renderLines(selected)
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
