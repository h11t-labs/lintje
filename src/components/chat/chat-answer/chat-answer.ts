/**
 * `<lintje-chat-answer>` — what the assistant answered, as a list of existing blocks.
 *
 * It draws none of the blocks itself: a block still to come is that block with `state: 'loading'`.
 * The thumbs and "Gekopieerd" are its own state; it stores nothing of the conversation. The events
 * of its strip, suggestions and blocks pass through unchanged.
 *
 * Events: `lintje-answer-retry` `{ turnId }`, `lintje-answer-rate` `{ turnId, rating, reason }`
 * (`rating` is `'up'`, `'down'` or `null` when taken back; a `'down'` comes again with the
 * `reason` once the reader picks one).
 */
import {
  html,
  nothing,
  type PropertyDeclarations,
  type PropertyValues,
  type TemplateResult,
} from 'lit'
import { LintjeElement, define } from '../../../core/element'
import { focusTarget, holdsFocus } from '../../../core/focus'
import { shadowCss } from '../../../core/styles'
import '../../actions/button/button'
import '../../actions/icon-button/icon-button'
import '../../feedback/spinner/spinner'
import '../../feedback/announcement/announcement'
import '../../charts/chart/chart'
import '../chat-steps/chat-steps'
import '../chat-strip/chat-strip'
import '../chat-suggestions/chat-suggestions'
import '../../tables/data-table/data-table'
import '../../charts/kpi-row/kpi-row'
import '../../content/prose/prose'
import '../../content/attachment/attachment'
import { ANNOUNCE_GAP, COPIED_FOR, copyText } from '../../shared/copied'
import { sentenceEnd } from '../../shared/sentence-end'
import chatAnswerCss from './chat-answer.css?inline'
import type {
  AnnouncementData,
  ChatAnswerState,
  ChatBlock,
  ChatStepsData,
  ChatStripData,
  ChatSuggestion,
} from '../../../types'

export type ChatRating = 'up' | 'down'

const REASONS = ['Klopt niet', 'Niet wat ik vroeg', 'Onduidelijk']

export class LintjeChatAnswer extends LintjeElement {
  static override styles = shadowCss(chatAnswerCss)

  static override properties: PropertyDeclarations = {
    state: { type: String, reflect: true },
    lead: { type: String },
    text: { type: String },
    blocks: { attribute: false },
    strip: { attribute: false },
    status: { type: String },
    steps: { attribute: false },
    error: { attribute: false },
    followUps: { attribute: false },
    current: { type: Boolean, reflect: true },
    turnId: { type: String, attribute: 'turn-id' },
    rating: { state: true },
    reasonGiven: { state: true },
    note: { state: true },
    spoken: { state: true },
  }

  /** The answer's state; defaults to `ready`, which shows the finished answer's actions. */
  state: ChatAnswerState = 'ready'
  /** The first sentence, drawn bold. */
  declare lead?: string
  /** The answer's main prose, after the lead and before any blocks. */
  declare text?: string
  /** Additional blocks of the answer, in display order. */
  declare blocks?: ChatBlock[]
  /** The strip of values, choices and expandable details shown when the answer is `ready`. */
  declare strip?: ChatStripData
  /** `streaming`: the step that is running; not drawn when `steps` has one. */
  declare status?: string
  /** What the assistant did, above the text in every state; its running step is the status. */
  declare steps?: ChatStepsData
  /** `error`: what went wrong, and the way out in words. */
  declare error?: { title?: string; text: string }
  /** Suggested next questions; drawn on the current answer only. */
  declare followUps?: ChatSuggestion[]
  /** The latest answer: only it can be retried, changed through its strip or followed up. */
  current: boolean = false
  /** The turn this answers; it comes back in the events. */
  declare turnId?: string

  rating: ChatRating | null = null
  reasonGiven: boolean = false
  note: string = ''
  /** The sentences of a streamed answer, spoken from a status region beside the text. */
  spoken: string[] = []

  /** This answer streamed here, so its text is spoken from `spoken`, not from the log. */
  #streamed = false
  #said = 0
  /** The words `#said` counts in. */
  #heard = ''
  #noteTimer: ReturnType<typeof setTimeout> | undefined
  #noteGap: ReturnType<typeof setTimeout> | undefined

  override disconnectedCallback(): void {
    clearTimeout(this.#noteTimer)
    clearTimeout(this.#noteGap)
    super.disconnectedCallback()
  }

  private get spokenText(): string {
    return [this.lead, this.text].filter(Boolean).join(' ')
  }

  // The log would read every word as it lands; whole sentences go to the status region instead.
  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed)
    // Another answer comes in the place of the one the reader rated.
    const said = [changed.has('lead') ? changed.get('lead') : this.lead]
      .concat(changed.has('text') ? changed.get('text') : this.text)
      .filter(Boolean)
      .join(' ')
    const another =
      (changed.has('state') && this.state === 'streaming') || !this.spokenText.startsWith(said)
    if (another && (this.rating || this.reasonGiven)) {
      this.rating = null
      this.reasonGiven = false
      this.say('')
    }
    if (!changed.has('state') && !changed.has('lead') && !changed.has('text')) return
    const words = this.spokenText
    // Text replaced in place, not continued, is spoken from its start again.
    const fresh =
      (changed.has('state') && this.state === 'streaming') ||
      !words.startsWith(this.#heard.slice(0, this.#said))
    this.#heard = words
    if (fresh && (this.#streamed || this.state === 'streaming')) {
      this.#streamed = true
      this.#said = 0
      this.spoken = []
    }
    if (!this.#streamed || this.state === 'error') return
    const rest = words.slice(this.#said)
    const end = this.state === 'streaming' ? sentenceEnd(rest) : rest.length
    const sentence = rest.slice(0, end).trim()
    this.#said += end
    if (sentence) this.spoken = [...this.spoken, sentence]
  }

  private get detail(): { turnId: string | null } {
    return { turnId: this.turnId ?? null }
  }

  private get plainText(): string {
    const prose = (this.blocks ?? []).map((block) => (block.kind === 'prose' ? block.text : ''))
    return [[this.lead, this.text].filter(Boolean).join(' '), ...prose].filter(Boolean).join('\n\n')
  }

  /** The same words again are emptied first, so a screen reader hears them again. */
  private say(note: string, clearAfter?: number): void {
    clearTimeout(this.#noteTimer)
    clearTimeout(this.#noteGap)
    if (clearAfter) this.#noteTimer = setTimeout(() => (this.note = ''), clearAfter)
    if (note && note === this.note) {
      this.note = ''
      this.#noteGap = setTimeout(() => (this.note = note), ANNOUNCE_GAP)
    } else this.note = note
  }

  private async copy(): Promise<void> {
    try {
      await copyText(this.plainText)
      this.say('Gekopieerd', COPIED_FOR)
    } catch {
      this.say('Kopiëren is niet gelukt')
    }
  }

  private rate(rating: ChatRating): void {
    this.rating = this.rating === rating ? null : rating
    this.reasonGiven = false
    this.say('')
    this.emit('lintje-answer-rate', { ...this.detail, rating: this.rating, reason: null })
  }

  private giveReason(reason: string): void {
    // The reasons leave with the focus on one of them: it goes to the thumb they answer.
    const reasons = this.renderRoot.querySelector('.lintje-chat-answer__reasons')
    const down = this.renderRoot.querySelector<HTMLElement>('[label="Slecht antwoord"]')
    if (reasons && down && holdsFocus(reasons)) focusTarget(down).focus()
    this.reasonGiven = true
    this.say('Bedankt, doorgegeven.')
    this.emit('lintje-answer-rate', { ...this.detail, rating: 'down', reason })
  }

  private retry(): void {
    this.emit('lintje-answer-retry', this.detail)
  }

  protected override render(): TemplateResult {
    const state = this.state
    const finished = state === 'ready'
    return html`<article class="lintje-chat-answer">
      <div class="lintje-chat-answer__body">
        ${
          this.steps
            ? html`<lintje-chat-steps
              class="lintje-chat-answer__steps"
              .items=${this.steps.items}
              duration=${this.steps.duration ?? nothing}
            ></lintje-chat-steps>`
            : nothing
        }
        ${state === 'error' ? this.renderError() : this.renderText()}
        <div class="visually-hidden" role="status" aria-atomic="false">
          ${this.spoken.map((sentence) => html`<p>${sentence}</p>`)}
        </div>
        ${
          finished && this.strip
            ? html`<lintje-chat-strip
              turn-id=${this.turnId ?? nothing}
              .items=${this.strip.items}
              .details=${this.strip.details}
              details-label=${this.strip.detailsLabel ?? nothing}
              ?disabled=${!this.current}
            ></lintje-chat-strip>`
            : nothing
        }
        ${this.renderBlocks()}
        ${
          state === 'streaming' && !this.steps?.items.length
            ? html`<lintje-spinner
              class="lintje-chat-answer__status"
              label=${this.status ?? 'Antwoord schrijven'}
            ></lintje-spinner>`
            : nothing
        }
        ${
          state === 'stopped'
            ? html`<p class="lintje-chat-answer__stopped">Antwoord gestopt.</p>`
            : nothing
        }
        ${finished ? this.renderActions() : nothing}
      </div>
      ${
        finished && this.current
          ? html`<lintje-chat-suggestions
            turn-id=${this.turnId ?? nothing}
            label="Jij, als vervolgvraag"
            .items=${this.followUps}
          ></lintje-chat-suggestions>`
          : nothing
      }
    </article>`
  }

  private renderText(): TemplateResult {
    // Off for the log once it streams here; `aria-busy` alone is not heard by every reader.
    return html`<lintje-prose
      class="lintje-chat-answer__text"
      aria-live=${this.#streamed ? 'off' : nothing}
      aria-busy=${this.state === 'streaming' ? 'true' : nothing}
    >
      <p>
        <span class="visually-hidden">Assistent: </span>${
          this.lead
            ? html`<strong class="lintje-chat-answer__lead">${this.lead}</strong> `
            : nothing
        }${this.text ?? nothing}
      </p>
    </lintje-prose>`
  }

  private renderError(): TemplateResult {
    const notice: AnnouncementData = {
      kind: 'error',
      // The answer failed just now: the announcement is a live region, so it is spoken.
      live: true,
      title: this.error?.title ?? 'Het antwoord is niet geladen',
      text:
        this.error?.text ??
        'Je vraag staat er nog: probeer het opnieuw, of stel een kortere vraag.',
    }
    return html`<span class="visually-hidden">Assistent: </span>
      <lintje-announcement .data=${notice}>
        ${
          this.current
            ? html`<lintje-button
              class="lintje-chat-answer__retry"
              slot="action"
              variant="secondary"
              size="compact"
              icon="functioneel-refresh"
              @click=${() => this.retry()}
              >Opnieuw proberen</lintje-button
            >`
            : nothing
        }
      </lintje-announcement>`
  }

  private renderBlocks(): TemplateResult | typeof nothing {
    const blocks = this.blocks ?? []
    if (!blocks.length) return nothing
    return html`<div
      class="lintje-chat-answer__blocks"
      aria-busy=${this.state === 'streaming' ? 'true' : nothing}
    >
      ${blocks.map((block) => {
        switch (block.kind) {
          case 'prose':
            return html`<lintje-prose .html=${block.html} .text=${block.text}></lintje-prose>`
          case 'kpi-row':
            return html`<lintje-kpi-row .data=${block.data}></lintje-kpi-row>`
          case 'chart':
            return html`<lintje-chart
              span=${block.data.span ?? nothing}
              .data=${block.data}
            ></lintje-chart>`
          case 'data-table':
            return html`<lintje-data-table
              span=${block.data.span ?? nothing}
              .data=${block.data}
            ></lintje-data-table>`
          case 'attachments':
            return html`<ul class="lintje-chat-answer__attachments" role="list" aria-label="Bijlagen">
              ${block.items.map(
                (file) => html`<li class="lintje-chat-answer__attachment">
                  <lintje-attachment .data=${file}></lintje-attachment>
                </li>`,
              )}
            </ul>`
        }
      })}
    </div>`
  }

  private renderActions(): TemplateResult {
    const askReason = this.rating === 'down' && !this.reasonGiven
    return html`<div class="lintje-chat-answer__actions">
        <lintje-icon-button
          icon="functioneel-kopieren"
          label="Antwoord kopiëren"
          variant="flat"
          @click=${() => this.copy()}
        ></lintje-icon-button>
        <lintje-icon-button
          icon="lichaam-duim-omhoog"
          label="Goed antwoord"
          variant="flat"
          .pressed=${this.rating === 'up'}
          ?active=${this.rating === 'up'}
          @click=${() => this.rate('up')}
        ></lintje-icon-button>
        <lintje-icon-button
          icon="lichaam-duim-omlaag"
          label="Slecht antwoord"
          variant="flat"
          .pressed=${this.rating === 'down'}
          ?active=${this.rating === 'down'}
          @click=${() => this.rate('down')}
        ></lintje-icon-button>
        ${
          this.current
            ? html`<lintje-icon-button
              icon="functioneel-refresh"
              label="Opnieuw beantwoorden"
              variant="flat"
                  @click=${() => this.retry()}
            ></lintje-icon-button>`
            : nothing
        }
        <span class="lintje-chat-answer__note" role="status">${this.note}</span>
      </div>
      ${
        askReason
          ? html`<div
            class="lintje-chat-answer__reasons"
            role="group"
            aria-labelledby="reasons"
          >
            <span id="reasons" class="lintje-chat-answer__reasons-label">Wat was er mis?</span>
            ${REASONS.map(
              (reason) => html`<lintje-button
                variant="secondary"
                size="compact"
                @click=${() => this.giveReason(reason)}
                >${reason}</lintje-button
              >`,
            )}
          </div>`
          : nothing
      }`
  }
}

define('lintje-chat-answer', LintjeChatAnswer)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-chat-answer': LintjeChatAnswer
  }
}
