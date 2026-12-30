/**
 * `<lintje-date-range>` — the date range picker: a field and a popover with a calendar, presets
 * and "Wissen"/"Toepassen".
 *
 * The calendar is the shared month grid in a `lintje-popover`, as in the date input. Escape closes
 * only the popover; it and "Toepassen" give the focus back to the field. Tab out of the element
 * closes the popover.
 *
 * Events: `lintje-change` `{ value: { from, to } }` in dd-mm-yyyy until 1.0.0, ISO from then;
 * `lintje-values-change` `{ [name]: value }` (with a `name`) and the form send ISO already.
 * `lintje-reset` (the reset link was pressed).
 *
 * `range` (dd-mm-yyyy) and `maxDate` (a Date) are the old names of `value` and `max`; they work
 * until 1.0.0.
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
import { holdsFocus, standsIn } from '../../../core/focus'
import { shadowCss } from '../../../core/styles'
import { iconStyles, renderIcon } from '../../../icons/render'
import { LintjeInputElement } from '../shared/input'
import '../../actions/button/button'
import '../../overlays/popover/popover'
import inputCss from '../shared/input.css?inline'
import monthGridCss from '../../shared/month-grid.css?inline'
import {
  addMonths,
  formatDate as formatIso,
  isIso,
  parseDate,
  startOfMonth,
  todayIso,
} from '../../shared/date-format'
import { focusGridDay, renderMonthGrid, renderMonthHead } from '../../shared/month-grid'
import pickerCss from './date-range.css?inline'

function addDays(date: Date, days: number): Date {
  const result = new Date(date)
  result.setDate(result.getDate() + days)
  return result
}

function monday(date: Date): Date {
  return addDays(date, -((date.getDay() + 6) % 7))
}

/**
 * Each preset as its first and last day. "Afgelopen n dagen" runs back from today; the calendar
 * periods run past today while they last, and `presetRange` cuts them at the data's last day.
 */
export const PRESETS: readonly (readonly [string, (today: Date) => readonly [Date, Date]])[] = [
  ['Vandaag', (today) => [today, today]],
  ['Gisteren', (today) => [addDays(today, -1), addDays(today, -1)]],
  ['Afgelopen 7 dagen', (today) => [addDays(today, -6), today]],
  ['Afgelopen 30 dagen', (today) => [addDays(today, -29), today]],
  ['Deze week', (today) => [monday(today), addDays(monday(today), 6)]],
  ['Vorige week', (today) => [addDays(monday(today), -7), addDays(monday(today), -1)]],
  [
    'Deze maand',
    (today) => [
      new Date(today.getFullYear(), today.getMonth(), 1),
      new Date(today.getFullYear(), today.getMonth() + 1, 0),
    ],
  ],
  ['Kwartaal', (today) => [addDays(today, -89), today]],
]

/** The range a preset stands for; no day of it lies after `maxDate`. */
export function presetRange(name: string, today: Date, maxDate?: Date): DateRange | null {
  const preset = PRESETS.find(([label]) => label === name)
  if (!preset) return null
  const [start, end] = preset[1](today)
  const within = (day: Date): string => formatDate(maxDate && day > maxDate ? maxDate : day)
  return { from: within(start), to: within(end) }
}

export interface DateRange {
  from: string | null
  to: string | null
}

/** dd-mm-yyyy, the local day of `date`. */
export function formatDate(date: Date): string {
  return formatIso(todayIso(date))
}

/** dd-mm-yyyy to yyyy-mm-dd; `null` for none or for what is no day. */
function iso(value: string | null): string | null {
  const parsed = value ? parseDate(value) : null
  return parsed?.kind === 'ok' ? parsed.iso : null
}

/** yyyy-mm-dd to a local `Date`, as the presets count. */
function dateOf(day: string): Date {
  const [year, month, date] = day.split('-').map(Number)
  return new Date(year, month - 1, date)
}

/** A day as yyyy-mm-dd, given in ISO or as dd-mm-yyyy. */
function asIso(day: string | null): string | null {
  return isIso(day) ? day : iso(day)
}

/** A day as dd-mm-yyyy, as the field shows it, given in ISO or as dd-mm-yyyy. */
function asPicker(day: string | null): string | null {
  return isIso(day) ? formatIso(day) : day
}

/** The local `Date` of a dd-mm-yyyy day. */
function dayOf(value: string | null): Date | null {
  const day = iso(value)
  return day ? dateOf(day) : null
}

/** What a day cell adds to its name: its part in the range. */
function rangePart(start: boolean, end: boolean, inside: boolean): string {
  if (start && end) return 'begin- en einddatum'
  if (start) return 'begindatum'
  if (end) return 'einddatum'
  return inside ? 'in periode' : ''
}

export class LintjeDateRange extends LintjeInputElement {
  static override styles = [
    iconStyles,
    shadowCss(monthGridCss),
    shadowCss(pickerCss),
    shadowCss(inputCss),
  ]

  static override properties: PropertyDeclarations = {
    accessibleName: { type: String, attribute: 'accessible-name' },
    bold: { type: Boolean },
    stacked: { type: Boolean, reflect: true },
    open: { type: Boolean, reflect: true },
    value: { attribute: false },
    range: { attribute: false },
    min: { type: String },
    max: { type: String },
    today: { type: String },
    maxDate: { attribute: false },
    draft: { state: true },
    month: { state: true },
    focusDay: { state: true },
  }

  /**
   * Names the field inside, which `aria-label` on the host would not; the name ends in the
   * chosen range.
   */
  accessibleName: string = ''
  /**
   * @deprecated Draws nothing: a value off its default carries the label's accent and the dot.
   * Accepted until 1.0.0.
   */
  bold: boolean = false
  /** Gives the field full width and touch height, as in a filter sheet. */
  stacked: boolean = false
  /** Whether the calendar is open; set it to open it, and the element sets it as the reader toggles. */
  open: boolean = false
  /**
   * The chosen days, `{ from, to }`, ISO (`yyyy-mm-dd`). A `dd-mm-yyyy` day is still read until
   * 1.0.0, as `lintje-change` still sends that.
   */
  value: DateRange = { from: null, to: null }
  /** Earlier days are grayed out, ISO. */
  declare min?: string
  /** Later days are grayed out, ISO; a preset ends there. */
  declare max?: string
  /** The day marked as today, ISO; defaults to the real one. A `Date` works until 1.0.0. */
  declare today?: string | Date
  /** @deprecated The old name of `max`, as a `Date`; it works until 1.0.0. */
  declare maxDate?: Date

  /** @deprecated The old name of `value`, in `dd-mm-yyyy`; it works until 1.0.0. */
  get range(): DateRange {
    return this.shownRange
  }
  set range(next: DateRange | undefined) {
    this.value = next ?? { from: null, to: null }
  }

  /** The chosen days as the field shows them: dd-mm-yyyy. */
  private get shownRange(): DateRange {
    return { from: asPicker(this.value.from), to: asPicker(this.value.to) }
  }

  /** A form gets the days as the URL does: ISO. */
  protected override get postedValue(): unknown {
    return { from: asIso(this.value.from), to: asIso(this.value.to) }
  }

  draft: DateRange = { from: null, to: null }
  declare month?: Date
  /** The day cell that holds the grid's one tab stop, yyyy-mm-dd; `''` until a key or a click. */
  protected focusDay: string = ''

  /** Closes the popover; the focus it held goes back to the field instead of to the page. */
  private async close(): Promise<void> {
    const popover = this.renderRoot.querySelector('lintje-popover')
    const had = popover !== null && holdsFocus(popover)
    this.open = false
    await this.updateComplete
    if (had) this.renderRoot.querySelector<HTMLElement>('.lintje-date-range__field')?.focus()
  }

  // An outside press or focus only closes; Escape also gives the focus back to the field.
  private onPopoverClose(event: CustomEvent<{ reason: string }>): void {
    event.stopPropagation()
    if (event.detail?.reason === 'escape') void this.close()
    else this.open = false
  }

  // Only a focus that lands elsewhere closes. A press on the popover that takes no focus (its
  // padding, the month heading) blurs to nothing, or to a focusable box around the element, such
  // as the shell's main region: neither is elsewhere. The popover closes on a press outside.
  private onFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget as Node | null
    if (!this.open || !next || this.renderRoot.contains(next) || standsIn(this, next)) return
    this.open = false
  }

  // A field turned off closes its popover; its button is off too, so the focus goes past it.
  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed)
    // Opened by the reader or by the host's `open`: it starts at the chosen period.
    if (changed.has('open') && this.open) {
      const shown = this.shownRange
      this.draft = { ...shown }
      this.month = dayOf(shown.from) ?? this.day
      this.focusDay = ''
    }
    if (this.open && this.isDisabled) {
      this.leavePanel(this.renderRoot.querySelector('lintje-popover'))
      this.open = false
    }
  }

  private get day(): Date {
    if (this.today instanceof Date) return this.today
    return isIso(this.today) ? dateOf(this.today) : new Date()
  }

  /** The last day to choose, yyyy-mm-dd; `max` wins over the old `maxDate`. */
  private get last(): string | null {
    if (isIso(this.max)) return this.max
    return this.maxDate ? todayIso(this.maxDate) : null
  }

  /** The first day to choose, yyyy-mm-dd. */
  private get first(): string | null {
    return isIso(this.min) ? this.min : null
  }

  private toggle(): void {
    this.open = !this.open
  }

  // The arrows open the calendar too, with or without Alt, as Enter and Space do.
  private onFieldKeydown(event: KeyboardEvent): void {
    if (this.open || this.isDisabled || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) {
      return
    }
    event.preventDefault()
    this.toggle()
  }

  private select(day: string): void {
    const from = iso(this.draft.from)
    const text = formatIso(day)
    if (!from || iso(this.draft.to)) this.draft = { from: text, to: null }
    else if (day < from) this.draft = { from: text, to: formatIso(from) }
    else this.draft = { from: this.draft.from, to: text }
  }

  private applyPreset(name: string): void {
    const last = this.last
    const first = this.first
    const range = presetRange(name, this.day, last ? dateOf(last) : undefined)
    if (!range) return
    const from = iso(range.from)
    if (first && from && from < first) range.from = formatIso(first)
    const to = iso(range.to)
    if (first && to && to < first) range.to = formatIso(first)
    this.draft = range
    this.month = dayOf(range.from) ?? this.day
    this.focusDay = ''
  }

  private pick(day: string): void {
    this.focusDay = day
    this.select(day)
  }

  /** Moves the tab stop; the month follows it. */
  private moveTo(day: string): void {
    this.focusDay = day
    this.month = dateOf(startOfMonth(day))
    void this.focusCell()
  }

  private shiftMonth(month: Date, count: number, focus: string): void {
    this.month = new Date(month.getFullYear(), month.getMonth() + count, 1)
    this.focusDay = addMonths(focus, count)
  }

  private async focusCell(): Promise<void> {
    await this.updateComplete
    focusGridDay(this.renderRoot)
  }

  private apply(): void {
    if (this.isDisabled) return
    const chosen = { from: iso(this.draft.from), to: iso(this.draft.to) }
    this.value = chosen
    // `lintje-change` speaks dd-mm-yyyy; `lintje-values-change` (the URL) ISO.
    this.announce({ ...this.draft }, chosen)
    void this.close()
  }

  protected override render(): TemplateResult {
    const today = todayIso(this.day)
    const shownRange = this.shownRange
    const month = this.month ?? dayOf(shownRange.from) ?? this.day
    const shown = todayIso(month).slice(0, 7)
    const from = iso(this.draft.from)
    const to = iso(this.draft.to)
    const last = this.last
    const first = this.first
    const focus =
      [this.focusDay, from, today].find((day) => day && day.startsWith(shown)) ?? `${shown}-01`

    const fieldName = this.accessibleName || this.labelText
    const chosen = Boolean(shownRange.from && shownRange.to)
    const rangeLabel = chosen ? `${shownRange.from} – ${shownRange.to}` : 'dd-mm-jjjj – dd-mm-jjjj'
    const days =
      from && to ? Math.round((dateOf(to).getTime() - dateOf(from).getTime()) / 86_400_000) + 1 : 0
    // "Wissen" empties the draft: over a chosen range that is a change to apply.
    const applicable = days > 0 || (chosen && !this.draft.from && !this.draft.to)

    return html`<div class="lintje-field lintje-date-range" @focusout=${this.onFocusOut}>
      ${this.label ? this.renderLabel() : nothing}
      ${this.renderMessages()}
      <button
        type="button"
        aria-label=${fieldName ? `${fieldName}, ${chosen ? rangeLabel : 'geen periode gekozen'}` : nothing}
        class=${classMap({
          'lintje-date-range__field': true,
          'is-filled': Boolean(shownRange.from),
          'is-error': Boolean(this.error),
        })}
        aria-expanded=${this.open}
        aria-haspopup="dialog"
        aria-controls=${this.open ? 'lintje-date-range-calendar' : nothing}
        aria-describedby=${this.describedBy}
        aria-invalid=${this.error ? 'true' : nothing}
        ?disabled=${this.isDisabled}
        @click=${this.toggle}
        @keydown=${this.onFieldKeydown}
      >
        <span>${rangeLabel}</span>
        ${renderIcon('functioneel-kalender', { size: 16, className: 'lintje-date-range__icon' })}
      </button>

      <lintje-popover
        id="lintje-date-range-calendar"
        ?open=${this.open}
        panel-role="dialog"
        label=${fieldName || 'Periode'}
        @lintje-close=${this.onPopoverClose}
      >
        ${
          this.open
            ? html`<div class="lintje-month-panel">
                  ${renderMonthHead(focus, (count) => this.shiftMonth(month, count, focus))}
                  ${renderMonthGrid({
                    focus,
                    today,
                    multiselectable: true,
                    day: (day) => {
                      const start = day === from
                      const end = day === to
                      const inRange = from !== null && to !== null && day > from && day < to
                      return {
                        selected: start || end,
                        inRange,
                        blocked: (last !== null && day > last) || (first !== null && day < first),
                        note: rangePart(start, end, inRange),
                      }
                    },
                    onPick: (day) => this.pick(day),
                    onMove: (day) => this.moveTo(day),
                  })}
                </div>

                <div class="lintje-date-range__presets">
                  ${PRESETS.map(
                    ([name]) => html`<button
                      type="button"
                      class="lintje-date-range__preset"
                      @click=${() => this.applyPreset(name)}
                    >
                      ${name}
                    </button>`,
                  )}
                </div>

                <div class="lintje-date-range__footer">
                  <span aria-live="polite"
                    >${
                      days > 0
                        ? `${this.draft.from} – ${this.draft.to} · ${days} ${days === 1 ? 'dag' : 'dagen'}`
                        : 'Kies een begin- en einddatum'
                    }</span
                  >
                  <div class="lintje-date-range__actions">
                    <lintje-button
                      variant="tertiary"
                      size="compact"
                      @click=${() => {
                        this.draft = { from: null, to: null }
                      }}
                      >Wissen</lintje-button
                    >
                    <lintje-button
                      variant="primary"
                      size="compact"
                      ?disabled=${!applicable}
                      @click=${this.apply}
                      >Toepassen</lintje-button
                    >
                  </div>
                </div>`
            : nothing
        }
      </lintje-popover>
      ${this.renderFoot()}
    </div>`
  }
}

define('lintje-date-range', LintjeDateRange)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-date-range': LintjeDateRange
  }
}
