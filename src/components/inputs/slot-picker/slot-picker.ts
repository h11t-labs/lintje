/**
 * `<lintje-slot-picker>` — a time for an appointment: days side by side, each with its times as
 * options.
 *
 * The days are the host's: it sends the ones it offers, and pages them itself. One radio group
 * spans every day, so Tab stops once. A full time stays, disabled, with the word "Vol" beside it.
 *
 * Events: `lintje-change` `{ value: string }` (the chosen time's `value`), `lintje-values-change`
 * `{ [name]: value }` (with a `name`), `lintje-reset` (the reset link was pressed).
 */
import { html, nothing, type PropertyDeclarations, type TemplateResult } from 'lit'
import { classMap } from 'lit/directives/class-map.js'
import { define } from '../../../core/element'
import { shadowCss } from '../../../core/styles'
import { iconStyles } from '../../../icons/render'
import { MISSING_CHOICE, LintjeInputElement } from '../shared/input'
import { dayLabel, shortDayLabel } from '../../shared/date-format'
import inputCss from '../shared/input.css?inline'
import slotPickerCss from './slot-picker.css?inline'

export interface TimeSlot {
  /** The `value` of `lintje-change`: an id, or an ISO date-time. */
  value: string
  /** The time as the reader sees it: "09:30". */
  label: string
  /** Taken: drawn disabled, with "Vol" beside the time. */
  full?: boolean
}

export interface SlotDay {
  /** The day as ISO (`2026-10-12`); the heading and each time's name come from it. */
  date: string
  /** In the order they are drawn; `[]` says "Geen tijden". */
  slots: TimeSlot[]
}

export class LintjeSlotPicker extends LintjeInputElement {
  protected override get missingText(): string {
    return MISSING_CHOICE
  }

  static override styles = [iconStyles, shadowCss(inputCss), shadowCss(slotPickerCss)]

  static override properties: PropertyDeclarations = {
    value: { type: String },
    days: { attribute: false },
  }

  /**
   * The chosen time's `value`; `''` while nothing is chosen. A value that names a `full` time
   * counts as no value: no time is checked, and a form (native or `lintje-form`) takes it as empty.
   */
  value: string = ''
  /** Days in display order, each with its time slots and their availability. */
  declare days?: SlotDay[]

  private choose(value: string): void {
    this.value = value
    this.commit(value)
  }

  protected override render(): TemplateResult {
    const days = this.days ?? []
    return html`<div
      class="lintje-field"
      role="radiogroup"
      aria-labelledby=${this.labelId}
      aria-describedby=${this.describedBy}
      aria-invalid=${this.error ? 'true' : nothing}
      aria-required=${this.required ? 'true' : nothing}
    >
      ${this.renderLabel()}
      ${this.renderMessages()}
      ${
        days.length
          ? html`<div class="lintje-slot-picker">${days.map((day) => this.renderDay(day))}</div>`
          : html`<p class="lintje-slot-picker__none">Geen tijden beschikbaar</p>`
      }
      ${this.renderFoot()}
    </div>`
  }

  // The heading is hidden from a screen reader: every time's name already says its day.
  private renderDay(day: SlotDay): TemplateResult {
    return html`<div class="lintje-slot-picker__day">
      <p class="lintje-slot-picker__heading" aria-hidden="true">${shortDayLabel(day.date)}</p>
      ${
        day.slots.length
          ? day.slots.map((slot) => this.renderSlot(day, slot))
          : html`<p class="lintje-slot-picker__none">
              <span class="visually-hidden">${dayLabel(day.date)}: </span>Geen tijden
            </p>`
      }
    </div>`
  }

  private renderSlot(day: SlotDay, slot: TimeSlot): TemplateResult {
    const chosen = !slot.full && slot.value === this.value
    const disabled = this.isDisabled || Boolean(slot.full)
    return html`<label
      class=${classMap({
        'lintje-slot-picker__slot': true,
        'is-selected': chosen,
        'is-disabled': disabled,
      })}
    >
      <input
        type="radio"
        class="lintje-choice__input"
        name=${this.name || 'lintje-slot-picker'}
        value=${slot.value}
        .checked=${chosen}
        ?disabled=${disabled}
        @change=${() => this.choose(slot.value)}
      />
      <span class="visually-hidden">${dayLabel(day.date)}, </span>
      <span class="lintje-slot-picker__time">${slot.label}</span>
      ${slot.full ? html`<span class="lintje-slot-picker__full">Vol</span>` : nothing}
    </label>`
  }
}

define('lintje-slot-picker', LintjeSlotPicker)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-slot-picker': LintjeSlotPicker
  }
}
