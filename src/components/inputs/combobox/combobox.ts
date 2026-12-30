/**
 * `<lintje-combobox>` — search while typing and choose one value.
 *
 * Typing narrows `options` itself, unless `remote`; the element never fetches. Text that matches
 * no option is never a value, and emptying the field commits `null`. Escape closes and restores
 * the previous value.
 *
 * Events: `lintje-change` `{ value: string | null }`, `lintje-values-change` `{ [name]: value }`
 * (with a `name`), `lintje-reset` (the reset link was pressed), `lintje-search` `{ query }` (with
 * `remote`, after typing stops).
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
import { define } from '../../../core/element'
import { shadowCss } from '../../../core/styles'
import { iconDraws, iconStyles, renderIcon } from '../../../icons/render'
import '../../overlays/popover/popover'
import '../../feedback/spinner/spinner'
import { MISSING_CHOICE, LintjeInputElement } from '../shared/input'
import inputCss from '../shared/input.css?inline'
import { Debounce } from '../../shared/debounce'
import { resultsText, splitMatch } from '../../shared/search-text'
import type { FilterOption } from '../../../types'
import comboboxCss from './combobox.css?inline'
import { answerEscape, isFreshEscape } from '../../../core/escape'

export function filterOptions(options: FilterOption[], query: string): FilterOption[] {
  const needle = query.trim().toLowerCase()
  if (!needle) return options
  return options.filter((option) => option.label.toLowerCase().includes(needle))
}

const LIST_ID = 'lintje-combobox-list'
const optionId = (index: number): string => `lintje-combobox-option-${index}`

export class LintjeCombobox extends LintjeInputElement {
  protected override get missingText(): string {
    return MISSING_CHOICE
  }

  static override styles = [iconStyles, shadowCss(inputCss), shadowCss(comboboxCss)]

  static override properties: PropertyDeclarations = {
    value: { type: String },
    options: { attribute: false },
    placeholder: { type: String },
    remote: { type: Boolean },
    loadingLabel: { type: String, attribute: 'loading-label' },
    emptyLabel: { type: String, attribute: 'empty-label' },
    stacked: { type: Boolean, reflect: true },
    open: { type: Boolean, reflect: true },
    text: { state: true },
    active: { state: true },
    loading: { state: true },
  }

  /** Selected option value; `null` means nothing is selected. */
  value: string | null = null
  /** Choices supplied by the host, each with a value and label. */
  declare options?: FilterOption[]
  /** Prompt shown in the empty search field. */
  placeholder: string = ''
  /**
   * The host searches: `lintje-search` goes out after typing stops, and a busy row shows until
   * the host sets new `options`.
   */
  remote: boolean = false
  /** Message announced while options load; defaults to `Opties ophalen`. */
  loadingLabel: string = 'Opties ophalen'
  /** Message prefix before the unmatched query; defaults to `Geen resultaten voor`. */
  emptyLabel: string = 'Geen resultaten voor'
  /** Gives the field full width and touch height, as in a filter sheet. */
  stacked: boolean = false
  /** Whether the list is open; set it to open it, and the element sets it as the reader toggles. */
  open: boolean = false
  protected text: string | null = null
  protected active: number = -1
  protected loading: boolean = false

  /** The chosen option as last seen: a remote search replaces `options` while the value stands. */
  private remembered?: FilterOption
  private readonly typing = new Debounce(this)

  private get visible(): FilterOption[] {
    const options = this.options ?? []
    return this.remote ? options : filterOptions(options, this.text ?? '')
  }

  private get chosenOption(): FilterOption | undefined {
    const option = (this.options ?? []).find((item) => item.value === this.value)
    return option ?? (this.remembered?.value === this.value ? this.remembered : undefined)
  }

  private get chosenText(): string {
    return this.chosenOption?.label ?? this.value ?? ''
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed)
    if (changed.has('options') && this.remote && this.loading) {
      this.loading = false
      // The answer starts at its first row, as a list the element filters itself.
      if (this.open && !this.emptied && this.visible.length) this.active = 0
    }
    if (this.isDisabled) this.open = false
    this.remembered = this.chosenOption ?? this.remembered
    const count = this.visible.length
    if (this.active >= count) this.active = count - 1
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed)
    if (!(changed as Map<string, unknown>).has('active') || this.active < 0) return
    const row = this.renderRoot.querySelector<HTMLElement>(`#${optionId(this.active)}`)
    row?.scrollIntoView?.({ block: 'nearest' })
  }

  private choose(option: FilterOption): void {
    this.typing.cancel()
    this.value = option.value
    this.remembered = option
    this.text = null
    this.open = false
    this.active = -1
    this.loading = false
    this.commit(option.value)
  }

  private restore(): void {
    this.typing.cancel()
    this.text = null
    this.open = false
    this.active = -1
    this.loading = false
  }

  private onInput(event: Event): void {
    this.text = (event.target as HTMLInputElement).value
    this.open = true
    if (this.remote) {
      const query = this.text
      this.loading = true
      this.typing.schedule(() => this.emit('lintje-search', { query }))
    }
    // An emptied field stands for no choice: Tab or Enter then takes none from the list.
    this.active = !this.emptied && this.visible.length ? 0 : -1
  }

  /** The reader wiped the text, which on leaving or Enter wipes the choice. */
  private get emptied(): boolean {
    return this.text !== null && this.text.trim() === ''
  }

  private commitEmptied(): void {
    if (!this.emptied || this.value === null) return
    this.typing.cancel()
    this.value = null
    this.commit(null)
  }

  private onKeydown(event: KeyboardEvent): void {
    const count = this.visible.length
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        if (!this.open) {
          this.open = true
          const chosen = this.visible.findIndex((option) => option.value === this.value)
          this.active = chosen >= 0 ? chosen : count ? 0 : -1
        } else {
          this.active = Math.min(this.active + 1, count - 1)
        }
        return
      case 'ArrowUp':
        if (!this.open) return
        event.preventDefault()
        this.active = Math.max(this.active - 1, 0)
        return
      case 'Home':
      case 'End':
        if (!this.open || !count) return
        event.preventDefault()
        this.active = event.key === 'Home' ? 0 : count - 1
        return
      case 'Enter':
      case 'Tab':
        if (event.key === 'Enter' && this.open && this.emptied && this.active < 0) {
          event.preventDefault()
          this.commitEmptied()
          this.restore()
          return
        }
        if (!this.open || this.loading || this.active < 0) return
        if (event.key === 'Enter') event.preventDefault()
        this.choose(this.visible[this.active])
        return
      case 'Escape':
        if (this.text === null || !isFreshEscape(event)) return
        answerEscape(event)
        this.restore()
        return
    }
  }

  private onBlur(): void {
    this.commitEmptied()
    this.restore()
  }

  private onPopoverClose(event: CustomEvent<{ reason: string }>): void {
    event.stopPropagation()
    this.restore()
  }

  private renderOption(option: FilterOption, index: number): TemplateResult {
    const parts = splitMatch(option.label, this.text ?? '')
    const chosen = option.value === this.value
    const label = parts
      ? html`${parts[0]}<strong class="lintje-combobox__match">${parts[1]}</strong>${parts[2]}`
      : option.label
    return html`<li
      id=${optionId(index)}
      class=${classMap({
        'lintje-combobox__option': true,
        'has-icon': Boolean(option.icon),
        'is-active': index === this.active,
        'is-selected': chosen,
      })}
      role="option"
      aria-selected=${chosen ? 'true' : 'false'}
      @click=${() => this.choose(option)}
    >
      ${
        option.icon
          ? html`<span class="lintje-combobox__icon">${renderIcon(option.icon, { size: 16 })}</span
              ><span class="lintje-combobox__label">${label}</span>`
          : label
      }
    </li>`
  }

  private renderList(): TemplateResult | typeof nothing {
    if (!this.open) return nothing
    if (this.loading) {
      return html`<div class="lintje-combobox__status">
        <lintje-spinner label=${this.loadingLabel}></lintje-spinner>
      </div>`
    }
    const visible = this.visible
    if (!visible.length) {
      return html`<p class="lintje-combobox__empty">${this.emptyLabel} “${this.text ?? ''}”</p>`
    }
    return html`<ul
      id=${LIST_ID}
      class="lintje-combobox__list"
      role="listbox"
      tabindex="-1"
      aria-labelledby=${this.labelId}
    >
      ${visible.map((option, index) => this.renderOption(option, index))}
    </ul>`
  }

  protected override render(): TemplateResult {
    const open = this.open && !this.isDisabled
    const listed = open && !this.loading && this.visible.length > 0
    const count = open && !this.loading ? resultsText(this.visible.length) : ''
    // Typed text is a search, not a choice yet, so it carries no icon.
    const icon = this.text === null ? this.chosenOption?.icon : undefined
    return html`<div class="lintje-field">
      ${this.renderLabel(this.controlId)}
      ${this.renderMessages()}
      <div class="lintje-combobox">
        <input
          type="text"
          id=${this.controlId}
          class=${classMap({
            'lintje-combobox__control': true,
            'has-icon': iconDraws(icon),
            'is-error': Boolean(this.error),
          })}
          .value=${live(this.text ?? this.chosenText)}
          placeholder=${this.placeholder || nothing}
          autocomplete="off"
          role="combobox"
          aria-expanded=${open ? 'true' : 'false'}
          aria-controls=${listed ? LIST_ID : nothing}
          aria-autocomplete="list"
          aria-activedescendant=${listed && this.active >= 0 ? optionId(this.active) : nothing}
          aria-labelledby=${this.labelId}
          aria-describedby=${this.describedBy}
          aria-invalid=${this.error ? 'true' : nothing}
          aria-required=${this.required ? 'true' : nothing}
          ?disabled=${this.isDisabled}
          @input=${this.onInput}
          @keydown=${this.onKeydown}
          @blur=${this.onBlur}
          @click=${() => {
            if (!this.isDisabled) this.open = true
          }}
        />
        <span class="lintje-combobox__box" aria-hidden="true"
          >${renderIcon('functioneel-delta-omlaag', {
            size: 16,
            rotate: open ? 180 : undefined,
          })}</span
        >
        ${
          icon
            ? html`<span class="lintje-combobox__icon lintje-combobox__icon--chosen" aria-hidden="true"
                >${renderIcon(icon, { size: 16 })}</span
              >`
            : nothing
        }
      </div>
      <!-- A press in the list, on an option or beside one, keeps the focus in the field. -->
      <lintje-popover
        match-width
        ?open=${open}
        @lintje-close=${this.onPopoverClose}
        @mousedown=${(event: MouseEvent) => event.preventDefault()}
      >
        ${this.renderList()}
      </lintje-popover>
      <span class="visually-hidden" role="status">${count}</span>
      ${this.renderFoot()}
    </div>`
  }
}

define('lintje-combobox', LintjeCombobox)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-combobox': LintjeCombobox
  }
}
