/**
 * `<lintje-multiselect>` — several values in one field: chips in the field, a search and a
 * checkbox list in the popover.
 *
 * As many chips as fit stand whole in the field, at least one; a tooltip names the rest: over
 * "+n" under the pointer, under the field on keyboard focus.
 *
 * The list stands in `lintje-popover`, as in the combobox and the tag input. Escape and Tab out
 * of the element close only the popover; a press outside closes it and still reaches what it
 * pressed. Escape in a search with text clears the search first.
 *
 * Events: `lintje-change` `{ value: string[] }`, `lintje-values-change` `{ [name]: value }` (with a
 * `name`), `lintje-reset` (the reset link was pressed).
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
import { define } from '../../../core/element'
import { shadowCss } from '../../../core/styles'
import { iconStyles, renderIcon } from '../../../icons/render'
import { MISSING_CHOICE, LintjeInputElement } from '../shared/input'
import { holdsFocus } from '../../../core/focus'
import { noResultsText, resultsText } from '../../shared/search-text'
import { FrameResizeObserver } from '../../shared/frame-resize-observer'
import { nameTip } from '../../shared/name-tip'
import '../../overlays/popover/popover'
import type { LintjePopover } from '../../overlays/popover/popover'
import type { LintjeTooltip } from '../../overlays/tooltip/tooltip'
import '../checkbox/checkbox'
import '../text-input/text-input'
import type { LintjeTextInput } from '../text-input/text-input'
import inputCss from '../shared/input.css?inline'
import multiselectCss from './multiselect.css?inline'
import type { FilterOption } from '../../../types'

const VALUE_ID = 'lintje-multiselect-value'
const SHOWN_ID = 'lintje-multiselect-shown'
const COUNT_ID = 'lintje-multiselect-count'
const POPUP_ID = 'lintje-multiselect-popup'
/** How many values the tooltip names before it counts the rest: the list itself has them all. */
const TIP_MAX = 12

function optionLabel(option: FilterOption): string {
  return option.label ?? String(option.value)
}

function tipText(labels: string[]): string {
  const rest = labels.length - TIP_MAX
  // One more is as short to name as to count.
  if (rest <= 1) return labels.join(', ')
  return `${labels.slice(0, TIP_MAX).join(', ')} en nog ${rest}`
}

export class LintjeMultiselect extends LintjeInputElement {
  protected override get missingText(): string {
    return MISSING_CHOICE
  }

  static override styles = [iconStyles, shadowCss(inputCss), shadowCss(multiselectCss)]

  static override properties: PropertyDeclarations = {
    placeholder: { type: String },
    summary: { type: String },
    stacked: { type: Boolean, reflect: true },
    open: { type: Boolean, reflect: true },
    options: { attribute: false },
    value: { attribute: false },
    selected: { attribute: false },
    query: { state: true },
    news: { state: true },
  }

  /** Prompt shown with no choices selected; defaults to `Kies één of meer…`. */
  placeholder: string = 'Kies één of meer…'
  /** One line instead of the chips ("Bronnen: 2 van 4"), where there is no room for them. */
  declare summary?: string
  /** Gives the field full width and touch height, as in a filter sheet. */
  stacked: boolean = false
  /** Whether the list is open; set it to open it, and the element sets it as the reader toggles. */
  open: boolean = false
  /** Choices in the popup, each with a value and label. */
  declare options?: FilterOption[]
  /** Values of the selected options; unset means no selection. */
  declare value?: string[]
  query: string = ''
  /** What the status region says: the result count of a search, the count after a choice. */
  protected news: string = ''

  /** @deprecated The old name of `value`; it works until 1.0.0. */
  get selected(): string[] {
    return this.value ?? []
  }
  set selected(next: string[] | undefined) {
    this.value = next
  }

  #resize = new FrameResizeObserver(() => this.fit())
  #firstChip: Element | null = null

  private get trigger(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>('.lintje-multiselect__field')
  }

  private get tip(): LintjeTooltip | null {
    return this.renderRoot.querySelector<LintjeTooltip>('lintje-tooltip')
  }

  /** Closes the popover; the focus it held goes back to the field instead of to the page. */
  private async close(): Promise<void> {
    const popover = this.renderRoot.querySelector('.lintje-multiselect__popover')
    const had = popover !== null && holdsFocus(popover)
    this.open = false
    this.query = ''
    await this.updateComplete
    if (had) this.trigger?.focus()
  }

  // The popover asks; a focus that left, or a press outside, stays where it went.
  private onPopoverClose(event: CustomEvent<{ reason: string }>): void {
    event.stopPropagation()
    if (event.detail.reason === 'escape') {
      void this.close()
      return
    }
    this.open = false
    this.query = ''
  }

  override connectedCallback(): void {
    super.connectedCallback()
    this.#observe()
  }

  /** The first chip too: a font that comes late, or larger text, changes it and not the field. */
  #observe(): void {
    this.#resize.disconnect()
    this.#resize.observe(this)
    this.#firstChip = this.hasUpdated
      ? this.renderRoot.querySelector('.lintje-multiselect__chip')
      : null
    if (this.#firstChip) this.#resize.observe(this.#firstChip)
  }

  override disconnectedCallback(): void {
    this.#resize.disconnect()
    super.disconnectedCallback()
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed)
    // A field turned off closes its popover; its button is off too, so the focus goes past it.
    if (this.open && this.isDisabled) {
      this.leavePanel(this.renderRoot.querySelector('.lintje-multiselect__popover'))
      this.open = false
      this.query = ''
    }
    if (changed.has('open')) this.news = ''
  }

  // Focus moves to the search field only when the popover opens.
  protected override updated(changed: PropertyValues<this>): void {
    this.fit()
    if (this.renderRoot.querySelector('.lintje-multiselect__chip') !== this.#firstChip) {
      this.#observe()
    }
    if (changed.has('open') && this.open) void this.focusSearch()
  }

  // The arrows open the list too, with or without Alt, as Enter and Space do.
  private onFieldKeydown(event: KeyboardEvent): void {
    if (this.open || this.isDisabled || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) {
      return
    }
    event.preventDefault()
    this.open = true
  }

  // The slotted search shows once the popover has drawn its panel, and takes the focus once it
  // has drawn its own input.
  private async focusSearch(): Promise<void> {
    await this.renderRoot.querySelector<LintjePopover>('lintje-popover')?.updateComplete
    const search = this.renderRoot.querySelector<LintjeTextInput>(
      '.lintje-multiselect__search-input',
    )
    await search?.updateComplete
    if (!this.open || !search || holdsFocus(search)) return
    search.focus({ preventScroll: true })
  }

  /**
   * Shows the chips that fit whole, at least one, and counts the others. Only the first chip and
   * the count take part in the field's own width: more would push a column open and then all fit.
   * Written straight onto the chips: a render asked for here would draw the element twice.
   */
  private fit(): void {
    const shown = this.renderRoot.querySelector<HTMLElement>('.lintje-multiselect__shown')
    if (!shown) return
    shown.classList.remove('is-whole')
    shown.style.width = ''
    const more = shown.querySelector<HTMLElement>('.lintje-multiselect__more')
    const count = more?.querySelector<HTMLElement>('.lintje-multiselect__overflow')
    const tip = this.tip
    if (!more || !count || !tip) return
    const chips = [...shown.querySelectorAll<HTMLElement>('.lintje-multiselect__chip')]
    const show = (fitting: number): void =>
      chips.forEach((chip, index) => (chip.hidden = index >= fitting))
    // From the style, as the gap is: a `scale` around the field changes a rectangle, not these.
    const widthOf = (element: HTMLElement): number => parseFloat(getComputedStyle(element).width)

    show(1)
    more.hidden = false
    // The widest the count can get.
    count.textContent = `+${chips.length}`
    const room = widthOf(shown) + 0.5

    show(chips.length)
    shown.classList.add('is-whole')
    const gap = parseFloat(getComputedStyle(shown).columnGap) || 0
    const countRoom = gap + widthOf(more)
    const first = widthOf(chips[0]!)
    let end = first
    let fitting = 1
    let measured = 1
    // Stops at the end of the line: the chips after it need no measuring.
    while (measured < chips.length && end <= room) {
      if (end + countRoom <= room) fitting = measured
      end += gap + widthOf(chips[measured]!)
      measured += 1
    }
    if (end <= room) fitting = chips.length
    const behind = chips.length - fitting
    show(fitting)
    // The only chip may shorten; with more, the field keeps the width it has with one.
    shown.classList.toggle('is-whole', fitting > 1)
    if (fitting > 1) shown.style.width = `${first + countRoom}px`
    more.hidden = behind === 0
    count.textContent = behind ? `+${behind}` : ''
    // Silent while the list is open, so one Escape closes the list.
    tip.text = behind && !this.open ? tipText(this.labels.slice(fitting)) : ''
  }

  /** The chosen values in words; one without its option shows as itself. */
  private get labels(): string[] {
    const options = this.options ?? []
    return (this.value ?? []).map((value) => {
      const option = options.find((item) => item.value === value)
      return option ? optionLabel(option) : value
    })
  }

  // The count stands inside the button and never has the focus: the field's keyboard focus opens
  // its tooltip.
  private readonly onFieldFocus = (event: FocusEvent): void => {
    const field = event.currentTarget as HTMLElement
    if (event.type === 'focus' && field.matches(':focus-visible')) this.tip?.showUnder(field)
    else this.tip?.hide()
  }

  private choose(next: string[]): void {
    this.news = `${next.length} geselecteerd`
    this.announce(next)
  }

  private readonly onSearch = (event: Event): void => {
    this.search((event.currentTarget as LintjeTextInput).value)
  }

  private search(query: string): void {
    if (query === this.query) return
    this.query = query
    const needle = query.trim().toLowerCase()
    const count = (this.options ?? []).filter((option) =>
      optionLabel(option).toLowerCase().includes(needle),
    ).length
    this.news = !needle ? '' : count ? resultsText(count) : noResultsText(query)
  }

  /** The field's value in words, for its name: the chips alone say only those that fit. */
  private valueText(labels: string[]): string {
    return labels.length
      ? `${labels.length} geselecteerd: ${labels.join(', ')}`
      : 'niets geselecteerd'
  }

  // Select-all ticks and unticks the options only: a chosen value outside them stays chosen.
  private chooseAll(checked: boolean): void {
    const selected = this.value ?? []
    const values = (this.options ?? []).map((option) => option.value)
    this.choose(
      checked
        ? [...selected, ...values.filter((value) => !selected.includes(value))]
        : selected.filter((value) => !values.includes(value)),
    )
  }

  private toggleOption(value: string): void {
    const selected = this.value ?? []
    this.choose(
      selected.includes(value) ? selected.filter((item) => item !== value) : [...selected, value],
    )
  }

  private checkbox(
    label: string,
    checked: boolean,
    indeterminate: boolean,
    onChange: (checked: boolean) => void,
    option?: FilterOption,
    count?: number,
  ): TemplateResult {
    return html`<lintje-checkbox
      class="lintje-multiselect__option"
      label=${label}
      .count=${count}
      hint=${option?.description ?? nothing}
      icon=${option?.icon ?? nothing}
      ?checked=${checked}
      ?indeterminate=${indeterminate && !checked}
      @lintje-change=${(event: CustomEvent<{ value: boolean }>) => onChange(event.detail.value)}
    ></lintje-checkbox>`
  }

  protected override render(): TemplateResult {
    const options = this.options ?? []
    const selected = this.value ?? []
    const query = this.query.trim().toLowerCase()
    const visible = options.filter((option) => optionLabel(option).toLowerCase().includes(query))
    // Counted over the options: a chosen value outside them ticks nothing.
    const chosen = options.filter((option) => selected.includes(option.value)).length
    const allSelected = options.length > 0 && chosen === options.length
    const indeterminate = chosen > 0 && !allSelected

    const labels = this.labels
    const counts = selected.length > 1 && !this.summary

    const searchLabel = this.label ? `Zoek in ${this.label.toLocaleLowerCase('nl')}` : 'Zoeken'

    return html`<div class="lintje-field lintje-multiselect">
      ${this.renderLabel()}
      ${this.renderMessages()}
      <button
        type="button"
        class=${classMap({
          'lintje-multiselect__field': true,
          'is-error': Boolean(this.error),
        })}
        aria-expanded=${this.open}
        aria-haspopup="dialog"
        aria-controls=${this.open ? POPUP_ID : nothing}
        aria-labelledby=${[this.labelId, SHOWN_ID, ...(counts ? [COUNT_ID] : []), VALUE_ID].join(' ')}
        aria-describedby=${this.describedBy}
        aria-invalid=${this.error ? 'true' : nothing}
        ?disabled=${this.isDisabled}
        title=${labels.length ? labels.join(', ') : nothing}
        @click=${() => {
          if (this.open) void this.close()
          else this.open = true
        }}
        @keydown=${this.onFieldKeydown}
        @focus=${this.onFieldFocus}
        @blur=${this.onFieldFocus}
      >
        <span id=${VALUE_ID} class="visually-hidden">${this.valueText(labels)}</span>
        <!-- What the button shows is part of its name, so a voice command can use it (WCAG 2.5.3). -->
        <span id=${SHOWN_ID} class="lintje-multiselect__shown">${
          this.summary
            ? html`<span class="lintje-multiselect__summary">${this.summary}</span>`
            : nothing
        }
        ${
          selected.length === 0 && !this.summary
            ? html`<span class="lintje-multiselect__placeholder">${this.placeholder}</span>`
            : nothing
        }
        ${(this.summary ? [] : selected).map(
          (value, index) => html`<span
            class="lintje-multiselect__chip"
          >
            <span class="lintje-multiselect__chip-label">${labels[index]}</span>
            <!-- Mouse shortcut. No button and no role: chips sit inside the trigger button, and
                 a button inside a button is invalid HTML and not focusable. For keyboard and
                 screen reader users, removing goes through the options panel. -->
            ${
              this.isDisabled
                ? nothing
                : html`<span
                    aria-hidden="true"
                    class="lintje-multiselect__chip-remove"
                    @click=${(event: Event) => {
                      event.stopPropagation()
                      this.toggleOption(value)
                    }}
                    >${renderIcon('functioneel-kruis', { size: 12 })}</span
                  >`
            }
          </span>`,
        )}
        <!-- The script writes the count and its tooltip. Hidden, with the count named by its id: an
             open tooltip would change the button's name. The empty title keeps the field's away. -->
        ${
          counts
            ? html`<span class="lintje-multiselect__more" aria-hidden="true" title="" hidden
                >${nameTip('', html`<span id=${COUNT_ID} class="lintje-multiselect__overflow"></span>`)}</span
              >`
            : nothing
        }</span
        >
        <span class="lintje-multiselect__box" aria-hidden="true"
          >${renderIcon('functioneel-delta-omlaag', {
            size: 16,
            rotate: this.open ? 180 : undefined,
          })}</span
        >
      </button>

      <!-- The whole element opens it: a press or the focus on its label, hint or reset link is
           not outside. -->
      <lintje-popover
        match-width
        .opener=${this}
        ?open=${this.open}
        @lintje-close=${this.onPopoverClose}
      >
      ${
        this.open
          ? html`<div
              id=${POPUP_ID}
              class="lintje-multiselect__popover"
              role="dialog"
              aria-label=${this.label || this.placeholder}
            >
              <!-- The field's clear (its cross, Escape) sends nothing for text it never
                   committed: its value is read after a key and a press too. -->
              <div class="lintje-multiselect__search">
                <lintje-text-input
                  class="lintje-multiselect__search-input"
                  hide-label
                  type="search"
                  clearable
                  label=${searchLabel}
                  placeholder=${searchLabel}
                  .value=${this.query}
                  @input=${this.onSearch}
                  @keyup=${this.onSearch}
                  @click=${this.onSearch}
                  @lintje-change=${this.onSearch}
                ></lintje-text-input>
              </div>
              <div class="lintje-multiselect__list">
                ${
                  options.length
                    ? this.checkbox(
                        'Alles selecteren',
                        allSelected,
                        indeterminate,
                        (checked) => this.chooseAll(checked),
                        undefined,
                        options.length,
                      )
                    : nothing
                }
                ${visible.map((option) =>
                  this.checkbox(
                    optionLabel(option),
                    selected.includes(option.value),
                    false,
                    () => this.toggleOption(option.value),
                    option,
                  ),
                )}
                ${
                  visible.length === 0
                    ? html`<p class="lintje-multiselect__no-results">
                      ${query ? noResultsText(this.query) : 'Geen waarden om te kiezen.'}
                    </p>`
                    : nothing
                }
              </div>
              <div class="lintje-multiselect__footer">
                <button type="button" class="lintje-multiselect__clear" @click=${() => this.choose([])}>
                  Wissen
                </button>
                <span>${selected.length} geselecteerd</span>
              </div>
            </div>`
          : nothing
      }
      </lintje-popover>
      <span class="visually-hidden" role="status">${this.news}</span>
      ${this.renderFoot()}
    </div>`
  }
}

define('lintje-multiselect', LintjeMultiselect)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-multiselect': LintjeMultiselect
  }
}
