/**
 * `<lintje-form>` — collects the values of its light-DOM fields, keeps the draft, asks for one
 * submit and puts the host's errors under their fields.
 *
 * Its `<form>` is in the shadow root, so slotted fields have no form owner: Enter and a submit
 * button reach it through the element's own handlers, once. An empty required field, or one that
 * refused typed text, holds the submit back with its message under the field; from two errors on,
 * also in the summary.
 * It stops `lintje-values-change`, so form input never reaches the URL. A choice group's "Anders"
 * text is a value of its own, under `<name>-other`, in the draft, the submit and `errors.fields`.
 *
 * Events: `lintje-submit` `{ values }`, `lintje-invalid` `FormErrors`, `lintje-dirty-change`
 * `{ dirty: boolean }`.
 */
import {
  html,
  nothing,
  type PropertyDeclarations,
  type PropertyValues,
  type TemplateResult,
} from 'lit'
import { LintjeElement, define } from '../../../core/element'
import { deepActiveElement, holdsFocus, passFocus } from '../../../core/focus'
import { MediaController, MOBILE } from '../../../core/media'
import { afterPress, trackPresses } from '../../../core/press'
import { shadowCss } from '../../../core/styles'
import {
  findField,
  type ErrorSummaryItem,
  type LintjeErrorSummary,
} from '../error-summary/error-summary'
import type { FormActionsState } from '../form-actions/form-actions'
import {
  OTHER_SUFFIX,
  PropertyHold,
  announces,
  controlForKey,
  controlName,
  focusInside,
  holdsOther,
  namedControls,
  namedControlsIn,
  otherChosen,
  readControl,
  shownControl,
  writeControl,
  type OtherHolder,
} from '../../shared/controls'
import '../error-summary/error-summary'
import '../form-actions/form-actions'
import formCss from './form.css?inline'

export type FormValues = Record<string, unknown>

/** What the host hands back after a failed attempt: per field, and what belongs to no field. */
export interface FormErrors {
  fields: Record<string, string>
  form?: string
}

export interface StoredDraft {
  savedAt: number
  values: FormValues
}

export const DRAFT_PREFIX = 'lintje-draft:'

const HOUR = 3_600_000

const ONE_LINE = new Set([
  'text',
  'search',
  'email',
  'tel',
  'url',
  'number',
  'password',
  'date',
  'time',
])

/** A host's own `aria-description` on a native field, kept while the form's message replaces it. */
const ownDescription = new WeakMap<HTMLElement, string | null>()

/**
 * A native field slotted into the form has no error line of its own: it is marked invalid and
 * carries its message as `aria-description`, since `aria-describedby` cannot reach into the
 * form's shadow root. A `lintje-*` input draws its own.
 */
function markInvalid(control: HTMLElement, message: string): void {
  if (control.localName.includes('-')) return
  if (message) {
    if (!ownDescription.has(control))
      ownDescription.set(control, control.getAttribute('aria-description'))
    control.setAttribute('aria-invalid', 'true')
    control.setAttribute('aria-description', message)
    return
  }
  control.removeAttribute('aria-invalid')
  if (!ownDescription.has(control)) return
  const own = ownDescription.get(control)
  ownDescription.delete(control)
  if (own == null) control.removeAttribute('aria-description')
  else control.setAttribute('aria-description', own)
}

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

/** What holds a field's submit back: the text it refused, else its message for being empty. */
function heldMessage(control: HTMLElement): string {
  const { refusal, missingMessage } = control as { refusal?: unknown; missingMessage?: unknown }
  if (typeof refusal === 'string' && refusal) return refusal
  return typeof missingMessage === 'string' ? missingMessage : ''
}

/**
 * A repeater has no name but adds and removes rows: `busy` disables it with the fields, and it
 * passes that on to its rows and its add button. Not every `disabled`: the action bar holds its own.
 */
function repeatersIn(node: Node): HTMLElement[] {
  if (!(node instanceof HTMLElement)) return []
  const own = node.localName === 'lintje-repeater' ? [node] : []
  return [...own, ...node.querySelectorAll<HTMLElement>('lintje-repeater')]
}

/** The stored draft, or `null` when there is none, it is unreadable, or it is older than `ttl` hours. */
export function readDraft(
  key: string,
  ttlHours: number,
  now: number = Date.now(),
): StoredDraft | null {
  try {
    const raw = localStorage.getItem(DRAFT_PREFIX + key)
    if (!raw) return null
    const draft = JSON.parse(raw) as StoredDraft
    if (typeof draft?.savedAt !== 'number' || now - draft.savedAt > ttlHours * HOUR) {
      localStorage.removeItem(DRAFT_PREFIX + key)
      return null
    }
    return draft
  } catch {
    return null
  }
}

export class LintjeForm extends LintjeElement {
  static override styles = shadowCss(formCss)

  static override properties: PropertyDeclarations = {
    values: { attribute: false },
    errors: { attribute: false },
    busy: { type: Boolean, reflect: true },
    savedAt: { type: String, attribute: 'saved-at' },
    draftKey: { type: String, attribute: 'draft-key' },
    draftTtl: { type: Number, attribute: 'draft-ttl' },
    dirty: { type: Boolean, reflect: true },
    hideStatus: { type: Boolean, attribute: 'hide-status' },
    phase: { state: true },
  }

  /** What is saved. The form writes it into the fields and compares every change with it. */
  values: FormValues = {}
  /** The host's answer to a failed attempt. */
  declare errors?: FormErrors
  /** Disables the form's fields and actions while a submission is pending. */
  busy: boolean = false
  /**
   * When it was last saved ("10:42" or an ISO moment); `saved()` sets it. A second save in the
   * same minute is the same "10:42" and says nothing new: give the moment, or call `saved()`.
   */
  declare savedAt?: string
  /** Keeps the draft in `localStorage` under `lintje-draft:<key>`. Without it: memory only. */
  declare draftKey?: string
  /** Hours a stored draft stays good. */
  draftTtl: number = 24
  /** The draft differs from `values`. Reflected; the form sets it, a host reads it. */
  dirty: boolean = false
  /** Its action bars draw no status line (`hide-status` on `lintje-form-actions`). */
  hideStatus: boolean = false

  protected phase: Exclude<FormActionsState, 'busy'> = ''

  #draft: FormValues = {}
  #draftLoaded = false
  #started = false
  #restored: StoredDraft | null = null
  /** `values` changed by `forget()`: the fields are not written again. */
  #quiet = false
  /** The control that had the focus when `busy` disabled the fields; it gets it back after. */
  #busyFocus: HTMLElement | null = null

  readonly #fields = new MutationObserver((records) => {
    const added: HTMLElement[] = []
    const removed: HTMLElement[] = []
    const repeaters: HTMLElement[] = []
    for (const record of records) {
      for (const node of record.addedNodes) {
        added.push(...namedControlsIn(node))
        repeaters.push(...repeatersIn(node))
      }
      for (const node of record.removedNodes) removed.push(...namedControlsIn(node))
    }
    this.#adopt(added.filter((control) => this.contains(control)))
    if (this.busy) {
      this.#fieldsDisabled.apply(
        repeaters.filter((repeater) => this.contains(repeater)),
        true,
      )
    }
    // A node that moved inside the form is reported removed and added: it stays.
    const present = new Set(namedControls(this).map(controlName))
    for (const control of removed) {
      const name = controlName(control)
      if (!this.contains(control) && !present.has(name)) this.forget(name)
    }
    if (removed.length && this.hasUpdated) this.#dropLinks()
  })
  readonly #mobile = new MediaController(this, MOBILE)
  readonly #fieldsDisabled = new PropertyHold('disabled')
  readonly #stacked = new PropertyHold('stacked')
  /** An action bar that hides its status by itself keeps that. */
  readonly #statusHidden = new PropertyHold('hideStatus')

  readonly #onChange = (event: Event): void => {
    const control = event.target as HTMLElement
    if (control === this) return
    const name = controlName(control)
    if (!name) return
    const value = (event as CustomEvent<{ value: unknown }>).detail.value
    // A field that leaves its value to its host gets it back here: the form is that host.
    if (!same(readControl(control), value)) writeControl(control, value)
    this.#keep(name, value, this.#blanks.get(control)?.value)
    this.#clearError(name, control)
    this.#recheckHeld()
    // The text of "Anders" no longer counts once it is not chosen, nor does its message.
    if (holdsOther(control) && !otherChosen(value)) this.#clearError(name + OTHER_SUFFIX)
    this.#settle('dirty')
  }

  readonly #onOtherChange = (event: Event): void => {
    const control = event.target as HTMLElement
    const name = controlName(control)
    if (control === this || !name) return
    const key = name + OTHER_SUFFIX
    this.#keep(
      key,
      (event as CustomEvent<{ text: string }>).detail.text,
      this.#blanks.get(control)?.other,
    )
    this.#clearError(key)
    this.#settle('dirty')
  }

  constructor() {
    super()
    trackPresses()
  }

  /** What a field held before the reader typed in it, for one that `values` does not name. */
  readonly #blanks = new WeakMap<HTMLElement, { value: unknown; other?: string }>()

  #keep(key: string, value: unknown, blank: unknown): void {
    if (same(value, key in this.values ? this.values[key] : blank)) delete this.#draft[key]
    else this.#draft[key] = value
    this.#storeDraft()
  }

  readonly #onValuesChange = (event: Event): void => {
    if (event.target !== this) event.stopPropagation()
  }

  readonly #onKeyDown = (event: KeyboardEvent): void => {
    const origin = event.composedPath()[0]
    const mod = event.ctrlKey || event.metaKey
    if (mod && event.key.toLowerCase() === 's') {
      event.preventDefault()
      this.#flush(origin)
      this.saveDraft()
      return
    }
    if (event.key !== 'Enter' || event.shiftKey || event.altKey) return
    // A field that refused the text keeps the key, but the attempt counts, as with the button.
    const field = this.#ownerOf(origin)
    if (event.defaultPrevented && (field as { refusal?: unknown } | null)?.refusal) {
      this.submit()
      return
    }
    // A combobox, a tag input or a date field that used the key itself keeps it.
    if (event.defaultPrevented || event.isComposing) return
    const oneLine = origin instanceof HTMLInputElement && ONE_LINE.has(origin.type)
    const textarea = origin instanceof HTMLTextAreaElement && mod
    if (!oneLine && !textarea) return
    event.preventDefault()
    this.submit()
  }

  readonly #onClick = (event: MouseEvent): void => {
    const submit = event
      .composedPath()
      .find(
        (node): node is HTMLElement =>
          node instanceof HTMLElement &&
          node.localName === 'lintje-button' &&
          (node as unknown as { type?: string }).type === 'submit',
      )
    if (!submit || !this.contains(submit)) return
    // The button would also submit a host's `<form>` around this one: the form submits once.
    event.preventDefault()
    this.submit()
  }

  // A field refuses on `change`, before the focus leaves the field; a move between its own
  // parts does not reach the form.
  readonly #onFocusOut = (): void => this.#recheckHeld()

  readonly #onBeforeUnload = (event: BeforeUnloadEvent): void => {
    event.preventDefault()
    event.returnValue = ''
  }

  override connectedCallback(): void {
    super.connectedCallback()
    this.addEventListener('lintje-change', this.#onChange)
    this.addEventListener('lintje-other-change', this.#onOtherChange)
    this.addEventListener('lintje-values-change', this.#onValuesChange)
    this.addEventListener('keydown', this.#onKeyDown)
    this.addEventListener('click', this.#onClick)
    this.addEventListener('focusout', this.#onFocusOut)
    this.#fields.observe(this, { childList: true, subtree: true })
    if (!this.hasUpdated) return
    // Moved on the page: what the disconnect let go of is held again, the fields after those of
    // the sections in this form.
    this.#moved = this.busy
    if (this.dirty) window.addEventListener('beforeunload', this.#onBeforeUnload)
    // Nothing watched the fields while the form stood nowhere.
    const fields = namedControls(this)
    const present = new Set(fields.map(controlName))
    const { values } = this
    const gone = [...this.#heldNames].filter((name) => !present.has(name))
    for (const name of gone) this.forget(name)
    // Forgetting skips the write of `values` that the host set meanwhile.
    if (gone.length && values !== this.#heldValues) this.#writeFields()
    this.#adopt(fields.filter((control) => !this.#blanks.has(control)))
    this.#dropLinks()
    this.requestUpdate()
  }

  #moved = false
  /** The names of the fields as the form left the page. */
  #heldNames = new Set<string>()
  /** The `values` it left with. */
  #heldValues: FormValues | null = null

  override disconnectedCallback(): void {
    this.#heldNames = new Set(namedControls(this).map(controlName))
    this.#heldValues = this.values
    this.#fields.disconnect()
    this.removeEventListener('lintje-change', this.#onChange)
    this.removeEventListener('lintje-other-change', this.#onOtherChange)
    this.removeEventListener('lintje-values-change', this.#onValuesChange)
    this.removeEventListener('keydown', this.#onKeyDown)
    this.removeEventListener('click', this.#onClick)
    this.removeEventListener('focusout', this.#onFocusOut)
    window.removeEventListener('beforeunload', this.#onBeforeUnload)
    this.#fieldsDisabled.release()
    this.#stacked.release()
    super.disconnectedCallback()
  }

  /**
   * The values to send: `values` with the draft over it; silent and native controls are read. A
   * group with "Anders" adds `<name>-other`: its text while "Anders" is chosen, else `null`.
   */
  collect(): FormValues {
    const values: FormValues = { ...this.values, ...this.#draft }
    for (const control of namedControls(this)) {
      const name = controlName(control)
      // What the control holds goes as it shows: an option may have gone off since it was chosen.
      const held = values[name] != null && same(readControl(control), values[name])
      if (!announces(control) || !(name in values) || held) values[name] = shownControl(control)
      if (!holdsOther(control)) continue
      const key = name + OTHER_SUFFIX
      const text = key in values ? values[key] : control.otherText
      values[key] = otherChosen(values[name]) ? (text ?? '') : null
    }
    return values
  }

  /**
   * Drops a field from `values` and the draft, with its "Anders" text; the form does this when a
   * named field leaves.
   */
  forget(name: string): void {
    const keys = [name, name + OTHER_SUFFIX].filter(
      (key) => key in this.values || key in this.#draft,
    )
    if (!keys.length) return
    for (const key of keys) delete this.#draft[key]
    if (keys.some((key) => key in this.values)) {
      const values = { ...this.values }
      for (const key of keys) delete values[key]
      this.#quiet = true
      this.values = values
    }
    this.#storeDraft()
    this.#settle(this.phase === 'saved' && !Object.keys(this.#draft).length ? 'saved' : 'dirty')
  }

  /**
   * The draft put back from `localStorage`, readable before any field exists so a host can build
   * the rows it needs. A copy; `null` without a stored draft. Set `draft-key` and `draft-ttl`
   * before the first read: the store is read once.
   */
  get restoredDraft(): FormValues | null {
    this.#loadDraft()
    return this.#restored ? structuredClone(this.#restored.values) : null
  }

  /** When the restored draft was written; `null` when there is none. */
  get restoredAt(): Date | null {
    this.#loadDraft()
    return this.#restored ? new Date(this.#restored.savedAt) : null
  }

  /**
   * Asks the host to save; does nothing while `busy`. An empty required field, or one that holds
   * typed text it refused, holds it back: its message stands under it, from two errors on also in
   * the summary, and the focus goes to the first one. No `lintje-submit` then.
   */
  submit(): void {
    if (this.busy) return
    // A one-line field with the focus commits first: a press need not have left it. A textarea
    // commits on Ctrl+Enter itself, and a flush would commit it a second time.
    const active = deepActiveElement()
    const oneLine = active instanceof HTMLInputElement && ONE_LINE.has(active.type)
    if (oneLine && this.#ownerOf(active)) this.#flush(active)
    this.#held = this.#readHeld()
    this.#placeHeld()
    this.requestUpdate()
    const first = this.#held[0]
    if (first) {
      const control = namedControls(this).find((field) => controlName(field) === first.field)
      if (control) focusInside(control)
      return
    }
    this.#attempted = true
    this.emit('lintje-submit', { values: this.collect() })
  }

  /** The host's word that the save succeeded. */
  saved(at: Date = new Date()): void {
    this.#commitSave()
    this.savedAt = at.toISOString()
  }

  /** Keeps the draft now (Ctrl+S). Without `draft-key` nothing is stored or said. */
  saveDraft(): void {
    if (!this.dirty || !this.draftKey) return
    this.#storeDraft()
    this.#draftSavedAt = new Date().toISOString()
    this.#settle('draft')
    this.requestUpdate()
  }

  discardDraft(): void {
    this.#draft = {}
    this.#restored = null
    this.#removeDraft()
    this.#writeFields(true)
    this.#recheckHeld()
    this.#settle('')
  }

  #draftSavedAt = ''

  #loadDraft(): void {
    if (this.#draftLoaded) return
    // A host may ask before it set `draft-key`: not yet the answer.
    if (!this.draftKey && !this.#started) return
    this.#draftLoaded = true
    const stored = this.draftKey ? readDraft(this.draftKey, this.draftTtl) : null
    if (!stored) return
    this.#draft = { ...stored.values }
    this.#restored = stored
  }

  #adopt(controls: HTMLElement[]): void {
    if (!controls.length || !this.hasUpdated) return
    const values = { ...this.values, ...this.#draft }
    for (const control of controls) this.#write(control, values)
    if (this.busy) this.#fieldsDisabled.apply(controls, true)
    if (this.#mobile.matches) {
      this.#stacked.apply(
        controls.filter((control) => 'stacked' in control),
        true,
      )
    }
    if (this.errors) {
      this.#items = this.#placeErrors()
      this.requestUpdate()
    }
  }

  /** The named field `node` belongs to: the field itself, or a part in its shadow root. */
  #ownerOf(node: EventTarget | null | undefined): HTMLElement | null {
    if (!(node instanceof Node)) return null
    return (
      namedControls(this).find(
        (control) => control === node || Boolean(control.shadowRoot?.contains(node)),
      ) ?? null
    )
  }

  #flush(origin: EventTarget | undefined): void {
    if (origin instanceof HTMLInputElement || origin instanceof HTMLTextAreaElement) {
      origin.dispatchEvent(new Event('change', { bubbles: true }))
    }
  }

  #commitSave(): void {
    // The summary goes with its errors: the focus on its "Opnieuw proberen" goes to the action
    // bar's primary button, else to the first field.
    const summary = this.hasUpdated ? this.renderRoot.querySelector('lintje-error-summary') : null
    if (summary) {
      const primary = this.querySelector<HTMLElement>(
        'lintje-form-actions lintje-button[variant="primary"]',
      )
      passFocus(summary, [primary, namedControls(this)[0]])
    }
    // Before the first render the fields do not hold `values` yet: what is saved is what was given.
    this.values = this.hasUpdated ? this.collect() : { ...this.values, ...this.#draft }
    this.#draft = {}
    this.#restored = null
    this.#removeDraft()
    this.errors = undefined
    this.#settle('saved')
  }

  #settle(phase: Exclude<FormActionsState, 'busy'>): void {
    const dirty = Object.keys(this.#draft).length > 0
    if (dirty !== this.dirty) {
      this.dirty = dirty
      this.emit('lintje-dirty-change', { dirty })
    }
    this.phase = phase === 'dirty' && !dirty ? '' : phase
  }

  #storeDraft(): void {
    if (!this.draftKey) return
    try {
      if (!Object.keys(this.#draft).length) return this.#removeDraft()
      const stored: StoredDraft = { savedAt: Date.now(), values: this.#draft }
      localStorage.setItem(DRAFT_PREFIX + this.draftKey, JSON.stringify(stored))
    } catch {
      // Private mode or a full store: the draft stays in memory.
    }
  }

  #removeDraft(): void {
    if (!this.draftKey) return
    try {
      localStorage.removeItem(DRAFT_PREFIX + this.draftKey)
    } catch {}
  }

  /** `blank`: a field without a value goes back to what it held at first. */
  #writeFields(blank: boolean = false): void {
    const values = { ...this.values, ...this.#draft }
    for (const control of namedControls(this)) this.#write(control, values, blank)
  }

  #write(control: HTMLElement, values: FormValues, blank: boolean = false): void {
    const other = holdsOther(control)
    const first = this.#blanks.get(control)
    if (!first) {
      this.#blanks.set(control, {
        value: structuredClone(readControl(control)),
        other: other ? (control.otherText ?? '') : undefined,
      })
    }
    const name = controlName(control)
    if (name in values) writeControl(control, values[name])
    else if (blank && first) writeControl(control, structuredClone(first.value))
    if (!other) return
    const key = name + OTHER_SUFFIX
    if (key in values) control.otherText = String(values[key] ?? '')
    else if (blank && first) control.otherText = first.other ?? ''
  }

  /** A field that left takes its link and its name out of the summary; the host's line stays. */
  #dropLinks(): void {
    this.#recheckHeld()
    if (!this.errors) return
    this.#items = this.#placeErrors()
    this.requestUpdate()
  }

  /** Takes the message under `key` away, from the errors and from `control`, else its field. */
  #clearError(key: string, control?: HTMLElement): void {
    if (!this.errors?.fields[key]) return
    const fields = { ...this.errors.fields }
    delete fields[key]
    const found = control ? { control, other: false } : controlForKey(namedControls(this), key)
    if (found?.other) (found.control as HTMLElement & OtherHolder).otherError = undefined
    else if (found && 'error' in found.control)
      (found.control as unknown as { error?: string }).error = undefined
    else if (found) markInvalid(found.control, '')
    this.#clearing = true
    this.errors = { ...this.errors, fields }
  }

  #placeErrors(): ErrorSummaryItem[] {
    const fields = this.errors?.fields ?? {}
    const items: ErrorSummaryItem[] = []
    const placed = new Set<string>()
    for (const control of namedControls(this)) {
      const name = controlName(control)
      const message = fields[name]
      if ('error' in control) this.#setLine(control, message ?? '', true)
      else markInvalid(control, message ?? '')
      const label = (control as unknown as { label?: string }).label || undefined
      if (message && !placed.has(name)) {
        placed.add(name)
        items.push({ field: name, label, message })
      }
      if (!holdsOther(control)) continue
      const key = name + OTHER_SUFFIX
      const other = fields[key]
      control.otherError = other || undefined
      if (other && !placed.has(key)) {
        placed.add(key)
        items.push({ field: key, label, message: other })
      }
    }
    for (const [name, message] of Object.entries(fields)) {
      if (message && !placed.has(name)) items.push({ message })
    }
    return items
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed)
    if (!this.#started) {
      this.#started = true
      this.#loadDraft()
      // A `saved()` before the first render already set the phase; a restored draft still wins.
      const restored = Object.keys(this.#draft).length > 0
      if (restored || !this.phase) this.#settle(restored ? 'dirty' : '')
    }
    if (changed.has('savedAt') && this.hasUpdated && this.savedAt && this.phase !== 'saved') {
      this.#commitSave()
    }
    if (changed.has('errors')) this.#items = this.#placeErrors()
    if (changed.has('busy') && this.busy) {
      this.#busyFocus = holdsFocus(this) ? deepActiveElement() : null
    }
    if (changed.has('dirty')) {
      if (this.dirty) window.addEventListener('beforeunload', this.#onBeforeUnload)
      else window.removeEventListener('beforeunload', this.#onBeforeUnload)
    }
  }

  #items: ErrorSummaryItem[] = []
  /**
   * The fields that held back the last attempt, empty or refusing typed text; apart from the
   * host's `errors`.
   */
  #held: ErrorSummaryItem[] = []
  /** The fields whose `error` the form wrote for being empty, with what it wrote. */
  readonly #missingLines = new Map<HTMLElement, string>()
  #attempted = false
  /** The errors changed because a field lost its own, not because the host answered. */
  #clearing = false

  get #hasErrors(): boolean {
    return this.#summaryItems.length > 0 || Boolean(this.errors?.form)
  }

  /**
   * The summary is for more than one thing to fix: one field error stands under its field alone,
   * which takes the focus, so the reader is not told the same thing three times. An error that no
   * field shows keeps the summary: it would be nowhere else.
   */
  get #showsSummary(): boolean {
    const items = this.#summaryItems
    if (this.errors?.form || items.length > 1) return true
    return items.length === 1 && !this.#fieldShowing(items[0]!)
  }

  /** The field on screen that draws this error under itself; a native one draws none. */
  #fieldShowing(item: ErrorSummaryItem): HTMLElement | undefined {
    const found = item.field ? controlForKey(namedControls(this), item.field) : undefined
    if (!found || !(found.other || 'error' in found.control)) return undefined
    return found.control.closest('[hidden]') ? undefined : found.control
  }

  /** The host's lines, with a held field first where the host says nothing about that field. */
  get #summaryItems(): ErrorSummaryItem[] {
    const named = new Set(this.#items.map((item) => item.field))
    return [...this.#held.filter((item) => !named.has(item.field)), ...this.#items]
  }

  /** Per field in document order: the text it refused, else its message for being empty. */
  #readHeld(): ErrorSummaryItem[] {
    const items: ErrorSummaryItem[] = []
    for (const control of namedControls(this)) {
      if (control.matches(':disabled')) continue
      const message = heldMessage(control)
      if (!message) continue
      const label = (control as unknown as { label?: string }).label || undefined
      items.push({ field: controlName(control), label, message })
    }
    return items
  }

  /**
   * A field the reader fixed leaves the summary, and its line goes; a new one waits for an
   * attempt. After a pointer press, so the button pressed does not move away under it.
   */
  #recheckHeld(): void {
    if (!this.#held.length && !this.#missingLines.size) return
    afterPress(() => {
      const now = new Map(this.#readHeld().map((item) => [item.field, item]))
      const kept = this.#held.flatMap((item) => now.get(item.field) ?? [])
      if (!same(kept, this.#held)) {
        this.#held = kept
        this.requestUpdate()
      }
      this.#placeHeld()
    })
  }

  /** Puts the line of an empty held field under it, where the host has none for it. */
  #placeHeld(): void {
    const fields = this.errors?.fields ?? {}
    for (const control of namedControls(this)) {
      if ('error' in control)
        this.#setLine(control, fields[controlName(control)] ?? '', Boolean(this.errors))
    }
  }

  /**
   * Writes a field's `error`: the host's line, else the form's own for an empty held field. Unless
   * it places the host's `errors` (`owned`), it takes away only a line it wrote itself, so a host's
   * own `error` on a field stays.
   */
  #setLine(control: HTMLElement, hostMessage: string, owned: boolean): void {
    const field = control as HTMLElement & { error?: string; refusal?: string }
    const item = this.#held.find((held) => held.field === controlName(control))
    // A refusal the field draws itself.
    const own = item && !field.refusal ? item.message : ''
    const written = this.#missingLines.get(control)
    if (hostMessage) {
      field.error = hostMessage
      this.#missingLines.delete(control)
    } else if (own) {
      // A host's own `error` on the field, set outside `errors`, stays.
      if (!owned && field.error && field.error !== written) return
      field.error = own
      this.#missingLines.set(control, own)
    } else {
      if (owned || (written !== undefined && field.error === written)) field.error = undefined
      this.#missingLines.delete(control)
    }
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed)
    if (changed.has('values') && !this.#quiet) {
      this.#writeFields()
      this.#recheckHeld()
    }
    this.#quiet = false
    if (changed.has('busy') || this.#moved) {
      this.#moved = false
      if (this.busy) {
        this.#fieldsDisabled.apply([...namedControls(this), ...repeatersIn(this)], true)
      } else {
        this.#fieldsDisabled.release()
        this.#restoreFocus()
      }
    }
    if (this.#mobile.matches) {
      this.#stacked.apply(
        namedControls(this).filter((control) => 'stacked' in control),
        true,
      )
    } else this.#stacked.release()
    this.#tellActions()
    if (changed.has('errors')) {
      const fresh = !this.#clearing
      this.#clearing = false
      if (fresh && this.errors && this.#hasErrors) void this.#announceErrors(this.errors)
    }
  }

  /**
   * A native `disabled` drops the focus to the page. Once the fields have drawn themselves
   * enabled again, the control that had it gets it back — unless the reader moved on.
   */
  #restoreFocus(): void {
    const control = this.#busyFocus
    this.#busyFocus = null
    if (!control) return
    requestAnimationFrame(() => {
      const now = deepActiveElement()
      if (now && now !== document.body) return
      if (control.isConnected) control.focus()
    })
  }

  async #announceErrors(errors: FormErrors): Promise<void> {
    this.emit('lintje-invalid', errors)
    // The focus moves after a failed attempt only — not when a page arrives with its errors set.
    if (!this.#attempted) return
    this.#attempted = false
    if (!this.#showsSummary) {
      const [only] = this.#summaryItems
      // Found as the summary's link finds it: for "Anders" that is its text field.
      const control = only?.field ? findField(this.renderRoot, only.field) : null
      if (control) focusInside(control)
      return
    }
    const summary = this.renderRoot.querySelector<LintjeErrorSummary>('lintje-error-summary')
    if (!summary) return
    await summary.updateComplete
    summary.focus()
  }

  #tellActions(): void {
    const state: FormActionsState = this.busy ? 'busy' : this.phase
    const at = this.phase === 'draft' ? this.#draftSavedAt : (this.savedAt ?? '')
    for (const actions of this.querySelectorAll('lintje-form-actions')) {
      actions.state = state
      actions.savedAt = at
    }
    if (this.hideStatus) {
      this.#statusHidden.apply(this.querySelectorAll('lintje-form-actions'), true)
    } else this.#statusHidden.release()
  }

  protected override render(): TemplateResult {
    return html`<form
      class="lintje-form"
      novalidate
      aria-busy=${this.busy ? 'true' : nothing}
      @submit=${(event: Event) => {
        event.preventDefault()
        this.submit()
      }}
    >
      <lintje-error-summary
        class="lintje-form__summary"
        retry="Opnieuw proberen"
        ?hidden=${!this.#showsSummary}
        .items=${this.#summaryItems}
        .message=${this.errors?.form}
        @lintje-retry=${(event: Event) => {
          event.stopPropagation()
          this.submit()
        }}
      ></lintje-error-summary>
      <slot></slot>
    </form>`
  }
}

define('lintje-form', LintjeForm)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-form': LintjeForm
  }
}
