/**
 * `<lintje-number-input>` — a −/+ stepper around a centred value, or with `no-stepper` a value on
 * the left, as in a text field, between an optional fixed text (`prefix`) and `unit`.
 *
 * It commits on `change`; a press on − or + commits at once and says the new value, since the
 * focus stays on the step. At `min` or `max` the step stays focusable but does nothing. A typed
 * number outside them is refused with a message in place of the hint, and holds the form back
 * until it is fixed or erased; a host's `error` wins.
 *
 * Events: `lintje-change` `{ value: number | null }`, `lintje-values-change` `{ [name]: value }`
 * (with a `name`), `lintje-reset` (the reset link was pressed).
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
import { formatNumber } from '../../../core/format'
import { shadowCss } from '../../../core/styles'
import { iconStyles, renderIcon } from '../../../icons/render'
import { addonDescribedBy, renderAddon } from '../shared/addon'
import { LiveMessage } from '../../shared/live-message'
import { nameTip } from '../../shared/name-tip'
import { LintjeFormInputElement } from '../shared/input'
import inputCss from '../shared/input.css?inline'
import numberInputCss from './number-input.css?inline'

export class LintjeNumberInput extends LintjeFormInputElement {
  static override styles = [iconStyles, shadowCss(inputCss), shadowCss(numberInputCss)]

  static override properties: PropertyDeclarations = {
    // Set again, even to the same number, a value drops a refusal: a reset, or the host's answer.
    value: { type: Number, hasChanged: () => true },
    min: { type: Number },
    max: { type: Number },
    step: { type: Number },
    prefix: { type: String },
    unit: { type: String },
    stepper: { type: Boolean },
    noStepper: { type: Boolean, attribute: 'no-stepper' },
    stacked: { type: Boolean, reflect: true },
  }

  /** `null` is an empty field; a host writes no parameter for it. */
  value: number | null = null
  /** Lowest valid value; unset leaves the lower bound open. */
  declare min?: number
  /** Highest valid value; unset leaves the upper bound open. */
  declare max?: number
  /** Amount added or subtracted by the stepper buttons; defaults to `1`. */
  step: number = 1
  /** The fixed text before the value, e.g. "€", which describes the field; only without the stepper. */
  override prefix: string | null = null
  /** The unit on the right, e.g. "min", which describes the field; only without the stepper. */
  declare unit?: string
  /** @deprecated Use `no-stepper`; until 1.0.0, `.stepper=${false}` still removes the buttons. */
  stepper: boolean = true
  /** Without the −/+ buttons: a fixed text (`prefix`, `unit`) may stand around the value. */
  noStepper: boolean = false
  /** Gives the field full width and touch height, as in a filter sheet. */
  stacked: boolean = false
  readonly #live = new LiveMessage(this)

  get #stepped(): boolean {
    return this.stepper && !this.noStepper
  }

  protected get formValue(): string {
    return this.value === null ? '' : String(this.value)
  }

  private get message(): string {
    return this.error || this.shownRefusal
  }

  protected override get footMessage(): string {
    return this.message
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed)
    if (!changed.has('value')) return
    this.refuse('')
    // The binding writes only a value that differs from the last; a refused number stays typed.
    const control = this.nativeControl
    if (control) control.value = this.formValue
  }

  private outOfBounds(next: number): string {
    if (this.min !== undefined && next < this.min)
      return `Vul een getal in van ${decimal(this.min)} of meer`
    if (this.max !== undefined && next > this.max)
      return `Vul een getal in van ${decimal(this.max)} of minder`
    return ''
  }

  private get atMin(): boolean {
    return this.min !== undefined && this.value !== null && this.value <= this.min
  }

  private get atMax(): boolean {
    return this.max !== undefined && this.value !== null && this.value >= this.max
  }

  private nudge(by: number): void {
    if (this.readonly || this.isDisabled) return
    const from = this.value ?? this.min ?? 0
    let next = this.value === null ? from : from + by
    if (this.min !== undefined) next = Math.max(this.min, next)
    if (this.max !== undefined) next = Math.min(this.max, next)
    // Steps of .1 would otherwise commit 0.30000000000000004.
    next = Math.round(next * 1e6) / 1e6
    if (next === this.value) return
    this.value = next
    // Before the commit: a number typed and refused earlier would hold back the form.
    this.refuse('')
    this.commit(next)
    this.#live.say(String(next))
  }

  private problemOf({ value: raw, validity }: HTMLInputElement): string {
    // Text the browser cannot read, "5e", also reads as '': refused, not taken for empty.
    if (validity.badInput) return 'Vul een getal in'
    return raw === '' ? '' : this.outOfBounds(Number(raw))
  }

  /** `false` when it refused the typed number. */
  private change(event: Event): boolean {
    if (this.readonly) return false
    const input = event.target as HTMLInputElement
    const raw = input.value
    const problem = this.problemOf(input)
    this.refuse(problem)
    if (problem) return false
    const next = raw === '' ? null : Number(raw)
    if (next === this.value) return true
    this.value = next
    this.commit(this.value)
    return true
  }

  private stepButton(direction: -1 | 1): TemplateResult {
    const down = direction === -1
    const limit = !this.isDisabled && (down ? this.atMin : this.atMax)
    const name = down ? 'Verlagen' : 'Verhogen'
    return nameTip(
      name,
      html`<button
      type="button"
      class=${classMap({
        'lintje-number-input__step': true,
        [`lintje-number-input__step--${down ? 'down' : 'up'}`]: true,
        'is-disabled': limit,
      })}
      aria-label=${name}
      ?disabled=${this.isDisabled}
      aria-disabled=${(this.readonly && !this.isDisabled) || limit ? 'true' : nothing}
      @click=${() => this.nudge(direction * this.step)}
    >
      ${renderIcon(down ? 'functioneel-minus' : 'functioneel-plus', { size: 16 })}
    </button>`,
      { className: 'lintje-number-input__tip' },
    )
  }

  protected override render(): TemplateResult {
    const prefix = this.#stepped ? undefined : this.prefix
    const unit = this.#stepped ? undefined : this.unit
    const addon = { readonly: this.readonly, disabled: this.isDisabled }
    return html`<div class="lintje-field">
      ${this.renderLabel(this.controlId)}
      ${this.renderMessages()}
      <div
        class=${classMap({
          'lintje-number-input': true,
          'lintje-number-input--stepper': this.#stepped,
          'is-error': Boolean(this.message),
          'is-readonly': this.readonly,
          'is-disabled': this.isDisabled,
        })}
      >
        ${this.#stepped ? this.stepButton(-1) : nothing}
        ${renderAddon('prefix', prefix, addon)}
        <input
          type="number"
          id=${this.controlId}
          class="lintje-number-input__control"
          .value=${this.value === null ? '' : String(this.value)}
          min=${this.min ?? nothing}
          max=${this.max ?? nothing}
          step=${this.step}
          autocomplete=${this.autocomplete || nothing}
          aria-labelledby=${this.labelId}
          aria-describedby=${addonDescribedBy(Boolean(prefix), Boolean(unit), this.describedBy)}
          aria-invalid=${this.message ? 'true' : nothing}
          aria-required=${this.required ? 'true' : nothing}
          ?required=${this.required}
          ?readonly=${this.readonly}
          ?disabled=${this.isDisabled}
          @input=${(event: Event) => {
            if (!this.readonly) this.holdRefusal(this.problemOf(event.target as HTMLInputElement))
          }}
          @change=${this.change}
          @keydown=${(event: KeyboardEvent) => this.submitOnEnter(event, () => this.change(event))}
        />
        ${renderAddon('suffix', unit, addon)}
        ${this.#stepped ? this.stepButton(1) : nothing}
      </div>
      ${this.renderFoot()}
      <span class="visually-hidden" role="status">${this.#live.text}</span>
    </div>`
  }
}

/** A bound as a reader writes it: a decimal comma, and as many decimals as it has. */
function decimal(value: number): string {
  return formatNumber(value, String(value).split('.')[1]?.length ?? 0)
}

define('lintje-number-input', LintjeNumberInput)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-number-input': LintjeNumberInput
  }
}
