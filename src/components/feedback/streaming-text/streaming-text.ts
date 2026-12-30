/**
 * `<lintje-streaming-text>` — text that streams in while the server writes it.
 *
 * The host owns the connection and sets `text` and `state`. Plain text, never HTML: a host that
 * wants prose slots a `<lintje-prose>` once the stream is `done`. A screen reader hears it per
 * sentence.
 *
 * Events: `lintje-stop` ("Stoppen" was pressed), `lintje-retry` ("Opnieuw proberen" was pressed).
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
import { deepActiveElement, holdsFocus, standsIn } from '../../../core/focus'
import { shadowCss } from '../../../core/styles'
import { iconStyles, renderIcon } from '../../../icons/render'
import '../../actions/button/button'
import type { LintjeButton } from '../../actions/button/button'
import '../spinner/spinner'
import { LiveMessage } from '../../shared/live-message'
import { sentenceEnd } from '../../shared/sentence-end'
import { TONE_ICON } from '../../shared/tone'
import streamingTextCss from './streaming-text.css?inline'

export { sentenceEnd }

export type StreamState = 'waiting' | 'streaming' | 'done' | 'stopped' | 'error'

const STOPPED = 'Gestopt'
const BROKEN = 'De verbinding viel weg. De tekst is niet af.'

export class LintjeStreamingText extends LintjeElement {
  static override styles = [iconStyles, shadowCss(streamingTextCss)]

  static override properties: PropertyDeclarations = {
    text: { type: String },
    state: { type: String, reflect: true },
    message: { type: String },
    label: { type: String },
    variant: { type: String, reflect: true },
    spoken: { state: true },
  }

  /** Text received so far; append to it as more text arrives. */
  text: string = ''
  /** Stream state: `waiting` (default), `streaming`, `done`, `stopped` or `error`. */
  state: StreamState = 'waiting'
  /** What happened, for `error`. Without it: the connection dropped and the text is not done. */
  declare message?: string
  /** Waiting message shown and announced; defaults to `Bezig met schrijven`. */
  label: string = 'Bezig met schrijven'
  /**
   * `box` (default): the text in a framed box. `plain`: no box and the type of where it stands, for
   * a surface that frames the text itself.
   */
  variant: 'box' | 'plain' = 'box'
  spoken: string[] = []

  private said = 0
  /** The waiting word goes in the region: a box inserted together with its word is not heard. */
  readonly #waiting = new LiveMessage(this)
  /** "Stoppen" was pressed: the state that follows takes that button away. */
  private stopping = false
  /** The control with the focus goes with this change of state: the next one takes it. */
  private refocus = false

  private get ended(): boolean {
    return this.state === 'done' || this.state === 'stopped' || this.state === 'error'
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed)
    // Also a stream that ends by itself, and one that starts again from "Opnieuw proberen".
    if (changed.has('state') && this.hasUpdated) {
      this.refocus = this.stopping || holdsFocus(this)
      this.stopping = false
    }
    if (changed.has('state') || changed.has('label')) {
      if (this.state === 'waiting') this.#waiting.say(this.label)
      else this.#waiting.clear()
    }
    if (!changed.has('text') && !changed.has('state') && !changed.has('message')) return
    const previous = (changed.get('text') as string | undefined) ?? ''
    const fresh =
      (changed.has('text') && !this.text.startsWith(previous)) ||
      (changed.has('state') && this.state === 'waiting')
    const spoken = fresh ? [] : [...this.spoken]
    if (fresh) this.said = 0

    const rest = this.text.slice(this.said)
    const end = this.ended ? rest.length : sentenceEnd(rest)
    if (end > 0) {
      const sentence = rest.slice(0, end).trim()
      if (sentence) spoken.push(sentence)
      this.said += end
    }
    if (changed.has('state') && this.state === 'stopped') spoken.push(STOPPED)
    if ((changed.has('state') || changed.has('message')) && this.state === 'error') {
      spoken.push(this.message || BROKEN)
    }
    if (fresh || spoken.length !== this.spoken.length) this.spoken = spoken
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed)
    if (!this.refocus) return
    this.refocus = false
    if (this.wentOn) return
    // The button's own root exists one update after this render.
    const button = this.renderRoot.querySelector<LintjeButton>(
      '.lintje-streaming-text__foot lintje-button',
    )
    if (button) {
      void button.updateComplete.then(() => {
        if (!this.wentOn) button.shadowRoot?.querySelector('button')?.focus()
      })
      return
    }
    // Waiting and done offer no button: the box takes the focus.
    this.renderRoot.querySelector<HTMLElement>('.lintje-streaming-text__box')?.focus()
  }

  /** The reader who went on to another field stays there. */
  private get wentOn(): boolean {
    const active = deepActiveElement()
    return active !== null && !standsIn(this, active)
  }

  private stop(): void {
    this.stopping = true
    this.emit('lintje-stop')
  }

  private renderBox(): TemplateResult | typeof nothing {
    if (this.state === 'waiting') {
      return html`<div class="lintje-streaming-text__box lintje-streaming-text__box--waiting" tabindex="-1">
        <lintje-spinner></lintje-spinner>
        <span class="lintje-streaming-text__waiting">${this.label}</span>
      </div>`
    }
    if (this.state === 'done') {
      return html`<div class="lintje-streaming-text__box" tabindex="-1">
        <slot><span class="lintje-streaming-text__plain">${this.text}</span></slot>
      </div>`
    }
    if (!this.text && this.state !== 'streaming') return nothing
    const streaming = this.state === 'streaming'
    return html`<div class="lintje-streaming-text__box" aria-busy=${streaming ? 'true' : 'false'}
      ><span class="lintje-streaming-text__plain">${this.text}</span>${
        streaming
          ? html`<span class="lintje-streaming-text__caret" aria-hidden="true"></span>`
          : nothing
      }</div
    >`
  }

  private renderFoot(): TemplateResult | typeof nothing {
    if (this.state === 'streaming') {
      return html`<div class="lintje-streaming-text__foot">
        <lintje-button
          class="lintje-streaming-text__stop"
          variant="secondary"
          size="compact"
          @click=${this.stop}
          >Stoppen</lintje-button
        >
      </div>`
    }
    if (this.state !== 'stopped' && this.state !== 'error') return nothing
    const error = this.state === 'error'
    return html`<div class="lintje-streaming-text__foot">
      <span
        class=${classMap({
          'lintje-streaming-text__note': true,
          'lintje-streaming-text__note--error': error,
        })}
        >${
          error
            ? html`${renderIcon(TONE_ICON.error, { className: 'lintje-streaming-text__mark' })}${
                this.message || BROKEN
              }`
            : STOPPED
        }</span
      >
      <lintje-button
        class="lintje-streaming-text__retry"
        variant="link"
        size="compact"
        @click=${() => this.emit('lintje-retry')}
        >Opnieuw proberen</lintje-button
      >
    </div>`
  }

  protected override render(): TemplateResult {
    // `aria-busy` goes on the visible box only: on an ancestor of the live region it would hold
    // back every sentence until the end.
    return html`<div
      class=${classMap({ 'lintje-streaming-text': true, 'lintje-streaming-text--plain': this.variant === 'plain' })}
    >
      ${this.renderBox()} ${this.renderFoot()}
      <div class="visually-hidden" aria-live="polite" aria-atomic="false">
        ${this.#waiting.text ? html`<p>${this.#waiting.text}</p>` : nothing}
        ${this.spoken.map((sentence) => html`<p>${sentence}</p>`)}
      </div>
    </div>`
  }
}

define('lintje-streaming-text', LintjeStreamingText)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-streaming-text': LintjeStreamingText
  }
}
