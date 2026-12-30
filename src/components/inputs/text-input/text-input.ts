/**
 * `<lintje-text-input>` — a text field: text, search, password, email or telephone.
 *
 * It checks nothing itself: the host sets `error`. It commits on `change` (leaving the field,
 * Enter), since every commit is a URL change and a tile reload, and never commits the same value
 * twice.
 *
 * A fixed text may stand before or after the input (`prefix`, `suffix`) and one button at the end
 * (`action`). A password ignores `action`: its end holds Tonen.
 *
 * Events: `lintje-change` `{ value: string }`, `lintje-values-change` `{ [name]: value }` (with a
 * `name`), `lintje-reset` (the reset link was pressed), `lintje-action` `{ value }` (the button was
 * pressed, after the typed text was committed). The browser's own `input` event comes with every
 * key and with a clear (the cross, Escape in a search), for a host that follows the typing.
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
import { iconStyles, renderIcon } from '../../../icons/render'
import '../../actions/button/button'
import { addonDescribedBy, renderAddon } from '../shared/addon'
import { nameTip } from '../../shared/name-tip'
import { renderFieldFoot } from '../shared/field-foot'
import { LintjeFormInputElement } from '../shared/input'
import inputCss from '../shared/input.css?inline'
import { Debounce } from '../../shared/debounce'
import textInputCss from './text-input.css?inline'
import { answerEscape, isFreshEscape } from '../../../core/escape'

export type TextInputType = 'text' | 'search' | 'password' | 'email' | 'tel'
/** When a typed value is committed: on leaving the field, or 300 ms after the last key. */
export type CommitOn = 'change' | 'input'

export class LintjeTextInput extends LintjeFormInputElement {
  static override styles = [iconStyles, shadowCss(inputCss), shadowCss(textInputCss)]

  static override properties: PropertyDeclarations = {
    value: { type: String },
    placeholder: { type: String },
    clearable: { type: Boolean },
    stacked: { type: Boolean, reflect: true },
    type: { type: String },
    commitOn: { type: String, attribute: 'commit' },
    prefix: { type: String },
    suffix: { type: String },
    action: { type: String },
    softRequired: { type: Boolean, attribute: 'soft-required' },
    revealed: { state: true },
  }

  /** Current text of the field; defaults to an empty string. */
  value: string = ''
  /** Prompt shown when the text field is empty. */
  placeholder: string = ''
  /** Shows the clear button once there is text. A search always has it. */
  clearable: boolean = false
  /** Gives the field full width and touch height, as in a filter sheet. */
  stacked: boolean = false
  /** Field type: `text` (default), `search`, `password`, `email` or `tel` (the keypad on a phone). */
  type: TextInputType = 'text'
  /**
   * The attribute `commit`; `commit()` is the method every input commits through. `input`
   * bundles keystrokes and commits 300 ms after the last.
   */
  commitOn: CommitOn = 'change'
  /** The fixed text before the input, as written ("€", "www."); never part of `value`. */
  override prefix: string | null = null
  /** The fixed text after the input (".nl", "@rijksoverheid.nl"); never part of `value`. */
  declare suffix?: string
  /**
   * The word on the button at the end ("Zoek"). A press commits the typed text as Enter does,
   * then sends `lintje-action`; it works when `readonly`. Ignored for a password.
   */
  declare action?: string
  /**
   * Says the field must be filled, as `aria-required` only: unlike `required` it holds back no
   * form, for a field whose holder checks it, such as the one under "Anders, namelijk".
   */
  softRequired: boolean = false
  protected revealed: boolean = false

  private readonly typing = new Debounce(this)

  #committed: string = ''
  #typed: boolean = false

  protected get formValue(): string {
    return this.value
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed)
    if (changed.has('value') && !this.#typed) this.#committed = this.value
    this.#typed = false
  }

  private send(next: string): void {
    if (next === this.#committed) return
    this.#committed = next
    this.commit(next)
  }

  // Only a real change counts as typing: one that changes nothing brings no update, and the
  // host's next value would be taken for it.
  private take(event: Event): void {
    const { value } = event.target as HTMLInputElement
    if (value === this.value) return
    this.#typed = true
    this.value = value
  }

  private onInput(event: Event): void {
    if (this.readonly) return
    this.take(event)
    if (this.commitOn === 'input') this.typing.schedule(() => this.send(this.value))
  }

  private change(event: Event): void {
    if (this.readonly) return
    this.take(event)
    if (this.commitOn === 'input') {
      this.typing.flush()
      return
    }
    this.send(this.value)
  }

  private onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && this.commitOn === 'input' && !this.readonly) {
      this.take(event)
      this.typing.flush()
    }
    this.submitOnEnter(event, () => this.change(event))
    if (isFreshEscape(event) && this.type === 'search' && this.value !== '' && !this.readonly) {
      // Ours, not the browser's: its own clear would race the commit.
      answerEscape(event)
      event.stopPropagation()
      this.clear()
    }
  }

  // The `input` event tells who follows the typing. The commit sends nothing when the text was
  // never committed: it was never the host's value.
  private clear(): void {
    if (this.readonly) return
    const control = this.nativeControl as HTMLInputElement | null
    if (control) {
      control.value = ''
      control.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
    }
    this.typing.cancel()
    this.value = ''
    this.send('')
    control?.focus()
  }

  private reveal(): void {
    this.revealed = !this.revealed
  }

  // The host acts on a value it was told, so the button commits what was typed first.
  private act(): void {
    this.typing.cancel()
    if (!this.readonly) this.send(this.value)
    this.emit('lintje-action', { value: this.value })
  }

  // A search keeps its hint in the tree: a live region that appears with its text is not read out.
  protected override renderFieldLine(): TemplateResult | typeof nothing {
    const message = this.error ?? ''
    const ids = { hintId: this.hintId, errorId: this.errorId }
    if (this.type !== 'search') return renderFieldFoot(this.hint, message, ids)
    // Empty it is only out of sight: in the tree, so its first count is read out too.
    return html`${message ? renderFieldFoot(undefined, message, ids) : nothing}<span
        id=${this.hintId}
        class=${this.hint ? 'lintje-field__hint' : 'lintje-field__hint visually-hidden'}
        aria-live="polite"
        ?hidden=${Boolean(message)}
        >${this.hint ?? ''}</span
      >`
  }

  private get inputType(): string {
    if (this.type === 'password') return this.revealed ? 'text' : 'password'
    return ['search', 'email', 'tel'].includes(this.type) ? this.type : 'text'
  }

  protected override render(): TemplateResult {
    const search = this.type === 'search'
    const password = this.type === 'password'
    const action = !password && Boolean(this.action)
    const clearable =
      (this.clearable || search) &&
      !password &&
      this.value !== '' &&
      !this.isDisabled &&
      !this.readonly
    const addon = { readonly: this.readonly, disabled: this.isDisabled }
    return html`<div class="lintje-field">
      ${this.renderLabel(this.controlId)}
      ${this.renderMessages()}
      <div
        class=${classMap({
          'lintje-text-input': true,
          'lintje-text-input--clearable': clearable,
          'lintje-text-input--search': search,
          'lintje-text-input--button': password || action,
        })}
      >
        <div
          class=${classMap({
            'lintje-text-input__box': true,
            'lintje-field__box': true,
            'is-error': Boolean(this.error),
            'is-readonly': this.readonly,
            'is-disabled': this.isDisabled,
          })}
        >
          ${renderAddon('prefix', this.prefix, addon)}
          <div class="lintje-text-input__entry">
            ${
              search
                ? renderIcon('functioneel-zoek', {
                    size: 18,
                    className: 'lintje-text-input__search',
                  })
                : nothing
            }
            <input
              type=${this.inputType}
              id=${this.controlId}
              class="lintje-text-input__control lintje-field__control"
              .value=${this.value}
              placeholder=${this.placeholder}
              role=${search ? 'searchbox' : nothing}
              inputmode=${this.type === 'email' || this.type === 'tel' ? this.type : nothing}
              enterkeyhint=${search ? 'search' : nothing}
              autocomplete=${this.autocomplete || nothing}
              aria-labelledby=${this.labelId}
              aria-describedby=${addonDescribedBy(Boolean(this.prefix), Boolean(this.suffix), this.describedBy)}
              aria-invalid=${this.error ? 'true' : nothing}
              aria-required=${this.required || this.softRequired ? 'true' : nothing}
              ?required=${this.required}
              ?readonly=${this.readonly}
              ?disabled=${this.isDisabled}
              @input=${this.onInput}
              @change=${this.change}
              @keydown=${this.onKeydown}
            />
            ${
              clearable
                ? nameTip(
                    'Wissen',
                    html`<button
                  type="button"
                  class="lintje-text-input__clear"
                  aria-label="Wissen"
                  @mousedown=${(event: MouseEvent) => event.preventDefault()}
                  @click=${this.clear}
                >
                  ${renderIcon('functioneel-kruis', { size: 16 })}
                </button>`,
                    {
                      className: 'lintje-text-input__tip',
                    },
                  )
                : nothing
            }
          </div>
          ${renderAddon('suffix', this.suffix, addon)}
        </div>
        ${
          password
            ? html`<lintje-button
              class="lintje-text-input__reveal"
              variant="secondary"
              attached="start"
              ?disabled=${this.isDisabled}
              @click=${this.reveal}
              >${this.revealed ? 'Verbergen' : 'Tonen'}</lintje-button
            >`
            : nothing
        }
        ${
          action
            ? html`<lintje-button
              class="lintje-text-input__action"
              variant="secondary"
              attached="start"
              ?disabled=${this.isDisabled}
              @click=${this.act}
              >${this.action}</lintje-button
            >`
            : nothing
        }
      </div>
      ${this.renderFoot()}
    </div>`
  }
}

define('lintje-text-input', LintjeTextInput)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-text-input': LintjeTextInput
  }
}
