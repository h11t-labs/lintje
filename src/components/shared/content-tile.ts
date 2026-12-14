/**
 * What the content tiles (chart, map, graph, data table) share: the expand action, and the
 * states of an element that stands on the page without its tile (`plain`).
 * The content is rendered a second time in `<lintje-modal>`, owned by the element that has the
 * data. The modal's events stop here, like the tile's own, so one action is one line in a log.
 */
import { html, nothing, type CSSResult, type PropertyDeclarations, type TemplateResult } from 'lit'
import { shadowCss } from '../../core/styles'
import { LintjeGridItemElement } from './grid-item-element'
import { LiveMessage } from './live-message'
import { emptyStateBlockStyles, renderEmptyStateBlock } from './empty-state-block'
import { EMPTY_TEXT, ERROR_TEXT, LOADING_TEXT } from '../layout/tile/tile'
import type { AnnouncementData, ContentState } from '../../types'
import contentStateCss from './content-state.css?inline'
import '../overlays/modal/modal'
import '../feedback/announcement/announcement'

/** What `renderPlainState()` draws with: the tile's empty and error. */
export const plainStateStyles: CSSResult[] = [shadowCss(contentStateCss), emptyStateBlockStyles]

export interface ExpandModalOptions {
  heading?: string
  subtitle?: string
  footnote?: string
  /** Writes the CSV; without it the button stays away. */
  csv?: () => void
  /** Writes the PNG — only for content that is an svg. */
  png?: () => void
}

export interface PlainOptions extends ContentState {
  notice?: AnnouncementData
  /** The skeleton while it loads. */
  skeleton: unknown
  /** Draws the content once it is ready. */
  content: () => unknown
}

export class LintjeContentTileElement extends LintjeGridItemElement {
  static override properties: PropertyDeclarations = {
    expanded: { state: true },
  }

  expanded: boolean = false

  readonly #plainLive = new LiveMessage(this)
  #plainFilled = false
  #plainFrame = 0

  override disconnectedCallback(): void {
    if (this.#plainFrame) cancelAnimationFrame(this.#plainFrame)
    this.#plainFrame = 0
    super.disconnectedCallback()
  }

  /**
   * Without a tile the element says it loads itself. Called from `willUpdate` with the state
   * before and after, so a `data` that stays loading is not read out again; once loaded, the
   * words go, so a reader who browses does not find them beside the content.
   */
  protected sayPlainLoading(state: ContentState['state'], previous: ContentState['state']): void {
    if (state === 'loading') {
      if (previous !== 'loading') this.#plainLive.say(LOADING_TEXT)
    } else if (previous === 'loading') this.#plainLive.clear()
  }

  /**
   * The content on the page, without a tile: the notice above it, and loading, empty and error
   * as the tile shows them. The live region stands outside the switch of states, as the tile's
   * does: one that comes in with its words is not read out.
   */
  protected renderPlain(options: PlainOptions): TemplateResult {
    const { state = 'ready', notice, skeleton, content } = options
    const stated = this.renderPlainState(options)
    const shown = state === 'loading' ? skeleton : stated === nothing ? content() : stated
    return html`<div class="lintje-plain">
        ${notice ? html`<lintje-announcement .data=${notice}></lintje-announcement>` : nothing}
      ${shown}
      <span class="visually-hidden" role="status">${this.#plainLive.text}</span>
    </div>`
  }

  /**
   * Empty or error without a tile, in the tile's form: its words when there is no message, and the
   * last known value under the error; `nothing` in any other state. Call it on every render
   * without a tile, so an empty state that comes back is announced again. Needs
   * `plainStateStyles`.
   */
  protected renderPlainState(options: ContentState): TemplateResult | typeof nothing {
    const { state, message, lastKnown } = options
    if (state === 'empty') {
      // A region that arrives with its words is not announced: drawn empty, filled a frame later.
      if (!this.#plainFilled && !this.#plainFrame)
        this.#plainFrame = requestAnimationFrame(() => {
          this.#plainFrame = 0
          this.#plainFilled = true
          this.requestUpdate()
        })
      return html`<div class="lintje-chart-state lintje-chart-state--empty">
        ${renderEmptyStateBlock({
          text: message || EMPTY_TEXT,
          compact: true,
          status: true,
          filled: this.#plainFilled,
        })}
      </div>`
    }
    this.#plainFilled = false
    if (this.#plainFrame) cancelAnimationFrame(this.#plainFrame)
    this.#plainFrame = 0
    if (state !== 'error') return nothing
    return html`<div class="lintje-chart-state lintje-chart-state--error">
      <lintje-announcement
        .data=${{ kind: 'error', text: message || ERROR_TEXT, live: true }}
      ></lintje-announcement>
      ${lastKnown ? html`<div class="lintje-chart-state__last-known">${lastKnown}</div>` : nothing}
    </div>`
  }

  protected expand(open: boolean): void {
    if (this.expanded === open) return
    this.expanded = open
    this.expandChanged(open)
  }

  /** Hook for what an element sets up or tears down when the modal opens or closes. */
  protected expandChanged(_open: boolean): void {}

  protected renderExpandModal(content: unknown, options: ExpandModalOptions): TemplateResult {
    const { heading, subtitle, footnote, csv, png } = options
    return html`<lintje-modal
      .open=${this.expanded}
      heading=${heading ?? 'Vergroot'}
      subtitle=${subtitle ?? nothing}
      .csv=${csv !== undefined}
      .png=${png !== undefined}
      @lintje-close=${(event: Event) => {
        event.stopPropagation()
        this.expand(false)
      }}
      @lintje-download-csv=${(event: Event) => {
        event.stopPropagation()
        csv?.()
      }}
      @lintje-download-png=${(event: Event) => {
        event.stopPropagation()
        png?.()
      }}
    >
      ${content}${footnote ? html`<span slot="footer">${footnote}</span>` : nothing}
    </lintje-modal>`
  }
}
