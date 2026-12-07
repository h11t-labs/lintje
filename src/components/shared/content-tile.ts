/**
 * What the content tiles (chart, map, graph, data table) share: the expand action, and the
 * states of an element that stands on the page without its tile (`plain`).
 * The content is rendered a second time in `<lintje-modal>`, owned by the element that has the
 * data. The modal's events stop here, like the tile's own, so one action is one line in a log.
 */
import { html, nothing, type PropertyDeclarations, type TemplateResult } from 'lit'
import { LintjeGridItemElement } from './grid-item-element'
import { LiveMessage } from './live-message'
import { EMPTY_TEXT, ERROR_TEXT, LOADING_TEXT } from '../layout/tile/tile'
import type { AnnouncementData, ContentState } from '../../types'
import '../overlays/modal/modal'
import '../feedback/announcement/announcement'
import '../feedback/empty-state/empty-state'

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
    const { state = 'ready', message, notice, skeleton, content } = options
    const shown =
      state === 'loading'
        ? skeleton
        : state === 'empty'
          ? html`<lintje-empty-state compact status text=${message || EMPTY_TEXT}></lintje-empty-state>`
          : state === 'error'
            ? html`<lintje-announcement
                compact
                .data=${{ kind: 'error', text: message || ERROR_TEXT, live: true }}
              ></lintje-announcement>`
            : content()
    return html`<div class="lintje-plain">
        ${notice ? html`<lintje-announcement compact .data=${notice}></lintje-announcement>` : nothing}
      ${shown}
      <span class="visually-hidden" role="status">${this.#plainLive.text}</span>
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
