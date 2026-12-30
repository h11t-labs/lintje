/**
 * `<lintje-page-feedback>` — the question under a text whether it helped: one line with Ja and
 * Nee, under a line of its own. Nee opens a field on the same spot for what the reader missed,
 * optional, with Verstuur; after either answer the reader gets a thanks. It belongs to the text,
 * so it stands at its end, not in the foot of the page.
 *
 * The focus goes along: to the field after Nee, to the thanks after the last step. A host that
 * reuses the tag on another page sets `state` back to `ask`.
 *
 * Events: `lintje-feedback` `{ helpful: boolean }` (Ja or Nee, at once),
 * `lintje-feedback-comment` `{ comment: string }` (Verstuur with something in the field).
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
import { iconStyles, renderIcon } from '../../../icons/render'
import screenOnlyCss from '../../shared/screen-only.css?inline'
import { statusIcon } from '../../shared/tone'
import '../../actions/button/button'
import '../../inputs/textarea/textarea'
import type { LintjeTextarea } from '../../inputs/textarea/textarea'
import pageFeedbackCss from './page-feedback.css?inline'

export type PageFeedbackState = 'ask' | 'comment' | 'done'

export class LintjePageFeedback extends LintjeElement {
  static override styles = [iconStyles, shadowCss(pageFeedbackCss), shadowCss(screenOnlyCss)]

  static override properties: PropertyDeclarations = {
    question: { type: String },
    state: { type: String, reflect: true },
  }

  /** The question beside Ja and Nee; shorter where the text is short ("Had u hier iets aan?"). */
  question: string = 'Heeft deze informatie u geholpen?'
  /** Where the reader is: the question, the field after Nee, or the thanks. */
  state: PageFeedbackState = 'ask'

  #comment = ''
  /** Set by an answer, so the focus follows only what the reader did. */
  #moved = false

  private answer(helpful: boolean): void {
    this.emit('lintje-feedback', { helpful })
    this.#moved = true
    this.state = helpful ? 'done' : 'comment'
  }

  private send(): void {
    const comment = this.#comment.trim()
    if (comment) this.emit('lintje-feedback-comment', { comment })
    this.#comment = ''
    this.#moved = true
    this.state = 'done'
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed)
    // What was typed belongs to the page it was typed on.
    if (changed.has('state') && this.state === 'ask') this.#comment = ''
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed)
    if (!changed.has('state') || !this.#moved) return
    this.#moved = false
    const field = this.renderRoot.querySelector<LintjeTextarea>('lintje-textarea')
    // The field draws its own control first; the thanks is there at once.
    if (field) void field.updateComplete.then(() => field.focus({ preventScroll: true }))
    else
      this.renderRoot
        .querySelector<HTMLElement>('.lintje-page-feedback__thanks')
        ?.focus({ preventScroll: true })
  }

  private renderAsk(): TemplateResult {
    return html`<div class="lintje-page-feedback__ask">
      <p class="lintje-page-feedback__question">${this.question}</p>
      <div class="lintje-page-feedback__answers">
        <lintje-button @click=${() => this.answer(true)}>Ja</lintje-button>
        <lintje-button @click=${() => this.answer(false)}>Nee</lintje-button>
      </div>
    </div>`
  }

  private renderComment(): TemplateResult {
    return html`<div class="lintje-page-feedback__form">
      <p class="lintje-page-feedback__question">U koos Nee. Wat kunnen we beter maken?</p>
      <lintje-textarea
        label="Wat miste u?"
        optional
        description="Laat geen naam, adres of andere persoonsgegevens achter."
        .value=${this.#comment}
        @lintje-change=${(event: CustomEvent<{ value: string }>) => {
          event.stopPropagation()
          this.#comment = event.detail.value
        }}
      ></lintje-textarea>
      <div>
        <lintje-button variant="primary" @click=${() => this.send()}>Verstuur</lintje-button>
      </div>
    </div>`
  }

  private renderDone(): TemplateResult {
    return html`<p class="lintje-page-feedback__thanks" tabindex="-1">
      <span class="lintje-page-feedback__icon"
        >${renderIcon(statusIcon('success', this.isNewStyle), { size: 24 })}</span
      >Bedankt voor uw reactie.
    </p>`
  }

  protected override render(): TemplateResult | typeof nothing {
    return html`<div class="lintje-page-feedback">
      ${
        this.state === 'done'
          ? this.renderDone()
          : this.state === 'comment'
            ? this.renderComment()
            : this.renderAsk()
      }
    </div>`
  }
}

define('lintje-page-feedback', LintjePageFeedback)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-page-feedback': LintjePageFeedback
  }
}
