/**
 * `<lintje-app-search>` — one search field over everything in an application, opened with `/`.
 *
 * The host holds `open`, `groups` and `busy`: the element asks to be opened and closed, and
 * searches nothing itself. It is a dialog that traps the focus; below 768 px it opens from below
 * as a sheet.
 *
 * Events: `lintje-open`, `lintje-search` `{ query: string }` (the term), `lintje-navigate` `{ href }`,
 * `lintje-action` `{ value }` (the row's id), `lintje-close`
 * `{ reason: 'escape' | 'scrim' | 'button' | 'choice' | 'viewport' }`.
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
import { MediaController, MOBILE } from '../../../core/media'
import { registerShortcut } from '../../../core/shortcuts'
import { shadowCss } from '../../../core/styles'
import { iconStyles, renderIcon } from '../../../icons/render'
import { DialogHold, ScrimClick } from '../../shared/dialog'
import { Debounce } from '../../shared/debounce'
import '../../feedback/spinner/spinner'
import appSearchCss from './app-search.css?inline'
import dialogCloseCss from '../../shared/dialog-close.css?inline'
import sheetCss from '../../shared/sheet.css?inline'
import { SheetLeave, renderSheetHead } from '../../shared/sheet'
import keyCss from '../../shared/key.css?inline'
import { isPlainClick } from '../../../core/links'
import { titleWhenCut } from '../../shared/cut-text'
import { noResultsText, resultsText, splitMatch } from '../../shared/search-text'
import { uniqueId } from '../../../core/id'

export interface SearchResult {
  /** What `lintje-action` carries as `value`. */
  id: string
  label: string
  /** The language of the label and the description when it is not the page's (`pl`), as `lang` on them. */
  lang?: string
  /** A fact on the right in the muted colour: a duration, a date. */
  meta?: string
  /**
   * A line under the label, cut after two lines: where the term stands in the text. The host
   * passes a fragment around the term, or the term may fall beyond the cut.
   */
  description?: string
  /** The result is a page: a choice sends `lintje-navigate`. */
  href?: string
}

export interface SearchGroup {
  label: string
  items: SearchResult[]
}

export type AppSearchCloseReason = 'escape' | 'scrim' | 'button' | 'choice' | 'viewport'

/** Milliseconds after the last keystroke before `lintje-search` is sent. */
export const SEARCH_DELAY = 200

// One `/` for the page, however many searches it holds: the latest connected one asks to open.
const connected: LintjeAppSearch[] = []
let unregisterSlash: (() => void) | null = null

/** What the live region says; while busy the spinner's own status speaks. */
export function resultsMessage(count: number, query: string, busy: boolean): string {
  if (busy) return ''
  if (count === 0) return query.trim() ? noResultsText(query) : ''
  return resultsText(count)
}

export class LintjeAppSearch extends LintjeElement {
  static override styles = [
    iconStyles,
    shadowCss(dialogCloseCss),
    shadowCss(keyCss),
    shadowCss(appSearchCss),
    shadowCss(sheetCss),
  ]

  static override properties: PropertyDeclarations = {
    open: { type: Boolean, reflect: true },
    label: { type: String },
    query: { type: String },
    busy: { type: Boolean, reflect: true },
    loading: { type: Boolean },
    groups: { attribute: false },
    active: { state: true },
  }

  /** The owner's: the element asks to be opened and closed and never does either itself. */
  open: boolean = false
  /** The field's accessible name. */
  label: string = 'Zoeken'
  /** Current search text; typing sends it in `lintje-search` after a short delay. */
  query: string = ''
  /** The host is answering a search: a spinner, and the results wait. */
  busy: boolean = false
  /** @deprecated The old name of `busy`; it sets that until 1.0.0. */
  declare loading?: boolean
  /** Groups of results supplied by the host for the current query. */
  groups: SearchGroup[] = []
  /** The chosen row across all groups; -1 is none. */
  protected active: number = -1

  readonly #mobile = new MediaController(this, MOBILE)
  readonly #leave = new SheetLeave(
    this,
    () => this.open,
    () => this.#mobile.matches,
  )
  readonly #debounce = new Debounce(this, SEARCH_DELAY)
  // The field is a native `<input>` in this root: `aria-controls` and `aria-activedescendant`
  // cannot cross a root.
  readonly #id = uniqueId('lintje-app-search')
  readonly #scrim = new ScrimClick()
  readonly #hold = new DialogHold(() => this.close('escape'))
  #wasMobile: boolean | null = null

  private get results(): SearchResult[] {
    return this.groups.flatMap((group) => group.items)
  }

  private get input(): HTMLInputElement | null {
    return this.renderRoot.querySelector<HTMLInputElement>('.lintje-app-search__input')
  }

  private optionId(index: number): string {
    return `${this.#id}-option-${index}`
  }

  override connectedCallback(): void {
    super.connectedCallback()
    // Moved on the page while open: the disconnect let go of the focus and the scroll.
    if (this.open && this.hasUpdated) this.requestUpdate()
    connected.push(this)
    unregisterSlash ??= registerShortcut({
      keys: '/',
      description: 'Zoeken',
      handler: () => connected.at(-1)?.askOpen(),
    })
  }

  override disconnectedCallback(): void {
    const index = connected.indexOf(this)
    if (index !== -1) connected.splice(index, 1)
    if (!connected.length) {
      unregisterSlash?.()
      unregisterSlash = null
    }
    this.#release()
    super.disconnectedCallback()
  }

  private askOpen(): void {
    if (!this.open) this.emit('lintje-open')
  }

  private close(reason: AppSearchCloseReason): void {
    this.emit('lintje-close', { reason })
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed)
    if (changed.has('loading') && this.loading != null) this.busy = this.loading
    // Every sheet closes when the viewport widens; the host holds `open`, so this asks.
    if (this.#wasMobile === true && !this.#mobile.matches && this.open) {
      this.#release()
      this.close('viewport')
    }
    this.#wasMobile = this.#mobile.matches
    if (changed.has('groups') || changed.has('busy') || changed.has('loading')) {
      this.active = !this.busy && this.results.length ? 0 : -1
    }
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed)
    if (this.open && !this.#hold.held) this.#open()
    else if (!this.open && this.#hold.held) this.#release()
    if ((changed as PropertyValues).has('active') && this.active >= 0) {
      this.renderRoot
        .querySelector(`#${this.optionId(this.active)}`)
        ?.scrollIntoView?.({ block: 'nearest' })
    }
  }

  #open(): void {
    const dialog = this.renderRoot.querySelector<HTMLElement>('.lintje-app-search')
    if (dialog) this.#hold.hold(dialog, { focus: this.input ?? true })
  }

  #release(): void {
    if (!this.#hold.held) return
    this.#debounce.cancel()
    this.#hold.release()
  }

  private onInput(event: Event): void {
    this.query = (event.target as HTMLInputElement).value
    this.#debounce.schedule(() => this.emit('lintje-search', { query: this.query }))
  }

  private onFieldKeydown(event: KeyboardEvent): void {
    const count = this.results.length
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        if (count) this.active = Math.min(this.active + 1, count - 1)
        return
      case 'ArrowUp':
        event.preventDefault()
        if (count) this.active = Math.max(this.active - 1, 0)
        return
      case 'Home':
      case 'End':
        // Without results they keep moving the caret in the field.
        if (!count) return
        event.preventDefault()
        this.active = event.key === 'Home' ? 0 : count - 1
        return
      case 'Enter': {
        // The key ends the word being composed.
        if (event.isComposing) return
        event.preventDefault()
        // The rows still answer the previous term: search first, choose nothing.
        if (this.#debounce.pending) return this.#debounce.flush()
        const item = this.results[this.active]
        if (item && !this.busy) this.choose(item)
      }
    }
  }

  private choose(item: SearchResult, event?: MouseEvent): void {
    if (item.href) {
      if (event && !isPlainClick(event)) return
      this.followLink(item.href, event)
    } else {
      this.emit('lintje-action', { value: item.id })
    }
    this.close('choice')
  }

  private renderLabel(label: string): TemplateResult {
    const parts = splitMatch(label, this.query)
    if (!parts) return html`${label}`
    return html`${parts[0]}<strong class="lintje-app-search__match">${parts[1]}</strong>${parts[2]}`
  }

  private renderOption(item: SearchResult, index: number): TemplateResult {
    const active = index === this.active
    const classes = classMap({ 'lintje-app-search__option': true, 'is-active': active })
    const label = html`<span
      class="lintje-app-search__label"
      lang=${item.lang || nothing}
      @pointerenter=${titleWhenCut}
      >${this.renderLabel(item.label)}</span
    >`
    const content = html`${
      item.description
        ? html`<span class="lintje-app-search__text"
          >${label}<span class="lintje-app-search__description" lang=${item.lang || nothing}
            >${this.renderLabel(item.description)}</span
          ></span
        >`
        : label
    }${item.meta ? html`<span class="lintje-app-search__meta">${item.meta}</span>` : nothing}`
    const onClick = (event: MouseEvent): void => this.choose(item, event)
    return item.href
      ? html`<a
          id=${this.optionId(index)}
          class=${classes}
          role="option"
          aria-selected=${String(active)}
          tabindex="-1"
          href=${item.href}
          @click=${onClick}
          >${content}</a
        >`
      : html`<div
          id=${this.optionId(index)}
          class=${classes}
          role="option"
          aria-selected=${String(active)}
          @click=${onClick}
        >
          ${content}
        </div>`
  }

  private renderResults(): TemplateResult {
    let index = 0
    const listId = `${this.#id}-list`
    const count = this.results.length
    const term = this.query.trim()
    return html`
      ${
        this.busy
          ? html`<div class="lintje-app-search__busy">
            <lintje-spinner label="Zoeken"></lintje-spinner>
          </div>`
          : !count && term
            ? html`<p class="lintje-app-search__empty">${noResultsText(term)}</p>`
            : nothing
      }
      <div
        id=${listId}
        class="lintje-app-search__list"
        role="listbox"
        aria-label="Resultaten"
        ?hidden=${this.busy || !count}
      >
        ${this.groups.map((group, position) => {
          if (!group.items.length) return nothing
          const headId = `${this.#id}-group-${position}`
          return html`<div class="lintje-app-search__group" role="group" aria-labelledby=${headId}>
            <div id=${headId} class="lintje-app-search__heading">${group.label}</div>
            ${group.items.map((item) => this.renderOption(item, index++))}
          </div>`
        })}
      </div>
    `
  }

  protected override render(): TemplateResult | typeof nothing {
    const leaving = this.#leave.leaving
    if (!this.open && !leaving) return nothing
    const sheet = this.#mobile.matches
    const listId = `${this.#id}-list`
    const count = this.results.length
    const expanded = !this.busy && count > 0
    const dialog = html`<div
        class=${classMap({ 'lintje-app-search': true, 'lintje-sheet': sheet, 'is-leaving': leaving })}
        role=${leaving ? nothing : 'dialog'}
        aria-modal=${leaving ? nothing : 'true'}
        aria-label="Zoeken"
        tabindex="-1"
        ?inert=${leaving}
        @animationend=${this.#leave.end}
        @click=${(event: Event) => event.stopPropagation()}
      >
        ${
          sheet
            ? renderSheetHead({
                title: 'Zoeken',
                className: 'lintje-app-search__header',
                closeClass: 'lintje-app-search__close',
                onClose: () => this.close('button'),
              })
            : nothing
        }
        <div class="lintje-app-search__field">
          ${renderIcon('functioneel-zoek', { size: 18, className: 'lintje-app-search__icon' })}
          <input
            class="lintje-app-search__input"
            type="search"
            role="combobox"
            autocomplete="off"
            spellcheck="false"
            aria-label=${this.label}
            aria-autocomplete="list"
            aria-expanded=${String(expanded)}
            aria-controls=${listId}
            aria-activedescendant=${expanded && this.active >= 0 ? this.optionId(this.active) : nothing}
            .value=${this.query}
            @input=${this.onInput}
            @keydown=${this.onFieldKeydown}
          />
        </div>
        <div
          class="lintje-app-search__results"
          ?hidden=${!this.busy && !count && !this.query.trim()}
          @mousedown=${(event: MouseEvent) => event.preventDefault()}
        >
          ${this.renderResults()}
        </div>
        <p class="visually-hidden" aria-live="polite">
          ${resultsMessage(count, this.query, this.busy)}
        </p>
        ${
          // A phone has no arrow keys and no Esc: the sheet's head carries the close button.
          this.#mobile.matches
            ? nothing
            : html`<p class="lintje-app-search__keys">
                <span class="lintje-app-search__hint"
                  ><kbd class="lintje-key">↑</kbd><kbd class="lintje-key">↓</kbd> kiezen</span
                >
                <span class="lintje-app-search__hint"><kbd class="lintje-key">Enter</kbd> openen</span>
                <span class="lintje-app-search__hint"><kbd class="lintje-key">Esc</kbd> sluiten</span>
              </p>`
        }
      </div>`
    // On a phone the veil is a sibling: fading it must not fade the sheet.
    if (sheet) {
      return html`<div
          class=${classMap({ 'lintje-sheet__scrim': true, 'lintje-app-search__veil': true, 'is-leaving': leaving })}
          @click=${() => this.close('scrim')}
        ></div>
        ${dialog}`
    }
    return html`<div
      class="lintje-app-search__scrim"
      @pointerdown=${this.#scrim.onPointerDown}
      @pointerup=${this.#scrim.onPointerUp}
      @click=${(event: Event) => {
        if (this.#scrim.hits(event)) this.close('scrim')
      }}
    >
      ${dialog}
    </div>`
  }
}

define('lintje-app-search', LintjeAppSearch)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-app-search': LintjeAppSearch
  }
}
