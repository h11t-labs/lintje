/**
 * `<lintje-time-input>` — a time of day, `HH:MM` on a 24-hour clock, typed or picked from a list.
 *
 * The element reads typed text on leaving the field or Enter, checks it and shows a message in
 * place of the hint; a host's `error` wins. Enter then submits the form around it; refused
 * text holds the form back until it is fixed or erased. A typed time between two in the list stays as typed.
 * It knows no day or time zone. Tab out of the element closes the list.
 *
 * Events: `lintje-change` `{ value: string | null }` (`HH:MM`), `lintje-values-change`
 * `{ [name]: value }` (with a `name`), `lintje-reset` (the reset link was pressed).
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
import { standsIn } from '../../../core/focus'
import { shadowCss } from '../../../core/styles'
import { iconStyles, renderIcon } from '../../../icons/render'
import { LintjeInputElement } from '../shared/input'
import { nameTip } from '../../shared/name-tip'
import '../../overlays/popover/popover'
import inputCss from '../shared/input.css?inline'
import timeInputCss from './time-input.css?inline'
import {
  addMinutes,
  clampTime,
  isTime,
  nowRounded,
  parseTime,
  timeAtOrAfter,
  timesBetween,
} from './time-format'

export class LintjeTimeInput extends LintjeInputElement {
  static override styles = [iconStyles, shadowCss(inputCss), shadowCss(timeInputCss)]

  static override properties: PropertyDeclarations = {
    // Set again, even to the same time, a value drops a refusal: a reset, or the host's answer.
    value: { type: String, hasChanged: () => true },
    min: { type: String },
    max: { type: String },
    step: { type: Number },
    placeholder: { type: String },
    readonly: { type: Boolean, reflect: true },
    stacked: { type: Boolean, reflect: true },
    open: { type: Boolean, reflect: true },
    text: { state: true },
    focusTime: { state: true },
  }

  /** Selected time in `HH:mm` format; `null` leaves the field empty. */
  value: string | null = null
  /** The earliest time, `HH:MM`; the list starts here, else at 00:00. */
  declare min?: string
  /** The latest time, `HH:MM`; the list ends at the last time at or before it, else 23:59. */
  declare max?: string
  /** The minutes between the times in the list, and that PageUp and PageDown move in the field. */
  step: number = 15
  /** Prompt shown when the time field is empty. */
  placeholder: string = ''
  /** Shown, focusable and posted, but not to be changed: the list does not open. */
  readonly: boolean = false
  /** Gives the field full width and touch height, as in a filter sheet. */
  stacked: boolean = false
  /** Whether the list is open. Reflected, so a sheet can leave Escape to it. */
  open: boolean = false

  override hint: string | undefined = 'uu:mm'

  protected text: string = ''
  /** The time the keys stand on in the list. */
  protected focusTime: string = ''

  private get message(): string {
    return this.error || this.shownRefusal
  }

  protected override get footMessage(): string {
    return this.message
  }

  // A read-only field cannot be filled, so it never holds the form back, as natively.
  protected override get missing(): boolean {
    return super.missing && !this.readonly
  }

  protected override announce(value: unknown, url: unknown = value): void {
    if (this.readonly) return
    super.announce(value, url)
  }

  private get times(): string[] {
    return timesBetween(this.min, this.max, this.step)
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed)
    // Closed, not only hidden: switched on again, the field does not reopen it unasked.
    if (this.open && (this.isDisabled || this.readonly)) {
      this.leavePanel(this.renderRoot.querySelector('lintje-popover'))
      this.open = false
    }
    if (changed.has('value')) {
      this.text = isTime(this.value) ? this.value : ''
      this.refuse('')
    }
  }

  private outOfBounds(time: string): string {
    if (isTime(this.min) && time < this.min) return `Kies een tijd op of na ${this.min}`
    if (isTime(this.max) && time > this.max) return `Kies een tijd op of voor ${this.max}`
    return ''
  }

  private choose(time: string | null): void {
    this.refuse('')
    this.text = time ?? ''
    if (time === this.value) {
      // Nothing changed, but the typed text, another spelling of it, still stands there.
      this.requestUpdate()
      return
    }
    this.value = time
    this.commit(time)
  }

  private onChange(event: Event): void {
    if (this.readonly) return
    this.read((event.target as HTMLInputElement).value)
  }

  private problemOf(text: string): string {
    const parsed = parseTime(text)
    if (parsed.kind === 'empty') return ''
    if (parsed.kind === 'invalid') return 'Vul een tijd in als uu:mm'
    return this.outOfBounds(parsed.time)
  }

  private read(text: string): void {
    const problem = this.problemOf(text)
    if (problem) {
      this.text = text
      this.refuse(problem)
      return
    }
    const parsed = parseTime(text)
    this.choose(parsed.kind === 'ok' ? parsed.time : null)
  }

  private onKeydown(event: KeyboardEvent): void {
    if (this.readonly) return
    this.submitOnEnter(event, () => {
      this.read((event.target as HTMLInputElement).value)
      return !this.refusal
    })
    if (event.altKey && event.key === 'ArrowDown') {
      event.preventDefault()
      this.openList()
      return
    }
    const steps: Record<string, number> = {
      ArrowUp: 1,
      ArrowDown: -1,
      PageUp: this.step,
      PageDown: -this.step,
    }
    const count = steps[event.key]
    if (count === undefined) return
    event.preventDefault()
    const typed = parseTime((event.target as HTMLInputElement).value)
    const base = typed.kind === 'ok' ? typed.time : this.value
    // From an empty field the first key picks the time it is now, rounded to `step`.
    const next = base === null ? nowRounded(this.step) : addMinutes(base, count)
    this.choose(clampTime(next, this.min, this.max))
  }

  /* --- The list ----------------------------------------------------------- */

  private openList(): void {
    if (this.isDisabled || this.readonly) return
    const times = this.times
    if (!times.length) return
    this.focusTime = timeAtOrAfter(times, this.value ?? nowRounded(this.step))
    this.open = true
    void this.focusOption('center')
  }

  private toggle(): void {
    if (this.open) this.open = false
    else this.openList()
  }

  /** On opening the time stands mid-list, so earlier and later are both in view. */
  private async focusOption(block: ScrollLogicalPosition = 'nearest'): Promise<void> {
    await this.updateComplete
    const option = this.renderRoot.querySelector<HTMLElement>(
      '.lintje-time-input__option[tabindex="0"]',
    )
    option?.focus({ preventScroll: true })
    option?.scrollIntoView?.({ block })
  }

  private onPopoverClose(event: CustomEvent<{ reason: string }>): void {
    event.stopPropagation()
    this.open = false
    if (event.detail?.reason === 'escape') {
      this.renderRoot.querySelector<HTMLElement>('.lintje-time-input__toggle')?.focus()
    }
  }

  // Only a focus that lands elsewhere closes. A press on the list that takes no focus (its
  // padding) blurs to nothing, or to a focusable box around the element.
  private onFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget as Node | null
    if (!this.open || !next || this.renderRoot.contains(next) || standsIn(this, next)) return
    this.open = false
  }

  private pick(time: string): void {
    this.choose(time)
    this.open = false
    this.renderRoot.querySelector<HTMLInputElement>('.lintje-time-input__control')?.focus()
  }

  private onListKeydown(event: KeyboardEvent): void {
    const times = this.times
    // PageUp and PageDown move an hour, whatever the step.
    const hour = Math.max(1, Math.round(60 / this.step))
    const moves: Record<string, number> = {
      ArrowDown: 1,
      ArrowUp: -1,
      PageDown: hour,
      PageUp: -hour,
      Home: -times.length,
      End: times.length,
    }
    const move = moves[event.key]
    if (move === undefined) return
    event.preventDefault()
    const index = times.indexOf(this.focusTime)
    const next = Math.min(times.length - 1, Math.max(0, index + move))
    this.focusTime = times[next]!
    void this.focusOption()
  }

  // The edge around the list stands outside the scroller, so it stays where a press lands on
  // nothing once the list has scrolled to the chosen time. `tabindex="-1"`: Firefox makes a
  // scroller a tab stop of its own, and Shift+Tab from a time would land on it.
  private renderList(): TemplateResult {
    return html`<div class="lintje-time-input__panel"><div
      id="lintje-time-input-list"
      class="lintje-time-input__list"
      role="listbox"
      tabindex="-1"
      aria-label="Tijden"
      @keydown=${this.onListKeydown}
    >
      ${this.times.map(
        (time) => html`<button
          type="button"
          role="option"
          class=${classMap({ 'lintje-time-input__option': true, 'focus-inset': true, 'is-selected': time === this.value })}
          tabindex=${time === this.focusTime ? '0' : '-1'}
          aria-selected=${time === this.value ? 'true' : 'false'}
          @click=${() => this.pick(time)}
        >
          ${time}
        </button>`,
      )}
    </div></div>`
  }

  protected override render(): TemplateResult {
    const message = this.message
    return html`<div class="lintje-field" @focusout=${this.onFocusOut}>
      ${this.renderLabel(this.controlId)}
      ${this.renderMessages()}
      <div class="lintje-time-input">
        <input
          type="text"
          id=${this.controlId}
          inputmode="numeric"
          autocomplete="off"
          class=${classMap({
            'lintje-time-input__control': true,
            'lintje-field__box': true,
            'lintje-field__control': true,
            'is-error': Boolean(message),
            'is-readonly': this.readonly,
          })}
          .value=${live(this.text)}
          placeholder=${this.placeholder || nothing}
          aria-labelledby=${this.labelId}
          aria-describedby=${this.describedBy}
          aria-invalid=${message ? 'true' : nothing}
          aria-required=${this.required ? 'true' : nothing}
          ?readonly=${this.readonly}
          ?disabled=${this.isDisabled}
          @input=${(event: Event) => {
            if (!this.readonly)
              this.holdRefusal(this.problemOf((event.target as HTMLInputElement).value))
          }}
          @change=${this.onChange}
          @keydown=${this.onKeydown}
        />
        ${nameTip(
          // Quiet while its own layer is open.
          this.open ? '' : 'Tijden openen',
          html`<button
          type="button"
          class="lintje-time-input__toggle lintje-field__toggle"
          aria-label="Tijden openen"
          aria-haspopup="listbox"
          aria-expanded=${this.open ? 'true' : 'false'}
          aria-controls=${this.open ? 'lintje-time-input-list' : nothing}
          ?disabled=${this.isDisabled || this.readonly}
          @click=${this.toggle}
        >
          ${renderIcon('functioneel-klok', { size: 16 })}
        </button>`,
          { className: 'lintje-field__toggle-tip' },
        )}
      </div>
      <lintje-popover
        ?open=${this.open && !this.isDisabled && !this.readonly}
        match-width
        @lintje-close=${this.onPopoverClose}
      >
        ${this.open ? this.renderList() : nothing}
      </lintje-popover>
      ${this.renderFoot()}
    </div>`
  }
}

define('lintje-time-input', LintjeTimeInput)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-time-input': LintjeTimeInput
  }
}
