/**
 * `<lintje-slot-picker>` — a time for an appointment: days side by side, each with its times as
 * options.
 *
 * The days are the host's: it sends the ones it offers, and pages them itself. One radio group
 * spans every day, so Tab stops once. A full time stays, disabled, with the word "Vol" beside it.
 * Below 768 px one day shows at a time, chosen in a row of days above it, each with its free
 * times under its name; the day of the chosen time, else the first with a free time.
 *
 * Events: `lintje-change` `{ value: string }` (the chosen time's `value`), `lintje-values-change`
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
import { define } from '../../../core/element'
import { shadowCss } from '../../../core/styles'
import { iconStyles } from '../../../icons/render'
import { MISSING_CHOICE, LintjeInputElement } from '../shared/input'
import { MediaController } from '../../../core/media'
import { WEEKDAYS, dayLabel, partsOf, shortDayLabel, weekdayOf } from '../../shared/date-format'
import '../segmented/segmented'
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
    shownDay: { state: true },
  }

  /**
   * The chosen time's `value`; `''` while nothing is chosen. A value that names a `full` time
   * counts as no value: no time is checked, and a form (native or `lintje-form`) takes it as empty.
   */
  value: string = ''
  /** Days in display order, each with its time slots and their availability. */
  declare days?: SlotDay[]
  /** On a phone: the day the reader picked in the row of days. */
  protected shownDay = ''

  readonly #mobile = new MediaController(this)

  /** The day a phone shows: the picked one, the chosen time's, the first with a free time. */
  get #day(): SlotDay | undefined {
    const days = this.days ?? []
    const free = (day: SlotDay): boolean => day.slots.some((slot) => !slot.full)
    const chosen = days.find((day) => day.slots.some((slot) => slot.value === this.value))
    return days.find((day) => day.date === this.shownDay) ?? chosen ?? days.find(free) ?? days[0]
  }

  /** A chosen time wins from the day picked before it, also when the host chose it. */
  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed)
    if (changed.has('value') && this.value) this.shownDay = ''
  }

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
        !days.length
          ? html`<p class="lintje-slot-picker__none">Geen tijden beschikbaar</p>`
          : this.#mobile.matches && days.length > 1
            ? this.renderOneDay(days)
            : html`<div class="lintje-slot-picker">${days.map((day) => this.renderDay(day))}</div>`
      }
      ${this.renderFoot()}
    </div>`
  }

  // The row names each day short, with its free times under it; the times carry the full day.
  private renderOneDay(days: SlotDay[]): TemplateResult {
    const shown = this.#day!
    const options = days.map((day) => {
      const free = day.slots.filter((slot) => !slot.full).length
      return {
        value: day.date,
        label: `${WEEKDAYS[weekdayOf(day.date)]} ${partsOf(day.date)![2]}`,
        sub: free ? `${free} vrij` : 'geen',
      }
    })
    return html`<div class="lintje-slot-picker lintje-slot-picker--one">
      <lintje-segmented
        class="lintje-slot-picker__days"
        label="Dag"
        hide-label
        .options=${options}
        .value=${shown.date}
        ?disabled=${this.isDisabled}
        @lintje-change=${(event: CustomEvent<{ value: string }>) => {
          event.stopPropagation()
          this.shownDay = event.detail.value
        }}
      ></lintje-segmented>
      ${this.renderDay(shown)}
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
