/**
 * `<lintje-tile>` — the frame around a chart, map or table.
 *
 * Top to bottom: header, notice, intro, legend, content, legend (`legend-below`), footnote.
 * `slot="aside"` puts a key figure beside the content, above it below 768 px. Hover actions show
 * on focus too, and always on touch screens. The tile expands and downloads nothing itself: the
 * host answers its events. With `collapsed-mobile` a phone shows only the head and a button that
 * unfolds the rest, for a tile that matters less there than its neighbours.
 *
 * Events: `lintje-tile-expand`, `lintje-tile-download`, `lintje-toggle` `{ open }` (unfolded on a
 * phone, after the reader pressed the button).
 */
import { html, nothing, type PropertyValues, type TemplateResult } from 'lit'
import { classMap } from 'lit/directives/class-map.js'
import { styleProps } from '../../../core/style-props'
import { define } from '../../../core/element'
import { shadowCss } from '../../../core/styles'
import { LintjeGridItemElement, spanStyles } from '../../shared/grid-item-element'
import { length } from '../../shared/length'
import {
  iconDraws,
  iconStyles,
  renderIcon,
  renderKindIcon,
  renderLeadingIcon,
} from '../../../icons/render'
import type { IconColor, IconVariant } from '../../../types'
import { MediaController } from '../../../core/media'
import { uniqueId } from '../../../core/id'
import '../../actions/button/button'
import '../../actions/icon-button/icon-button'
import '../../feedback/status-dot/status-dot'
import '../../feedback/skeleton/skeleton'
import { announcementBlockStyles, renderAnnouncementBlock } from '../../shared/announcement-block'
import { emptyStateBlockStyles, renderEmptyStateBlock } from '../../shared/empty-state-block'
import { renderHeading, type HeadingLevel } from '../../shared/heading'
import type { ContentStateKind } from '../../shared/tone'
import surfaceCss from './tile.css?inline'
import contentStateCss from '../../shared/content-state.css?inline'

/** The same four as `ContentState` in the contract. */
export type ContentState = ContentStateKind

export const LOADING_TEXT = 'Gegevens laden…'
// A glyph alone says nothing (rule 13): a state without a message has words of its own.
export const ERROR_TEXT = 'Laden mislukt.'
export const EMPTY_TEXT = 'Geen gegevens.'

export class LintjeTile extends LintjeGridItemElement {
  // Empty and error are the shared blocks, so a tile reads like the elements on their own.
  static override styles = [
    spanStyles,
    iconStyles,
    shadowCss(surfaceCss),
    shadowCss(contentStateCss),
    announcementBlockStyles,
    emptyStateBlockStyles,
  ]

  static override properties = {
    heading: { type: String },
    level: { type: Number },
    icon: { type: String },
    iconColor: { type: String, attribute: 'icon-color' },
    iconVariant: { type: String, attribute: 'icon-variant' },
    iconLabel: { type: String, attribute: 'icon-label' },
    subtitle: { type: String },
    intro: { type: String },
    footnote: { type: String },
    footnoteSlotted: { state: true },
    asideSlotted: { state: true },
    aboveSlotted: { state: true },
    legendBelow: { type: Boolean, attribute: 'legend-below' },
    expandable: { type: Boolean },
    collapsedMobile: { type: Boolean, attribute: 'collapsed-mobile', reflect: true },
    unfolded: { state: true },
    download: { type: Boolean },
    state: { type: String, reflect: true },
    message: { type: String },
    lastKnown: { type: String, attribute: 'last-known' },
    contentHeight: { type: String, attribute: 'content-height' },
    contentScroll: { type: Boolean, attribute: 'content-scroll', reflect: true },
    flush: { type: Boolean },
    breakable: { type: Boolean, reflect: true },
    filled: { state: true },
  }

  /** Title of the tile; also names its content when it scrolls. */
  declare heading?: string
  /** The title's heading level, 2 to 6; `h3` when unset. It changes the element, not the look. */
  declare level?: HeadingLevel
  /** An icon file name (`dist-icons/`), drawn before the title. Decorative without a colour. */
  declare icon?: string
  /**
   * A data colour (`sky-blue`) or `neutral`: the icon stands on a square surface in that colour
   * and marks the kind of tile. It then needs `icon-label`.
   */
  declare iconColor?: IconColor
  /** `tint`: the quiet surface. */
  declare iconVariant?: IconVariant
  /** The name of the kind ("Aanvraag"): what a screen reader hears and the tooltip shows. */
  declare iconLabel?: string
  /** Optional text beneath the tile's title. */
  declare subtitle?: string
  /** Introductory text above the tile's main content. */
  declare intro?: string
  /** The line under the rule at the bottom; richer content goes in `slot="footnote"`. */
  declare footnote?: string
  /** The `<p>` stays in the template, hidden when empty: an unrendered slot reports nothing. */
  footnoteSlotted: boolean = false
  asideSlotted: boolean = false
  /** A notice or legend stands above the content: a flush tile then keeps its top padding. */
  aboveSlotted: boolean = false
  /**
   * Places the `legend` slot below the content.
   * @deprecated A legend stands above the plot; this works until 1.0.0.
   */
  legendBelow: boolean = false
  /** Shows the expand action when the tile is `ready`. */
  expandable: boolean = false
  /**
   * On a phone, below 768 px, only the head shows with a button that unfolds the rest; on a wider
   * screen it changes nothing. For a tile that matters less on a phone, such as a map beside the
   * figures it summarises: it stays one tap away instead of being left out.
   */
  collapsedMobile: boolean = false
  /** On a phone, whether the reader unfolded a `collapsed-mobile` tile. */
  unfolded: boolean = false
  /** Shows the download action when the tile is `ready`. */
  download: boolean = false
  /** `loading`, `empty` and `error` stand in for the content; the tile keeps its size. */
  state: ContentState = 'ready'
  /** The words of `empty` and `error`; without them "Geen gegevens." and "Laden mislukt.". */
  declare message?: string
  /** The last known value, as text under the error message. */
  declare lastKnown?: string
  /** Space reserved for loading, empty and error states. Defaults to `var(--chart-h-main)`. */
  contentHeight: string = 'var(--chart-h-main)'
  /** The tile has a height of its own: what does not fit scrolls inside it. */
  contentScroll: boolean = false
  /** The content runs to the tile's edges and indents what it draws by the tile's padding: rows
   * whose lines reach the frame, as a work list's. With nothing above or below the rows, their
   * first and last lines are the frame's. */
  flush: boolean = false
  /** On paper the tile may break between two sheets, as a long table does; otherwise it moves to
   * the next sheet whole where it fits. */
  breakable: boolean = false
  /** The words in the loading or error live region, or `null`; filled a frame after the region
   * is drawn, because a region that arrives with its text is not announced. */
  protected filled: string | null = null

  #fillFrame = 0
  readonly #mobile = new MediaController(this)
  readonly #foldId = uniqueId('lintje-tile-fold')

  override connectedCallback(): void {
    super.connectedCallback()
    // A frame cancelled on the way out is asked for again on the way back in.
    if (this.regionText !== null && this.filled !== this.regionText) this.requestUpdate()
  }

  override disconnectedCallback(): void {
    if (this.#fillFrame) cancelAnimationFrame(this.#fillFrame)
    this.#fillFrame = 0
    super.disconnectedCallback()
  }

  /** What the state's live region says, or `null` for a state without one. */
  private get regionText(): string | null {
    if (this.state === 'error' || this.state === 'empty') return this.stateText
    return this.state === 'loading' ? LOADING_TEXT : null
  }

  /** The words of an empty or error state: the host's, or the tile's own. */
  private get stateText(): string {
    return this.message || (this.state === 'error' ? ERROR_TEXT : EMPTY_TEXT)
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed)
    if (changed.has('state')) this.filled = null
  }

  /** A region that stands empty: its words go in on the next frame. */
  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed)
    if (this.regionText === null || this.filled === this.regionText || this.#fillFrame) return
    this.#fillFrame = requestAnimationFrame(() => {
      this.#fillFrame = 0
      this.filled = this.regionText
    })
  }

  private static filled(slot: HTMLSlotElement): boolean {
    const nodes = slot.assignedNodes({ flatten: true })
    return nodes.some(
      (node) => node.nodeType !== Node.TEXT_NODE || (node.textContent ?? '').trim() !== '',
    )
  }

  private onFootnoteChange(event: Event): void {
    this.footnoteSlotted = LintjeTile.filled(event.target as HTMLSlotElement)
  }

  private onAsideChange(event: Event): void {
    this.asideSlotted = LintjeTile.filled(event.target as HTMLSlotElement)
  }

  private onAboveChange(): void {
    const slots = this.renderRoot.querySelectorAll<HTMLSlotElement>('slot.lintje-tile__above')
    this.aboveSlotted = [...slots].some((slot) => LintjeTile.filled(slot))
  }

  /** The button that folds a `collapsed-mobile` tile on a phone: its word, and the title it is about. */
  private foldToggle(titleId: string): TemplateResult {
    const open = this.unfolded
    return html`<button
      type="button"
      class=${classMap({ 'lintje-tile__fold-toggle': true, 'is-open': open })}
      aria-expanded=${open ? 'true' : 'false'}
      aria-controls=${this.#foldId}
      aria-describedby=${this.heading ? titleId : nothing}
      @click=${() => {
        this.unfolded = !open
        this.emit('lintje-toggle', { open: this.unfolded })
      }}
    >
      ${renderIcon('functioneel-delta-omlaag', { size: 16, className: 'lintje-tile__fold-icon' })}${
        open ? 'Verbergen' : 'Tonen'
      }
    </button>`
  }

  protected override render(): TemplateResult {
    const ready = this.state === 'ready'
    const foldable = this.collapsedMobile && this.#mobile.matches
    const folded = foldable && !this.unfolded
    // A foldable tile names its title for the button, so it has an id of its own when the host gave none.
    const titleId = this.id ? `${this.id}-title` : foldable ? `${this.#foldId}-title` : undefined
    // A tile that scrolls itself is a Tab stop named by its title: Safari gives a scroller none,
    // and the host cannot reach into this root to add one (WCAG 2.1.1).
    const scroller = this.contentScroll
    const headingId = titleId ?? 'lintje-tile-title'
    const head =
      this.heading ||
      this.subtitle ||
      foldable ||
      (this.expandable && ready) ||
      (this.download && ready)

    // Nothing above the rows: their first line is the frame's, as the last one is without a footnote.
    const rowsFirst = this.flush && ready && !head && !this.intro && !this.aboveSlotted
    return html`<section
      class=${classMap({
        'lintje-tile': true,
        'lintje-tile--flush': this.flush,
        'lintje-tile--rows-first': rowsFirst,
      })}
      aria-labelledby=${titleId && this.heading ? titleId : nothing}
    >
      ${
        head
          ? html`<header class="lintje-tile__head">
            <div
              class=${classMap({
                'lintje-tile__heading': true,
                'lintje-tile__heading--icon': iconDraws(this.icon),
                'lintje-tile__heading--mark': Boolean(this.iconColor) && iconDraws(this.icon),
              })}
            >
              ${
                this.iconColor
                  ? renderKindIcon(
                      this,
                      { size: 20, className: 'lintje-tile__icon' },
                      { size: 20, className: 'lintje-tile__mark' },
                    )
                  : renderLeadingIcon(this.icon, 'lintje-tile__icon')
              }
              ${
                this.heading
                  ? renderHeading(
                      this.level,
                      'lintje-tile__title',
                      this.heading,
                      titleId ?? (scroller ? headingId : undefined),
                    )
                  : nothing
              }
              ${this.subtitle ? html`<p class="lintje-tile__sub">${this.subtitle}</p>` : nothing}
            </div>
            <div class="lintje-tile__actions">
              ${foldable ? this.foldToggle(titleId!) : nothing}
              <slot name="actions"></slot>
              ${
                this.expandable && ready
                  ? html`<lintje-icon-button
                    icon="functioneel-foto-vergroten"
                    label="Vergroot"
                    variant="tile"
                    @click=${() => this.emit('lintje-tile-expand')}
                  ></lintje-icon-button>`
                  : nothing
              }
              ${
                this.download && ready
                  ? html`<lintje-icon-button
                    icon="functioneel-downloaden"
                    label="Download"
                    variant="tile"
                    @click=${() => this.emit('lintje-tile-download')}
                  ></lintje-icon-button>`
                  : nothing
              }
            </div>
          </header>`
          : nothing
      }
      <div
        id=${this.#foldId}
        class=${classMap({ 'lintje-tile__fold': true, 'is-unfolded': foldable && this.unfolded })}
        ?hidden=${folded}
      >
      <slot name="notice" class="lintje-tile__above" @slotchange=${this.onAboveChange}></slot>
      ${this.intro ? html`<p class="lintje-tile__intro">${this.intro}</p>` : nothing}
      ${
        this.legendBelow
          ? nothing
          : html`<slot
            name="legend"
            class="lintje-tile__above"
            @slotchange=${this.onAboveChange}
          ></slot>`
      }
      <div
        class=${classMap({
          'lintje-tile__body': true,
          'lintje-tile__body--aside': this.asideSlotted,
        })}
      >
        <div class="lintje-tile__aside" ?hidden=${!this.asideSlotted}>
          <slot name="aside" @slotchange=${this.onAsideChange}></slot>
        </div>
        <div
          class="lintje-tile__content"
          tabindex=${scroller ? 0 : nothing}
          role=${scroller && this.heading ? 'region' : nothing}
          aria-labelledby=${scroller && this.heading ? headingId : nothing}
        >
          ${this.content()}
        </div>
      </div>
      ${this.legendBelow ? html`<slot name="legend"></slot>` : nothing}
      <p class="lintje-tile__footnote" ?hidden=${!this.footnote && !this.footnoteSlotted}>
        ${this.footnote ?? nothing}<slot
          name="footnote"
          @slotchange=${this.onFootnoteChange}
        ></slot>
      </p>
      </div>
    </section>`
  }

  private content(): TemplateResult {
    const height = length(this.contentHeight)
    switch (this.state) {
      case 'loading':
        return html`<div ${styleProps({ height })} role="status">
          <span class="visually-hidden">${this.filled === LOADING_TEXT ? LOADING_TEXT : nothing}</span>
          <slot name="loading"><lintje-skeleton height="100%"></lintje-skeleton></slot>
        </div>`
      case 'empty':
        return html`<div class="lintje-chart-state lintje-chart-state--empty" ${styleProps({ height })}>
          ${renderEmptyStateBlock({
            text: this.stateText,
            compact: true,
            status: true,
            filled: this.filled === this.regionText,
          })}
        </div>`
      case 'error':
        return html`<div
          class="lintje-chart-state lintje-chart-state--error"
          ${styleProps({ minHeight: height })}
        >
          ${renderAnnouncementBlock({
            kind: 'error',
            text: this.stateText,
            live: true,
            filled: this.filled === this.regionText,
            coloured: this.isNewStyle,
          })}
          ${
            this.lastKnown
              ? html`<div class="lintje-chart-state__last-known">${this.lastKnown}</div>`
              : nothing
          }
        </div>`
      default:
        return html`<slot></slot>`
    }
  }
}

define('lintje-tile', LintjeTile)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-tile': LintjeTile
  }
}
