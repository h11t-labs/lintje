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
import { deepActiveElement, holdsFocus } from '../../../core/focus'
import { shadowCss } from '../../../core/styles'
import { iconStyles, renderIcon } from '../../../icons/render'
import { OTHER_VALUE } from '../../shared/controls'
import { leafOptions, withoutOff } from '../../shared/leaf-options'
import { renderOtherField } from '../../shared/other'
import { LintjeChoiceGroupElement } from '../shared/input'
import '../text-input/text-input'
import '../checkbox/checkbox'
import type { LintjeCheckbox } from '../checkbox/checkbox'
import { isEmptyCount, renderChoiceCount } from '../shared/count'
import { moveRows, stopRows } from '../shared/fold-motion'
import { FOLD_FROM, MAX_ITEMS, foldedList, gapsBefore, givenMaxItems } from '../shared/fold'
import inputCss from '../shared/input.css?inline'
import checkboxGroupCss from './checkbox-group.css?inline'
import type { FilterOption } from '../../../types'

/** The key of a parent's list; the options themselves have ''. */
const listOf = (parent: string): string => `children:${parent}`

/** A parent counts as chosen while one of its children is. */
const isChosen = (option: FilterOption, selected: string[]): boolean =>
  leafOptions([option]).some((leaf) => selected.includes(leaf.value))

export class LintjeCheckboxGroup extends LintjeChoiceGroupElement {
  static override styles = [iconStyles, shadowCss(inputCss), shadowCss(checkboxGroupCss)]

  static override properties: PropertyDeclarations = {
    options: { attribute: false },
    value: { attribute: false },
    selected: { attribute: false },
    variant: { type: String, reflect: true },
    truncate: { type: Boolean, reflect: true },
    fold: { type: Boolean, reflect: true },
    maxItems: { attribute: 'max-items', type: Number },
    whole: { state: true },
  }

  /**
   * A `description` stands under its option, a `count` at the end of its row (`null` draws
   * nothing; 0 mutes the label, and the row keeps working). An `icon` stands before the label,
   * hidden from a reader; tags draw none. A `disabled` option is drawn off. An option with
   * `children` (one level) is a parent, its children indented under it, all in sight unless `fold`
   * or `max-items` shows a part: never a value itself, its box checks or clears its enabled
   * children and shows the dash while only some are checked.
   */
  declare options?: FilterOption[]
  /**
   * The checked values, in the order of `options`, `other` after them; a value the options do not
   * hold is kept at the end, a parent's value is dropped. A value that names a `disabled` option
   * counts as no value: its row is not checked, a form (native or `lintje-form`) leaves it out,
   * and so does the next `lintje-change`. A property, not an attribute: a server-rendered page
   * sets it as data.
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
   * Shows a long list in part: its first rows, every choice past them with three dots where
   * options are left out, and "Nog n tonen", which opens the rest in place. It counts for the
   * options themselves and for the children of every parent, each list on its own: five rows, from
   * eight options on. Not with `variant="tags"`.
   */
  fold: boolean = false
  /**
   * How many rows every list shows in part, the options and the children of each parent alike: it
   * folds as soon as it has more, without `fold` too. A number below 1 counts as none.
   */
  declare maxItems?: number
  /** The keys of the lists shown whole (`listOf`). */
  whole: ReadonlySet<string> = new Set()
  /** Per list the values that go: their rows still stand, until they are gone. */
  readonly #leaving = new Map<string, Set<string>>()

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

  /** A row that other counts or options move in the DOM keeps the focus. */
  protected override update(changed: PropertyValues<this>): void {
    const focused = holdsFocus(this) ? deepActiveElement() : null
    super.update(changed)
    if (focused?.isConnected && deepActiveElement() !== focused)
      focused.focus({ preventScroll: true })
  }

  private toggle(values: string[], checked: boolean): void {
    const chosen = new Set(withoutOff(this.value, this.options))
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
    this.#followChoice(this.value ?? [], next)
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

  /** How many rows a list shows folded; 0 when it stands whole. */
  #limit(options: FilterOption[]): number {
    if (this.variant === 'tags') return 0
    const given = givenMaxItems(this.maxItems)
    if (given) return options.length > given ? given : 0
    return this.fold && options.length >= FOLD_FROM ? MAX_ITEMS : 0
  }

  /** The rows of one list as they stand, each parent followed by its children, with the dots. */
  #rowsOf(list: Element): HTMLElement[] {
    return Array.from(list.children).filter((row): row is HTMLElement =>
      row.matches(
        'lintje-checkbox[data-value], .lintje-checkbox-group__children, .lintje-checkbox-group__gap',
      ),
    )
  }

  /** What moves with `values`: their rows, a parent's children and the dots before a row. */
  #moving(rows: HTMLElement[], values: string[]): Set<HTMLElement> {
    const isOne = (row?: HTMLElement): boolean => values.includes(row?.dataset.value ?? '')
    return new Set(
      rows.filter((row, index) => {
        if (row.matches('.lintje-checkbox-group__gap')) return isOne(rows[index + 1])
        if (row.matches('.lintje-checkbox-group__children')) return isOne(rows[index - 1])
        return isOne(row)
      }),
    )
  }

  /**
   * Lets `values` go from one list: their rows stand until they are gone. A row that is checked
   * or opened meanwhile stays. The focus of a row that goes passes to the next one, or to the
   * button that holds the row now. True once the rows are gone.
   */
  async #leave(key: string, values: string[]): Promise<boolean> {
    this.#leaving.set(key, new Set([...(this.#leaving.get(key) ?? []), ...values]))
    this.requestUpdate()
    await this.updateComplete
    const list = this.#list(key)
    // The host took the list away meanwhile.
    if (!list) {
      this.#leaving.delete(key)
      return false
    }
    const rows = this.#rowsOf(list)
    const going = this.#moving(rows, values)
    const release = await moveRows(rows, going, true)
    const leaving = this.#leaving.get(key)
    const gone = values.filter((value) => leaving?.delete(value))
    if (gone.length) {
      const focused = this.shadowRoot?.activeElement
      const from = rows.findIndex((row) => going.has(row) && row.contains(focused ?? null))
      // A host that refuses the change has the row stay, with its focus.
      if (from >= 0 && !(rows[from] as Partial<LintjeCheckbox>).checked) {
        const next = rows
          .slice(from)
          .find(
            (row) =>
              row.isConnected &&
              row.matches('lintje-checkbox:not([disabled])') &&
              !going.has(row) &&
              !leaving?.has(row.dataset.value!),
          )
        const rest = Array.from(list.children).find((row) =>
          row.matches('.lintje-checkbox-group__rest'),
        )
        ;(next ?? rest?.querySelector('button'))?.focus()
      }
      this.requestUpdate()
      await this.updateComplete
    }
    release()
    return gone.length > 0
  }

  #list(key: string): HTMLElement | undefined {
    return Array.from(this.renderRoot.querySelectorAll<HTMLElement>('[data-list]')).find(
      (list) => list.dataset.list === key,
    )
  }

  /** Grows the rows of `values` in; the list is drawn with them. Returns the first. */
  async #enter(key: string, values: string[]): Promise<HTMLElement | undefined> {
    this.requestUpdate()
    await this.updateComplete
    const list = this.#list(key)
    if (!list) return undefined
    const rows = this.#rowsOf(list)
    const coming = this.#moving(rows, values)
    for (const row of coming) if (row.matches('.lintje-checkbox-group__gap')) coming.delete(row)
    void moveRows(rows, coming)
    return rows.find((row) => coming.has(row))
  }

  /**
   * A choice in a folded list: an unchecked row past the first ones goes, one that is checked
   * again stays, and the hidden ones that a parent checks come.
   */
  #followChoice(before: string[], after: string[]): void {
    const options = this.options ?? []
    const lists: [string, FilterOption[]][] = [
      ['', options],
      ...options.map((option): [string, FilterOption[]] => [
        listOf(option.value),
        option.children ?? [],
      ]),
    ]
    for (const [key, list] of lists) {
      const limit = this.#limit(list)
      if (!limit || this.whole.has(key)) continue
      const later = list.slice(limit)
      const back = later.filter(
        (option) => isChosen(option, after) && this.#leaving.get(key)?.delete(option.value),
      )
      const element = this.#list(key)
      if (element)
        stopRows(
          this.#moving(
            this.#rowsOf(element),
            back.map((option) => option.value),
          ),
        )
      const come = later.filter(
        (option) => !back.includes(option) && !isChosen(option, before) && isChosen(option, after),
      )
      if (come.length)
        void this.#enter(
          key,
          come.map((option) => option.value),
        )
      const gone = later.filter((option) => isChosen(option, before) && !isChosen(option, after))
      if (gone.length)
        void this.#leave(
          key,
          gone.map((option) => option.value),
        )
    }
  }

  /**
   * Opens or folds one list. Opened, the focus goes to the first row that came; folded, the button
   * moves up with the list and stays in view.
   */
  async #toggleFold(key: string, moving: string[], button: HTMLElement): Promise<void> {
    const opening = button.getAttribute('aria-expanded') === 'false'
    const whole = new Set(this.whole)
    if (!opening) {
      whole.delete(key)
      this.whole = whole
      if (await this.#leave(key, moving)) button.scrollIntoView({ block: 'nearest' })
      return
    }
    whole.add(key)
    this.#leaving.delete(key)
    this.whole = whole
    ;(await this.#enter(key, moving))?.focus()
  }

  /** The rows of one list, in part while it is folded, and the line with its button. */
  private renderFold(
    key: string,
    label: string,
    options: FilterOption[],
    limit: number,
    selected: string[],
    draw: (option: FilterOption) => TemplateResult,
  ): TemplateResult {
    const later = options.slice(limit)
    const chosen = later
      .filter((option) => isChosen(option, selected))
      .map((option) => option.value)
    const part = this.whole.has(key) ? options : foldedList(options, limit, new Set(chosen))
    const hidden = options.length - part.length
    const shown = options.filter(
      (option) => part.includes(option) || this.#leaving.get(key)?.has(option.value),
    )
    const gaps = gapsBefore(options, shown)
    const moving = later
      .filter((option) => !chosen.includes(option.value))
      .map((option) => option.value)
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
          !moving.length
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
      icon=${option.icon ?? nothing}
      .count=${option.count}
      .checked=${live(selected.includes(option.value))}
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
    const limit = this.#limit(options)
    return limit
      ? this.renderFold('', this.label ?? '', options, limit, selected, draw)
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
    const limit = this.#limit(children)
    return html`<lintje-checkbox
        class="lintje-checkbox-group__option lintje-checkbox-group__parent"
        data-value=${option.value}
        label=${option.label}
        hint=${option.description ?? nothing}
        icon=${option.icon ?? nothing}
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
      <div
        class="lintje-checkbox-group__children"
        data-list=${listOf(option.value)}
        role="group"
        aria-label=${option.label}
      >
        ${
          limit
            ? this.renderFold(
                listOf(option.value),
                option.label,
                children,
                limit,
                selected,
                (child) => this.renderRow(child, selected),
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
    const selected = withoutOff(this.value, this.options)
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
        data-list=""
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
              .checked=${live(this.otherChosen)}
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
