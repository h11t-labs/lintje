/**
 * `<lintje-date-stepper>` — the day a page shows: a day back, the date as a button that opens the
 * calendar, a day on.
 *
 * The host holds `value`: a step or a pick shows at once and asks with `lintje-date-change`.
 * Without a `value` the day is today. At `min` or `max` the arrow stays in the tab order but
 * does nothing. Below 768 px the date is abbreviated; its name stays the full date. The way
 * back to today is the link under the calendar. A calendar day knows no time zone.
 *
 * Events: `lintje-date-change` `{ value: string }` (the ISO day).
 */
import {
  html,
  nothing,
  type PropertyDeclarations,
  type PropertyValues,
  type TemplateResult,
} from 'lit'
import { classMap } from 'lit/directives/class-map.js'
import { LintjeElement, define } from '../../../core/element'
import { standsIn } from '../../../core/focus'
import { MediaController } from '../../../core/media'
import { shadowCss } from '../../../core/styles'
import { iconStyles, renderIcon } from '../../../icons/render'
import '../../overlays/popover/popover'
import buttonCss from '../button/button.css?inline'
import { BUTTON_ICON_SIZE } from '../shared/button-icon'
import monthGridCss from '../../shared/month-grid.css?inline'
import dateStepperCss from './date-stepper.css?inline'
import {
  addDays,
  addMonths,
  clampDay,
  dayLabel,
  isIso,
  shownDayLabel,
  todayIso,
} from '../../shared/date-format'
import { LiveMessage } from '../../shared/live-message'
import { nameTip } from '../../shared/name-tip'
import { focusGridDay, renderMonthGrid, renderMonthHead } from '../../shared/month-grid'

export class LintjeDateStepper extends LintjeElement {
  static override styles = [
    iconStyles,
    shadowCss(buttonCss),
    shadowCss(monthGridCss),
    shadowCss(dateStepperCss),
  ]

  static override properties: PropertyDeclarations = {
    value: { type: String },
    min: { type: String },
    max: { type: String },
    today: { type: String },
    label: { type: String },
    open: { type: Boolean, reflect: true },
    focusDay: { state: true },
  }

  /** The day shown, ISO (`2026-10-03`). */
  declare value?: string
  /** The first day to go to, ISO. */
  declare min?: string
  /** The last day to go to, ISO: today, for a page that has no tomorrow yet. */
  declare max?: string
  /** The day that counts as today, ISO. Defaults to the real one. */
  declare today?: string
  /** What the three controls are together, for a screen reader. */
  label: string = 'Dag'
  /** Whether the calendar is open. Reflected, so a sheet can leave Escape to it. */
  open: boolean = false

  protected focusDay: string = ''

  readonly #mobile = new MediaController(this)
  readonly #live = new LiveMessage(this)

  private get todayDay(): string {
    return isIso(this.today) ? this.today : todayIso()
  }

  // Held inside the bounds: from a day past them, neither arrow could step.
  private get day(): string {
    return clampDay(isIso(this.value) ? this.value : this.todayDay, this.min, this.max)
  }

  // An open calendar follows the day: one the host opened, or a day the host set meanwhile.
  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed)
    const opened = changed.has('open') && this.open && !this.focusDay
    if (opened || (this.open && changed.has('value'))) this.focusDay = this.day
    if (changed.has('open') && !this.open) this.focusDay = ''
  }

  private allows(day: string): boolean {
    return !(isIso(this.min) && day < this.min) && !(isIso(this.max) && day > this.max)
  }

  // A day the bounds held back is not the host's day yet: choosing it still tells the host.
  private go(day: string): void {
    const held = isIso(this.value) && this.value !== this.day
    if ((day === this.day && !held) || !this.allows(day)) return
    this.value = day
    this.emit('lintje-date-change', { value: day })
  }

  // The arrow keeps the focus, so the new day is said: the date button changed out of earshot.
  private step(count: number): void {
    const day = addDays(this.day, count)
    if (!this.allows(day)) return
    this.go(day)
    this.#live.say(shownDayLabel(day, this.todayDay))
  }

  private get dateButton(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>('.lintje-date-stepper__date')
  }

  // The date, not the first arrow `delegatesFocus` would land on.
  override focus(options?: FocusOptions): void {
    this.dateButton?.focus(options)
  }

  private toggle(): void {
    if (this.open) {
      this.open = false
      return
    }
    this.focusDay = this.day
    this.open = true
    void this.focusCell()
  }

  private async focusCell(): Promise<void> {
    await this.updateComplete
    focusGridDay(this.renderRoot)
  }

  private pick(day: string): void {
    this.go(day)
    this.open = false
    this.dateButton?.focus()
  }

  private onPopoverClose(event: CustomEvent<{ reason: string }>): void {
    event.stopPropagation()
    this.open = false
    if (event.detail?.reason === 'escape') this.dateButton?.focus()
  }

  // Only a focus that lands elsewhere closes, a step beside the date too: a press on the
  // calendar's padding blurs to nothing.
  private onFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget as Node | null
    const picker = event.currentTarget as HTMLElement
    if (!this.open || !next || picker.contains(next) || standsIn(this, next)) return
    this.open = false
  }

  private renderStep(count: -1 | 1): TemplateResult {
    const available = this.allows(addDays(this.day, count))
    const name = count < 0 ? 'Vorige dag' : 'Volgende dag'
    return nameTip(
      name,
      html`<button
      type="button"
      class=${classMap({ 'lintje-date-stepper__step': true, 'is-disabled': !available })}
      aria-label=${name}
      aria-disabled=${available ? nothing : 'true'}
      @click=${() => this.step(count)}
    >
      ${renderIcon('functioneel-delta-rechts', {
        size: 16,
        flip: count < 0 ? 'horizontal' : undefined,
      })}
    </button>`,
    )
  }

  private renderCalendar(): TemplateResult {
    const today = this.todayDay
    const focus = this.focusDay || this.day
    return html`<div class="lintje-month-panel">
      ${renderMonthHead(focus, (count) => {
        this.focusDay = addMonths(focus, count)
      })}
      ${renderMonthGrid({
        focus,
        today,
        day: (day) => ({ selected: day === this.day, blocked: !this.allows(day) }),
        onPick: (day) => this.pick(day),
        onMove: (day) => {
          this.focusDay = day
          void this.focusCell()
        },
      })}
      ${
        this.day !== today && this.allows(today)
          ? html`<div class="lintje-date-stepper__foot">
            <button
              type="button"
              class="lintje-button lintje-button--link"
              @click=${() => this.pick(today)}
            >
              Naar vandaag
            </button>
          </div>`
          : nothing
      }
    </div>`
  }

  protected override render(): TemplateResult {
    const today = this.todayDay
    const short = this.#mobile.matches
    return html`<div
      class="lintje-date-stepper"
      role="group"
      aria-label=${this.label}
    >
      ${this.renderStep(-1)}
      <span class="lintje-date-stepper__picker" @focusout=${this.onFocusOut}>
        <button
          type="button"
          class="lintje-date-stepper__date"
          aria-haspopup="dialog"
          aria-expanded=${this.open ? 'true' : 'false'}
          aria-controls=${this.open ? 'lintje-date-stepper-calendar' : nothing}
          @click=${this.toggle}
        >
          ${renderIcon('functioneel-kalender', {
            size: BUTTON_ICON_SIZE,
            className: 'lintje-date-stepper__icon',
          })}
          <span class="lintje-date-stepper__text" aria-hidden=${short ? 'true' : nothing}
            >${shownDayLabel(this.day, today, short)}</span
          >
          ${
            short
              ? html`<span class="visually-hidden">${shownDayLabel(this.day, today)}</span>`
              : nothing
          }
          ${renderIcon('functioneel-delta-omlaag', {
            size: BUTTON_ICON_SIZE,
            rotate: this.open ? 180 : undefined,
          })}
        </button>
        <lintje-popover
          id="lintje-date-stepper-calendar"
          ?open=${this.open}
          panel-role="dialog"
          label=${`Kalender, ${dayLabel(this.day)}`}
          @lintje-close=${this.onPopoverClose}
        >
          ${this.open ? this.renderCalendar() : nothing}
        </lintje-popover>
      </span>
      ${this.renderStep(1)}
      <span class="visually-hidden" role="status">${this.#live.text}</span>
    </div>`
  }
}

define('lintje-date-stepper', LintjeDateStepper)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-date-stepper': LintjeDateStepper
  }
}
