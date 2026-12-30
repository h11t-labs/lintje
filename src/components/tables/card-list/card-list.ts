/**
 * `<lintje-card-list>` — a collection as cards: a real list, in as many columns as fit, every
 * card in a row as tall as the tallest; below 768 px one column.
 *
 * It draws a `lintje-card` for each item and adds nothing of its own: the cards' events reach the
 * host as they are. While `loading` it holds skeleton cards, so the page does not jump. Empty, it
 * is one line with `empty-text`; with `empty-heading`, for a list that filters emptied, the full
 * empty state in a frame where the cards would stand. The `empty` slot takes the way out: a link, or a button in the full one.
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
import { classMap } from 'lit/directives/class-map.js'
import { styleProps } from '../../../core/style-props'
import { LiveMessage } from '../../shared/live-message'
import { isRowLayout, type CardData, type CardLayout } from '../card/card'
import '../../feedback/empty-state/empty-state'
import cardListCss from './card-list.css?inline'

export class LintjeCardList extends LintjeElement {
  static override styles = shadowCss(cardListCss)

  static override properties: PropertyDeclarations = {
    items: { attribute: false },
    label: { type: String },
    layout: { type: String, reflect: true },
    level: { type: Number },
    headingLevel: { type: Number, attribute: 'heading-level' },
    compact: { type: Boolean, reflect: true },
    loading: { type: Boolean, reflect: true },
    loadingCount: { type: Number, attribute: 'loading-count' },
    tone: { type: String, reflect: true },
    maxColumns: { type: Number, attribute: 'max-columns' },
    emptyText: { type: String, attribute: 'empty-text' },
    emptyHeading: { type: String, attribute: 'empty-heading' },
    emptyIcon: { type: String, attribute: 'empty-icon' },
  }

  /** Cards shown in list order once loading finishes. */
  items: CardData[] = []
  /** Names the list for a screen reader when no heading right above it does. */
  declare label?: string
  /**
   * `row`: every card with its picture in a column on the left, for a long list; two side
   * by side at most, where they fit.
   */
  layout: CardLayout = 'column'
  /** The level of every card's title, 2 to 4. */
  level: 2 | 3 | 4 = 3
  /** @deprecated The old name of `level` (`heading-level`); it sets that until 1.0.0. */
  declare headingLevel?: 2 | 3 | 4
  /** Draws the cards in their compact form. */
  compact: boolean = false
  /** Shows placeholder cards while the list loads. */
  loading: boolean = false
  /** How many skeleton cards stand in while loading. */
  loadingCount: number = 3
  /**
   * The most cards side by side: more than three stops reading as a row of choices. With four a
   * card may be narrower, so four fit in the content column, as for the topics of a website.
   */
  maxColumns: number = 3
  /**
   * `wash`: a band in the primary's wash with the cards on it without a frame, for the subjects of
   * a website. Their titles are the links. In `lintje-shell` it goes in the `full` slot, where it
   * runs edge to edge with the cards in the content column.
   */
  declare tone?: 'wash'
  /** Message for an empty list; defaults to `Er is hier nog niets.`. */
  emptyText: string = 'Er is hier nog niets.'
  /**
   * Draws the full empty state, at the cards' heading level: for a list the reader's own filters
   * emptied, where one line under the filters is easily missed.
   */
  declare emptyHeading?: string
  /** An icon file name above the empty heading, such as `functioneel-zoek`. */
  declare emptyIcon?: string
  readonly #spoken = new LiveMessage(this)

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed)
    if (changed.has('headingLevel') && this.headingLevel != null) this.level = this.headingLevel
    if (!changed.has('loading')) return
    const was = changed.get('loading')
    // Only what follows a load is said: a list that arrives whole is no news.
    if (!this.loading && !was) return
    const count = this.items.length
    const text = this.loading
      ? 'Gegevens laden…'
      : count
        ? `Gegevens geladen: ${count} ${count === 1 ? 'item' : 'items'}.`
        : `Gegevens geladen. ${this.emptyText}`
    this.#spoken.say(text)
  }

  protected override render(): TemplateResult {
    return html`<span class="visually-hidden" role="status">${this.#spoken.text}</span>${this.renderBody()}`
  }

  private renderBody(): TemplateResult {
    if (!this.loading && !this.items.length) {
      if (!this.emptyHeading) {
        return html`<lintje-empty-state compact text=${this.emptyText}
          ><slot name="empty"></slot
        ></lintje-empty-state>`
      }
      // The frame stands where the cards would have been, so the empty result reads as the list's.
      return html`<lintje-empty-state
        framed
        heading=${this.emptyHeading}
        icon=${this.emptyIcon ?? nothing}
        level=${this.level}
        text=${this.emptyText}
        ><slot name="empty"></slot
      ></lintje-empty-state>`
    }
    const wash = this.tone === 'wash'
    const cards = this.loading
      ? Array.from(
          { length: this.loadingCount },
          () => html`<li class="lintje-card-list__item" aria-hidden="true">
            <lintje-card
              loading
              layout=${this.layout}
              ?compact=${this.compact}
              ?plain=${wash}
            ></lintje-card>
          </li>`,
        )
      : this.items.map(
          (item) => html`<li class="lintje-card-list__item">
            <lintje-card
              .data=${item}
              layout=${this.layout}
              level=${this.level}
              ?compact=${this.compact}
              ?plain=${wash}
            ></lintje-card>
          </li>`,
        )
    // Across, a third card leaves too little room beside its picture.
    const columns = Math.max(
      1,
      Math.min(this.maxColumns, isRowLayout(this.layout) ? 2 : this.maxColumns),
    )
    return html`<ul
      class=${classMap({ 'lintje-card-list': true, 'lintje-card-list--wash': wash })}
      role="list"
      aria-label=${this.label ?? nothing}
      aria-busy=${this.loading ? 'true' : nothing}
      ${styleProps({
        '--card-list-columns': columns,
        '--card-list-min': columns >= 4 ? 'var(--w-card-narrow)' : null,
      })}
    >
      ${cards}
    </ul>`
  }
}

define('lintje-card-list', LintjeCardList)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-card-list': LintjeCardList
  }
}
