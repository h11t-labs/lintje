/**
 * `LintjeInputElement` — what every control in `components/inputs/` has in common.
 *
 * Events: `lintje-change` `{ value }` (bubbles, not composed) carries the value to the component
 * that drew the control. `lintje-values-change` (composed, `{ [name]: value }`) goes out only when `name`
 * is set, so an input inside another component's shadow root does not leak a filter change.
 */
import {
  html,
  nothing,
  type PropertyDeclarations,
  type PropertyValues,
  type TemplateResult,
} from 'lit'
import { classMap } from 'lit/directives/class-map.js'
import {
  deepActiveElement,
  focusBeside,
  holdsFocus,
  passFocus,
  standsIn,
} from '../../../core/focus'
import { afterPress, trackPresses } from '../../../core/press'
import { LintjeGridItemElement } from '../../shared/grid-item-element'
import { describedWith, footDescribedBy, renderDescription, renderFieldFoot } from './field-foot'
import {
  OTHER_SUFFIX,
  OTHER_VALUE,
  formEntries,
  otherField,
  postsEmpty,
  readControl,
  shownControl,
  writeControl,
} from '../../shared/controls'
import type { FilterOption } from '../../../types'

const OPTIONAL = '(niet verplicht)'
const MODIFIED = 'afwijkend van standaard'
/** What an empty required field says, per kind; a host's `required-message` replaces it. */
export const MISSING_TEXT = 'Vul dit veld in.'
export const MISSING_CHOICE = 'Kies een optie.'
export const MISSING_CHECK = 'Vink dit aan.'

/** What an input may commit. A host serialises it into the URL. */
export type InputValue = string | number | boolean | null

export abstract class LintjeInputElement extends LintjeGridItemElement {
  static override properties: PropertyDeclarations = {
    name: { type: String },
    label: { type: String },
    hideLabel: { type: Boolean, attribute: 'hide-label' },
    hint: { type: String },
    error: { type: String },
    disabled: { type: Boolean, reflect: true },
    modified: { type: Boolean, reflect: true },
    required: { type: Boolean, reflect: true },
    requiredMessage: { type: String, attribute: 'required-message' },
    optional: { type: Boolean },
    layout: { type: String, reflect: true },
    resetLabel: { type: String, attribute: 'reset-label' },
    shownRefusal: { state: true },
  }

  /** The filter key, e.g. `p.threshold`. Without it no `lintje-values-change` is sent. */
  name: string = ''
  /** The field's name above the control, and the name a screen reader hears. */
  label: string = ''
  /** Hides the label from sight only: a screen reader still hears it. For a field whose row names it. */
  hideLabel: boolean = false
  /**
   * `row`: a setting's row — the name and its hint on the left, the control on the right; stacked
   * again when the field itself is narrower than 35rem (a phone, a drawer). Left out, the label
   * stands above the control.
   */
  declare layout?: 'row'
  /** A line of help under the label, also read with the control. */
  declare hint?: string
  /** The Dutch error message. */
  declare error?: string
  /** Off: the reader cannot change it, and it commits nothing. */
  disabled: boolean = false
  /** Differs from the default: draws the orange dot by the label. */
  modified: boolean = false
  /**
   * With `modified`: a link under the field ("Terugzetten naar 2 tot 12") that sends
   * `lintje-reset`. A reader hears the field's `label` after it.
   */
  declare resetLabel?: string
  /**
   * The field must be filled. Draws nothing by itself. While it is empty and enabled it holds back
   * the native `<form>` around it and `lintje-form`, with Lintje's message: "Vul dit veld in.", for
   * a choice "Kies een optie.", for a checkbox "Vink dit aan.". The control says `aria-required`
   * where its role allows it.
   */
  required: boolean = false
  /** The message of an empty required field in place of Lintje's own, such as "Kies een land.". */
  declare requiredMessage?: string
  /** Marks the label "(niet verplicht)", inside the label so it is in the accessible name. */
  optional: boolean = false

  /** Takes part in a native `<form>`: its value is posted under `name`. */
  static formAssociated = true

  /**
   * The one `ElementInternals` per element: `attachInternals()` may run only once, so the base
   * owns it and `LintjeFormInputElement` reuses it. `null` in happy-dom.
   */
  protected readonly internals: ElementInternals | null =
    typeof this.attachInternals === 'function' ? this.attachInternals() : null
  #first: unknown
  #seen = false
  /** Set while a validity sync waits for a part a child element draws. */
  #waiting = false
  #formDisabled = false
  /** What had the focus when a fieldset went off: Chromium drops it before the field hears of it. */
  #dropped: Element | null = null

  constructor() {
    super()
    trackPresses()
    this.addEventListener('focusout', (event) => {
      const off = event.relatedTarget === null && !this.isDisabled && this.matches(':disabled')
      this.#dropped = off ? (event.composedPath()[0] as Element) : null
    })
    this.addController({ hostUpdated: () => this.syncForm() })
  }

  /** The value as the form posts it; a control whose wire shape differs overrides this. */
  protected get postedValue(): unknown {
    return shownControl(this)
  }

  /** Puts the value in the native form around the control, in the shape `formEntries` gives. */
  protected syncForm(): void {
    if (!this.#seen) {
      this.#seen = true
      this.#first = structuredClone(readControl(this))
    }
    if (!this.internals) return
    const data = new FormData()
    if (this.name && !this.isDisabled) {
      const entries = [...formEntries(this.name, this.postedValue), ...this.formExtras]
      for (const [key, value] of entries) data.append(key, value)
    }
    this.internals.setFormValue(data)
    this.syncValidity()
  }

  /** Posts the value the field holds now, ahead of its update. */
  protected postValue(): void {
    this.syncForm()
  }

  /** What the control posts beside its value, under keys of its own. */
  protected get formExtras(): [string, string][] {
    return []
  }

  /** Empty for the form: it posts nothing, or one of its values is empty. Counts without `name`. */
  protected get missing(): boolean {
    return this.required && !this.isDisabled && postsEmpty(this.postedValue)
  }

  /** Lintje's message for this kind of field while it is empty and required. */
  protected get missingText(): string {
    return MISSING_TEXT
  }

  /**
   * The message of an empty required field, `''` while it is filled, optional or disabled. While
   * it stands the field holds back a native `<form>` and `lintje-form`.
   */
  get missingMessage(): string {
    return this.missing ? this.requiredMessage || this.missingText : ''
  }

  /**
   * The field's own message about the text typed in it that it cannot commit, `''` when there is
   * none. It follows the typing, before the field shows it. While it stands the field holds back a
   * native `<form>` and `lintje-form`; a host's `error` does not.
   */
  get refusal(): string {
    return this.#refusal
  }

  #refusal = ''

  /** The refusal as the field draws it; it follows `refusal` when the field reads its text. */
  protected shownRefusal: string = ''

  /** What the text typed so far would be refused for: the form is held, nothing is drawn yet. */
  protected holdRefusal(message: string): void {
    if (message === this.#refusal) return
    this.#refusal = message
    this.syncValidity()
  }

  /**
   * The field read its text, or its value was set: the form is held or let go at once, and the
   * message drawn or taken away after a pointer press that left the field, so what was pressed
   * does not move away under the pointer.
   */
  protected refuse(message: string): void {
    this.holdRefusal(message)
    afterPress(() => {
      if (this.#refusal === message) this.shownRefusal = message
    })
  }

  /**
   * Reports `required`, and typed text the field refused, to the native form, the message
   * anchored where the focus goes.
   */
  protected syncValidity(): void {
    const internals = this.internals
    if (!internals) return
    const refusal = this.isDisabled ? '' : this.refusal
    if (!this.missing && !refusal) {
      internals.setValidity({})
      return
    }
    const anchor = this.focusTarget
    if (refusal) internals.setValidity({ customError: true }, refusal, anchor ?? undefined)
    else {
      internals.setValidity({ valueMissing: true }, this.missingMessage, anchor ?? undefined)
    }
    // A part a child element draws appears after the child's own update; once is enough.
    if (anchor || this.#waiting) return
    this.#waiting = true
    const parts = [...this.renderRoot.querySelectorAll('*')].map(
      (node) => (node as Partial<{ updateComplete: Promise<unknown> }>).updateComplete,
    )
    void Promise.all(parts).then(() => {
      this.syncValidity()
      this.#waiting = false
    })
  }

  formResetCallback(): void {
    writeControl(this, structuredClone(this.#first))
  }

  /**
   * Off for the form: its own `disabled`, or a `<fieldset disabled>` around it. Kept apart from
   * `disabled`, which stays the host's: written there, it would outlive the fieldset.
   */
  formDisabledCallback(disabled: boolean): void {
    if (disabled === this.#formDisabled) return
    this.#formDisabled = disabled
    // The host's own `disabled` arrives here while Lit reflects it, mid-update, where a request
    // is dropped: draw once more after that update.
    if (this.isUpdatePending) void this.updateComplete.then(() => this.requestUpdate())
    else this.requestUpdate()
  }

  /** Off, by the host's `disabled` or by the form; what every part reads. */
  protected get isDisabled(): boolean {
    return this.disabled || this.#formDisabled
  }

  /**
   * Hands on the focus of a panel the field closes because it is off or read-only, before the
   * panel goes: to its own control while that still takes one, else past the field, whose
   * controls are natively disabled and leave the tab order.
   */
  protected leavePanel(panel: Element | null): void {
    const dropped = this.#dropped
    this.#dropped = null
    if (!panel) return
    const nowhere = [null, document.body].includes(deepActiveElement())
    if (dropped && nowhere && standsIn(dropped, panel)) focusBeside(this)
    if (!holdsFocus(panel)) return
    if (this.isDisabled) passFocus(this)
    else passFocus(panel, [this.focusTarget])
  }

  protected get labelId(): string {
    return 'lintje-input-label'
  }

  /** The id of the one native control, for the label's `for`. */
  protected get controlId(): string {
    return 'lintje-input-control'
  }

  /**
   * What takes the focus: the native control, else the checked radio, else the first focusable
   * part. The browser also anchors a form's message there.
   */
  protected get focusTarget(): HTMLElement | null {
    const root = this.renderRoot
    // Not drawn yet: a host's script may ask before the first update.
    if (!root) return null
    return (
      root.querySelector<HTMLElement>(`#${this.controlId}`) ??
      root.querySelector<HTMLElement>('input[type="radio"]:checked:not(:disabled)') ??
      [...root.querySelectorAll<HTMLElement>('input, select, button, textarea')].find(
        (node) => !(node as HTMLInputElement).disabled,
      ) ??
      null
    )
  }

  protected focusControl(options?: FocusOptions): void {
    // Disabled is out of the tab order: a label click or a script's `focus()` lands nowhere.
    if (this.isDisabled) return
    this.focusTarget?.focus(options)
  }

  override focus(options?: FocusOptions): void {
    this.focusControl(options)
  }

  protected get hintId(): string {
    return 'lintje-input-hint'
  }

  protected get errorId(): string {
    return 'lintje-input-error'
  }

  /** The message under the control: the host's `error`, or a control's own when there is none. */
  protected get footMessage(): string {
    return this.error ?? ''
  }

  /** What `aria-describedby` points at: the message, else the hint. */
  protected get describedBy(): string | typeof nothing {
    return footDescribedBy(this.hint, this.footMessage, {
      hintId: this.hintId,
      errorId: this.errorId,
    })
  }

  /** One change, told twice: `lintje-change`, and `lintje-values-change` when `name` is set. */
  protected commit(value: InputValue): void {
    this.announce(value)
  }

  /** The same commit for a non-scalar value; `url` is the shape sent in `lintje-values-change`. */
  protected announce(value: unknown, url: unknown = value): void {
    // A disabled control commits nothing, even when something else moves it.
    if (this.isDisabled) return
    // Before the event: a host may submit the form from its handler.
    this.postValue()
    this.emitLocal('lintje-change', { value })
    if (this.name) this.emit('lintje-values-change', this.valuesChange(url))
  }

  /** The detail of `lintje-values-change` for a value in its URL shape. */
  protected valuesChange(url: unknown): Record<string, unknown> {
    return { [this.name]: url }
  }

  /**
   * The label line. With `forId` a real `<label for>`; without, a span whose click focuses the
   * first part. `value` is shown behind the label and hidden with it.
   */
  protected renderLabel(
    forId?: string,
    value: TemplateResult | typeof nothing = nothing,
  ): TemplateResult {
    const focus = (): void => this.focusControl()
    if (this.hideLabel) {
      const hiddenSuffix = this.renderLabelSuffix()
      return forId
        ? html`<label id=${this.labelId} for=${forId} class="visually-hidden">${this.label} ${hiddenSuffix}</label>`
        : html`<span id=${this.labelId} class="visually-hidden" @click=${focus}>${this.label} ${hiddenSuffix}</span>`
    }
    const classes = classMap({ 'lintje-label': true, 'is-modified': this.modified })
    const dot = this.modified
      ? html`<span class="lintje-label__dot"><span class="visually-hidden">${MODIFIED}</span></span>`
      : nothing
    const suffix = this.renderLabelSuffix()
    return forId
      ? html`<label id=${this.labelId} for=${forId} class=${classes}>${this.label} ${suffix} ${dot} ${value}</label>`
      : html`<span id=${this.labelId} class=${classes} @click=${focus}>${this.label} ${suffix} ${dot} ${value}</span>`
  }

  protected renderLabelSuffix(): TemplateResult | typeof nothing {
    return this.isOptional ? html`<span class="lintje-label__optional">${OPTIONAL}</span>` : nothing
  }

  private get isOptional(): boolean {
    return this.optional && !this.required
  }

  /**
   * What the label says beyond its name — "(niet verplicht)" and the dot's words — for a name a
   * control builds as a string instead of pointing at the label. Starts with a space when not empty.
   */
  protected get labelSuffixText(): string {
    const words = [
      this.isOptional ? OPTIONAL : '',
      this.modified && !this.hideLabel ? MODIFIED : '',
    ]
    return words
      .filter(Boolean)
      .map((word) => ` ${word}`)
      .join('')
  }

  /** The label as a reader hears it; empty without a label. */
  protected get labelText(): string {
    return this.label ? `${this.label}${this.labelSuffixText}` : ''
  }

  /** The hint, or the message that replaces it, on one line. */
  protected renderFieldLine(): TemplateResult | typeof nothing {
    return renderFieldFoot(this.hint, this.footMessage, {
      hintId: this.hintId,
      errorId: this.errorId,
    })
  }

  /**
   * Enter commits, then submits the host's form: the native control sits in a shadow root, so
   * implicit submission cannot reach it. Waits a task so `lintje-form` can prevent it. A commit
   * that returns `false` refused what was typed: the field keeps the key, so no form submits.
   */
  protected submitOnEnter(event: KeyboardEvent, commit: () => boolean | void): void {
    if (event.key !== 'Enter' || event.isComposing || this.isDisabled) return
    if (commit() === false) {
      event.preventDefault()
      return
    }
    const form = this.internals?.form
    if (!form || typeof form.requestSubmit !== 'function') return
    setTimeout(() => {
      if (!event.defaultPrevented) form.requestSubmit()
    })
  }

  /** The new style puts a field's message above what it is about; the earlier one under it. */
  protected get messagesAbove(): boolean {
    return this.isNewStyle
  }

  /**
   * Between the label and the control: in the new style the hint, or the message that replaces
   * it, as the house style puts a field's error above what it is about; nothing otherwise. A
   * lone choice draws it under its label.
   */
  protected renderMessages(): TemplateResult | typeof nothing {
    return this.messagesAbove ? this.renderFieldLine() : nothing
  }

  /** Under the control: the message in the earlier style, and the way back to the default. */
  protected renderFoot(): TemplateResult | typeof nothing {
    return html`${this.messagesAbove ? nothing : this.renderFieldLine()}${this.renderReset()}`
  }

  /**
   * With `modified` and `resetLabel`, the button back to the default, last in the foot. Its name
   * starts with its own words and then names the field, so a reader among several knows which.
   */
  protected renderReset(): TemplateResult | typeof nothing {
    if (!this.modified || !this.resetLabel) return nothing
    // The host resets: it knows the default, the field only asks. The reset clears `modified`,
    // which removes this button, so the focus goes to the field first.
    const reset = (): void => {
      this.focusControl()
      this.emitLocal('lintje-reset')
    }
    const field = this.label ? html`<span class="visually-hidden">, ${this.label}</span>` : nothing
    return html`<button
      type="button"
      class="lintje-field__reset"
      ?disabled=${this.isDisabled}
      @click=${reset}
    >${this.resetLabel}${field}</button>`
  }
}

/**
 * `LintjeFormInputElement` — the text input, number input and textarea, which also stand in a
 * host's form. Beyond the base it posts a string value, reports `required` as validity on the
 * native control, and submits the host's form on Enter. `readonly` refuses every commit, and
 * Enter in it submits nothing.
 */
export abstract class LintjeFormInputElement extends LintjeInputElement {
  static override properties: PropertyDeclarations = {
    // Reflected: a form submits under the `name` attribute.
    name: { type: String, reflect: true },
    readonly: { type: Boolean, reflect: true },
    autocomplete: { type: String },
  }

  /** The name a form submits the value under, reflected; also the key of `lintje-values-change`. */
  declare name: string
  /** Shown but not editable; it is submitted, and never holds a `required` form back. */
  readonly: boolean = false
  /**
   * What the field asks for, passed to the native control as is (`name`, `email`, `bday-year`),
   * so the browser and assistive software can fill it in.
   */
  autocomplete: string = ''

  abstract value: unknown

  private initialValue: unknown = undefined

  protected abstract get formValue(): string

  /** The native control, the anchor of the validation message. */
  protected get nativeControl(): HTMLInputElement | HTMLTextAreaElement | null {
    return this.renderRoot.querySelector<HTMLInputElement | HTMLTextAreaElement>(
      `#${this.controlId}`,
    )
  }

  protected override announce(value: unknown, url: unknown = value): void {
    if (this.readonly) return
    super.announce(value, url)
  }

  protected override firstUpdated(changed: PropertyValues<this>): void {
    super.firstUpdated(changed)
    this.initialValue = this.value
  }

  protected override get postedValue(): unknown {
    return this.formValue
  }

  // A read-only field cannot be filled, so it never holds the form back, as natively.
  protected override get missing(): boolean {
    return super.missing && !this.readonly
  }

  // The base posts via `syncForm`; these post a string and set validity in `updated`.
  protected override syncForm(): void {}

  protected override postValue(): void {
    this.internals?.setFormValue(this.isDisabled ? null : this.formValue)
    this.syncValidity()
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed)
    this.postValue()
  }

  protected override submitOnEnter(event: KeyboardEvent, commit: () => boolean | void): void {
    if (!this.readonly) super.submitOnEnter(event, commit)
  }

  // The native control is written too: uncommitted text left the property unchanged.
  override formResetCallback(): void {
    this.value = this.initialValue
    const control = this.nativeControl
    if (control) control.value = this.formValue
    // Validity is set in `updated`, which an unchanged value would not run.
    this.requestUpdate()
  }
}

/**
 * `LintjeChoiceGroupElement` — the radio group and the checkbox group, which can end in an own
 * answer: the option "Anders" (value `other`) with a text field under it while it is chosen. The
 * text is a value beside the choice: posted and told under `<name>-other`, kept when "Anders" goes.
 */
export abstract class LintjeChoiceGroupElement extends LintjeInputElement {
  static override properties: PropertyDeclarations = {
    other: { type: Boolean },
    otherLabel: { type: String, attribute: 'other-label' },
    otherText: { attribute: false },
    otherPlaceholder: { type: String, attribute: 'other-placeholder' },
    otherError: { type: String, attribute: 'other-error' },
    description: { type: String },
  }

  declare options?: FilterOption[]
  /**
   * Read after the label and never drawn: what the host shows about the group itself, such as
   * the hint above a group whose label it hides.
   */
  declare description?: string
  /**
   * Ends the options in "Anders", value `other`, with a text field under it while it is chosen.
   * Left out when an option of the host already has the value `other`.
   */
  other: boolean = false
  /** The word of the option "Anders"; also the field's label, hidden. */
  otherLabel: string = 'Anders, namelijk'
  /**
   * What the reader typed under "Anders". It changes when the field commits (leaving it, Enter)
   * and stays when "Anders" goes. A property, not an attribute: a server-rendered page sets it as
   * data.
   */
  otherText: string = ''
  /** The placeholder of the text field under "Anders". */
  declare otherPlaceholder?: string
  /**
   * The host's message under the field of "Anders", such as `OTHER_MISSING_TEXT`; `lintje-form`
   * sets it from `errors.fields['<name>-other']`. The group never sets it itself.
   */
  declare otherError?: string

  #firstOther = ''
  #warned = new Set<string>()
  /** The field held the focus and goes in this update: the focus goes to the option. */
  #handBack = false

  /** The last press was the pointer's: the reader looks at what they pressed, so nothing scrolls. */
  #pointer = false

  /**
   * Brings the row that takes the keyboard's focus wholly into view, also in a list that scrolls:
   * WebKit leaves a row that is partly in view where it is, with its focus ring cut.
   */
  protected readonly revealRow = (event: Event): void => {
    const pointer = this.#pointer
    this.#pointer = event.type === 'pointerdown'
    if (event.type === 'focusin' && !pointer) {
      const row = event
        .composedPath()
        .find((node) => node instanceof HTMLElement && node.classList.contains('lintje-choice'))
      ;(row as HTMLElement | undefined)?.scrollIntoView({ block: 'nearest' })
    }
  }

  protected override get missingText(): string {
    return MISSING_CHOICE
  }

  /** "Anders" is the choice, or one of them. */
  protected abstract get otherChosen(): boolean

  /** The control of the option "Anders", where the focus goes when its field goes. */
  protected abstract get otherOption(): HTMLElement | null

  protected warnOnce(key: string, message: string): void {
    if (this.#warned.has(key)) return
    this.#warned.add(key)
    console.warn(`<${this.localName}>: ${message}`)
  }

  protected override get describedBy(): string | typeof nothing {
    return describedWith(this.description, super.describedBy)
  }

  protected override renderFoot(): TemplateResult | typeof nothing {
    return html`${renderDescription(this.description)}${super.renderFoot()}`
  }

  /** The group draws "Anders": `other` is on and no option of the host holds its value. */
  protected get drawsOther(): boolean {
    if (!this.other) return false
    if ((this.options ?? []).some((option) => option.value === OTHER_VALUE)) {
      this.warnOnce('clash', `an option has the value "${OTHER_VALUE}"; "other" draws nothing.`)
      return false
    }
    return true
  }

  /** "Anders" is drawn and chosen: its field stands, and its text counts. */
  protected get otherOpen(): boolean {
    return this.drawsOther && this.otherChosen
  }

  protected override get formExtras(): [string, string][] {
    return this.otherOpen ? [[`${this.name}${OTHER_SUFFIX}`, this.otherText ?? '']] : []
  }

  protected override valuesChange(url: unknown): Record<string, unknown> {
    const values = super.valuesChange(url)
    if (!this.drawsOther) return values
    return { ...values, [`${this.name}${OTHER_SUFFIX}`]: this.otherOpen ? this.otherText : null }
  }

  /** The field's commit: `lintje-other-change`, and `lintje-values-change` with a `name`. */
  protected commitOther(text: string): void {
    if (this.isDisabled) return
    this.otherText = text
    this.emitLocal('lintje-other-change', { text })
    if (this.name) this.emit('lintje-values-change', this.valuesChange(readControl(this)))
  }

  override formResetCallback(): void {
    super.formResetCallback()
    this.otherText = this.#firstOther
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed)
    if (!this.hasUpdated) this.#firstOther = this.otherText ?? ''
    const field = otherField(this.renderRoot)
    this.#handBack = Boolean(field && !this.otherOpen && holdsFocus(field))
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed)
    if (!this.#handBack) return
    this.#handBack = false
    this.otherOption?.focus()
  }
}
