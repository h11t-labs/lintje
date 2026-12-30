/**
 * `<lintje-repeater>` — a group of fields that repeats.
 *
 * The host writes the rows and owns the list; the repeater asks, numbers and names the rows, and
 * bounds them by `min` and `max`. It keeps no values and draws no undo toast. After an add the
 * focus goes to the new row's first field, after a remove to the remove button of the row above,
 * else the add button. `disabled` also turns off every field in the rows, and hands back what
 * each had when it comes on again.
 *
 * Events: `lintje-row-add` `{ count: number }` (the rows there are, so the index the new row
 * gets), `lintje-row-remove` `{ index: number }` (the row's index, from the row).
 */
import {
  html,
  nothing,
  type PropertyDeclarations,
  type PropertyValues,
  type TemplateResult,
} from 'lit'
import { LintjeElement, define } from '../../../core/element'
import { shadowCss } from '../../../core/styles'
import '../../actions/button/button'
import '../../actions/icon-button/icon-button'
import { PropertyHold, disableableControls } from '../../shared/controls'
import { LiveMessage } from '../../shared/live-message'
import repeaterCss from './repeater.css?inline'
import repeaterRowCss from './repeater-row.css?inline'

const FOCUSABLE = 'input, select, textarea, button, [contenteditable="true"], [tabindex]'

/** The first focusable control inside an element, through the shadow roots on the way. */
export function firstFocusable(root: Element): HTMLElement | null {
  const candidate = root as HTMLElement
  if (
    candidate.matches(FOCUSABLE) &&
    !candidate.matches(':disabled') &&
    candidate.getAttribute('tabindex') !== '-1'
  ) {
    return candidate
  }
  // Light children first: in a row the slotted fields come before the row's own remove button.
  for (const child of [...root.children, ...(root.shadowRoot?.children ?? [])]) {
    const found = firstFocusable(child)
    if (found) return found
  }
  return null
}

/**
 * `<lintje-repeater-row>` — one row of a `lintje-repeater`, which numbers and names it.
 *
 * Events: `lintje-row-remove` `{ index: number }` (the row's index).
 */
export class LintjeRepeaterRow extends LintjeElement {
  static override styles = shadowCss(repeaterRowCss)

  static override properties: PropertyDeclarations = {
    index: { type: Number, reflect: true },
    label: { type: String },
    removable: { type: Boolean },
    disabled: { type: Boolean, reflect: true },
  }

  // The repeater sets these three.
  /** Zero-based row position set by the repeater and returned in `lintje-row-remove`. */
  index: number = 0
  /** Row name set by the repeater; also names the group and its remove button. */
  label: string = ''
  /** Set by the repeater: false while the rows are at `min`. */
  removable: boolean = true
  /** Disables the row's remove button while the repeater is disabled. */
  disabled: boolean = false

  focusRemove(): void {
    const button = this.renderRoot.querySelector('lintje-icon-button')
    const inner = button?.shadowRoot?.querySelector<HTMLElement>('button') ?? button
    inner?.focus()
  }

  private requestRemove(): void {
    if (!this.removable || this.disabled) return
    this.emit('lintje-row-remove', { index: this.index })
  }

  protected override render(): TemplateResult {
    // A group named after the row, so a reader hears which row a field belongs to.
    return html`<div class="lintje-repeater-row" role="group" aria-label=${this.label || nothing}>
      <div class="lintje-repeater-row__fields"><slot></slot></div>
      <lintje-icon-button
        class="lintje-repeater-row__remove"
        icon="functioneel-verwijderen"
        variant="outlined"
        label=${`${this.label || 'Rij'} verwijderen`}
        ?disabled=${!this.removable || this.disabled}
        @click=${this.requestRemove}
      ></lintje-icon-button>
    </div>`
  }
}

export class LintjeRepeater extends LintjeElement {
  static override styles = shadowCss(repeaterCss)

  static override properties: PropertyDeclarations = {
    heading: { type: String },
    legend: { type: String },
    itemLabel: { type: String, attribute: 'item-label' },
    addLabel: { type: String, attribute: 'add-label' },
    min: { type: Number },
    max: { type: Number },
    disabled: { type: Boolean, reflect: true },
    count: { state: true },
  }

  /** What the group is, "Betrokkenen": the `<legend>` over its rows. */
  heading: string = ''
  /** @deprecated The old name of `heading`; it works until 1.0.0. */
  declare legend?: string
  /** What one row is, "Betrokkene": it names the rows and their remove buttons. */
  itemLabel: string = ''
  /** The add button's text. Default: "<item-label> toevoegen", or "Rij toevoegen". */
  declare addLabel?: string
  /** Minimum number of rows the reader may leave; defaults to `0`. */
  min: number = 0
  /** Row limit for adding new rows; unset allows any number. */
  declare max?: number
  /** Disables the fields in all rows and the add and remove buttons. */
  disabled: boolean = false

  protected count: number = 0
  readonly #spoken = new LiveMessage(this)
  readonly #disabled = new PropertyHold('disabled')
  // A control that joins inside a row changes no slot. It is taken after every other section has handed back
  // what left it, so a control moved from one disabled section to another stays off.
  readonly #joined = new MutationObserver((records) => {
    this.#disabled.releaseOutside(this)
    if (!this.disabled || !records.some((record) => record.addedNodes.length)) return
    queueMicrotask(() => this.isConnected && this.#hold())
  })

  /** The reader's last request, so focus can follow once the host has answered. */
  private pending: { kind: 'add' } | { kind: 'remove'; index: number } | null = null

  private readonly onRowRemove = (event: Event): void => {
    const { index } = (event as CustomEvent<{ index: number }>).detail
    this.pending = { kind: 'remove', index }
  }

  override connectedCallback(): void {
    super.connectedCallback()
    this.addEventListener('lintje-row-remove', this.onRowRemove)
    this.#joined.observe(this, { childList: true, subtree: true })
    // Moved on the page: the disconnect let the fields go.
    if (this.hasUpdated && this.disabled) this.#hold()
  }

  override disconnectedCallback(): void {
    this.removeEventListener('lintje-row-remove', this.onRowRemove)
    this.#joined.disconnect()
    this.#disabled.release()
    super.disconnectedCallback()
  }

  // As `lintje-form-section`: a `<fieldset disabled>` in a shadow root disables nothing slotted.
  // Only fields that are on: one already off, by itself or by a section that holds this repeater
  // too, is not ours to hand back. The rows are left out: `sync` sets their `disabled`.
  #hold(): void {
    if (!this.disabled) return this.#disabled.release()
    const fields = disableableControls(this).filter(
      (node) => !(node instanceof LintjeRepeaterRow) && !(node as { disabled?: boolean }).disabled,
    )
    this.#disabled.apply(fields, true)
  }

  private name(index: number): string {
    return `${this.itemLabel || 'Rij'} ${index + 1}`
  }

  private get rows(): Element[] {
    const slot = this.renderRoot.querySelector('slot')
    return slot ? slot.assignedElements() : [...this.children]
  }

  private get atMax(): boolean {
    return this.max != null && this.count >= this.max
  }

  private sync(): void {
    const rows = this.rows
    const before = this.count
    this.count = rows.length
    rows.forEach((row, index) => {
      if (!(row instanceof LintjeRepeaterRow)) return
      row.index = index
      row.label = this.name(index)
      row.removable = rows.length > this.min
      row.disabled = this.disabled
    })
    if (this.disabled) this.#hold()

    const pending = this.pending
    if (pending?.kind === 'add' && rows.length > before) {
      this.pending = null
      this.#spoken.say(`${this.name(rows.length - 1)} toegevoegd`)
      const row = rows[rows.length - 1]
      void this.afterRows(row).then(() => firstFocusable(row)?.focus())
    } else if (pending?.kind === 'remove' && rows.length < before) {
      this.pending = null
      this.#spoken.say(`${this.name(pending.index)} verwijderd`)
      const above = rows[Math.max(0, pending.index - 1)]
      void this.afterRows(above).then(() => {
        if (above instanceof LintjeRepeaterRow) above.focusRemove()
        else this.focusAdd()
      })
    }
  }

  private async afterRows(row: Element | undefined): Promise<void> {
    await this.updateComplete
    if (row instanceof LintjeElement) await row.updateComplete
    // One more frame lets the fields in the row render.
    await new Promise((resolve) => requestAnimationFrame(resolve))
  }

  private focusAdd(): void {
    const button = this.renderRoot.querySelector('lintje-button')
    const inner = button?.shadowRoot?.querySelector<HTMLElement>('button') ?? button
    inner?.focus()
  }

  private add(): void {
    if (this.atMax || this.disabled) return
    this.pending = { kind: 'add' }
    this.emit('lintje-row-add', { count: this.count })
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed)
    if (changed.has('min') || changed.has('disabled') || changed.has('itemLabel')) this.sync()
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed)
    if (changed.has('disabled')) this.#hold()
  }

  protected override render(): TemplateResult {
    const addLabel =
      this.addLabel ?? (this.itemLabel ? `${this.itemLabel} toevoegen` : 'Rij toevoegen')
    return html`<fieldset class="lintje-repeater" ?disabled=${this.disabled}>
      <legend class="lintje-repeater__legend">${this.heading || this.legend || ''}</legend>
      <div class="lintje-repeater__body">
      <div class="lintje-repeater__rows"><slot @slotchange=${this.sync}></slot></div>
      <div class="lintje-repeater__foot">
        <lintje-button
          variant="secondary"
          icon="functioneel-plus"
          ?disabled=${this.atMax || this.disabled}
          @click=${this.add}
          >${addLabel}</lintje-button
        >
        ${
          this.max != null
            ? html`<span class="lintje-repeater__count">${this.count} van hoogstens ${this.max}</span>`
            : nothing
        }
      </div>
      </div>
      <span class="visually-hidden" aria-live="polite">${this.#spoken.text}</span>
    </fieldset>`
  }
}

define('lintje-repeater-row', LintjeRepeaterRow)
define('lintje-repeater', LintjeRepeater)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-repeater': LintjeRepeater
    'lintje-repeater-row': LintjeRepeaterRow
  }
}
