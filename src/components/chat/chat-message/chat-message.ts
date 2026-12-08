/**
 * `<lintje-chat-message>` — what the reader asked: a filled bar on the right, with the files sent
 * along above it. A message of only files is its chips, without a bar.
 *
 * Editing is the message's own state, in a `lintje-chat-composer`. It never changes its own text:
 * asking again is an event, and the host replaces the turn.
 *
 * Events: `lintje-message-edit` `{ turnId, text, terms }` (ask this instead, replacing the answer
 * and all after it), `lintje-editing-change` `{ turnId, editing }` (tells the holding view which
 * answers are about to be replaced).
 */
import { html, nothing, type PropertyDeclarations, type TemplateResult } from 'lit'
import { classMap } from 'lit/directives/class-map.js'
import { LintjeElement, define } from '../../../core/element'
import { shadowCss } from '../../../core/styles'
import '../../actions/icon-button/icon-button'
import '../../content/attachment/attachment'
import '../chat-composer/chat-composer'
import type { LintjeChatComposer } from '../chat-composer/chat-composer'
import { termParts, termWords } from '../shared/chat-terms'
import chatMessageCss from './chat-message.css?inline'
import type { ChatSourceData, ChatTermData, ChatTermRange, UploadFile } from '../../../types'

export class LintjeChatMessage extends LintjeElement {
  static override styles = shadowCss(chatMessageCss)

  static override properties: PropertyDeclarations = {
    text: { type: String },
    terms: { attribute: false },
    attachments: { attribute: false },
    time: { type: String },
    editable: { type: Boolean },
    editing: { type: Boolean, reflect: true },
    turnId: { type: String, attribute: 'turn-id' },
    vocabulary: { attribute: false },
    sources: { attribute: false },
  }

  /** The reader's question; an empty string omits the text bar. */
  text: string = ''
  /** Ranges in the question to mark as recognised or uncertain terms. */
  declare terms?: ChatTermRange[]
  /** What was sent along with the question. */
  declare attachments?: UploadFile[]
  /** When it was sent, as the host formats it ("08:20"). */
  declare time?: string
  /** Shows the action to edit the question. */
  editable: boolean = false
  /** Whether the question editor is open; set it to open it, and the element sets it as the reader edits. */
  editing: boolean = false
  /** The turn this message opens; it comes back in the events. */
  declare turnId?: string

  /** Terms offered as completions in the question editor. */
  declare vocabulary?: ChatTermData[]
  /** Sources available to the question editor. */
  declare sources?: ChatSourceData[]

  private async setEditing(editing: boolean): Promise<void> {
    this.editing = editing
    this.emitLocal('lintje-editing-change', { turnId: this.turnId ?? null, editing })
    await this.updateComplete
    // Focus goes into the frame, and back to the button that opened it.
    const target = this.renderRoot.querySelector<HTMLElement>(
      editing ? 'lintje-chat-composer' : '.lintje-chat-message__edit',
    )
    if (editing) await (target as LintjeChatComposer | null)?.updateComplete
    // The inner `<button>` takes focus, not its host element.
    ;(target?.shadowRoot?.querySelector<HTMLElement>('button') ?? target)?.focus()
  }

  protected override render(): TemplateResult {
    return this.editing ? this.renderEditing() : this.renderSent()
  }

  private renderSent(): TemplateResult {
    const files = this.attachments ?? []
    const text = this.text !== ''
    // "Jij: " leads, before the files too. The text comes first in the document and last on the
    // line, so a screen reader reads it before the edit button and the time.
    return html`${
      files.length
        ? html`<span class="visually-hidden">Jij: </span>
            <ul class="lintje-chat-message__attachments" role="list" aria-label="Bijlagen">
              ${files.map(
                (file) => html`<li class="lintje-chat-message__attachment">
                  <lintje-attachment .data=${file}></lintje-attachment>
                </li>`,
              )}
            </ul>`
        : nothing
    }<div class="lintje-chat-message">
      ${
        text
          ? html`<p class="lintje-chat-message__text">${this.renderText(files.length === 0)}</p>`
          : nothing
      }
      <div class="lintje-chat-message__meta">
        ${
          this.editable
            ? html`<lintje-icon-button
              class="lintje-chat-message__edit"
              icon="functioneel-bewerken"
              label="Vraag bewerken"
              variant="flat"
              @click=${() => this.setEditing(true)}
            ></lintje-icon-button>`
            : nothing
        }
        ${this.time ? html`<span class="lintje-chat-message__time">${this.time}</span>` : nothing}
      </div>
    </div>`
  }

  // No white space of the template's own: the bar keeps the reader's. The hidden words say what
  // the line under a term shows, as the question box does.
  private renderText(speaker: boolean): TemplateResult {
    const parts = termParts(this.text, this.terms).map((part) => {
      if (!part.term) return part.text
      const words = termWords(part.term)
      return html`<span
          class=${classMap({
            'lintje-chat-message__term': true,
            'is-uncertain': part.term.certain === false,
          })}
          title=${part.term.kind ?? nothing}
          >${part.text}</span
        >${words ? html`<span class="visually-hidden"> (${words})</span>` : nothing}`
    })
    return html`${speaker ? html`<span class="visually-hidden">Jij: </span>` : nothing}${parts}`
  }

  private renderEditing(): TemplateResult {
    return html`<div class="lintje-chat-message lintje-chat-message--editing">
      <div class="lintje-chat-message__head">
        <span class="lintje-chat-message__label">Jij, bewerken</span>
        ${this.time ? html`<span class="lintje-chat-message__time">${this.time}</span>` : nothing}
      </div>
      <lintje-chat-composer
        class="lintje-chat-message__frame"
        variant="edit"
        text=${this.text}
        .vocabulary=${this.vocabulary}
        .sources=${this.sources}
        @lintje-submit=${(event: CustomEvent<{ text: string; terms: ChatTermRange[] }>) => {
          event.stopPropagation()
          this.emit('lintje-message-edit', { turnId: this.turnId ?? null, ...event.detail })
          void this.setEditing(false)
        }}
        @lintje-cancel=${(event: Event) => {
          event.stopPropagation()
          void this.setEditing(false)
        }}
      ></lintje-chat-composer>
      <p class="lintje-chat-message__note">
        Het antwoord hieronder en alles wat erna kwam worden vervangen.
      </p>
    </div>`
  }
}

define('lintje-chat-message', LintjeChatMessage)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-chat-message': LintjeChatMessage
  }
}
