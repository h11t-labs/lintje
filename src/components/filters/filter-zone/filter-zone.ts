/**
 * `<lintje-filter-zone>` — the filter bar: one place for everything that narrows the numbers.
 *
 * The controls come in through the slot and the sentence as parts; the owner keeps the state. The
 * zone is expanded, scrolled (a sticky summary bar) or, below 768 px, the sentence only: a button
 * that asks the owner to open its sheet. Stuck and expanded it lies over the page, so it asks to
 * close as the focus leaves it, and on Escape, which puts the focus on its toggle.
 *
 * Events: `lintje-filters-reset`, `lintje-zone-open-change` `{ open: boolean }`,
 * `lintje-zone-scrolled-change` `{ scrolled: boolean }`, `lintje-zone-sheet-open` (below 768 px),
 * `lintje-zone-bar-height` `{ height: number }` (the closed bar's height, which may wrap to two lines).
 */
import {
  html,
  nothing,
  type PropertyDeclarations,
  type TemplateResult,
  type PropertyValues,
} from 'lit'
import { classMap } from 'lit/directives/class-map.js'
import { LintjeElement, define } from '../../../core/element'
import { shadowCss } from '../../../core/styles'
import { iconStyles, renderIcon } from '../../../icons/render'
import { badgeStyles, renderBadge } from '../../feedback/badge/badge'
import { lengthPx } from '../../../core/length'
import { MOBILE, MediaController } from '../../../core/media'
import { filterSentence, type SentencePart } from '../shared/sentence'
import {
  canStayScrolled,
  zoneExpanded,
  zoneReduce,
  type ZoneAction,
  type ZoneState,
} from './zone-state'
import buttonCss from '../../actions/button/button.css?inline'
import zoneCss from './filter-zone.css?inline'
import { scrollRoot } from '../../../core/host-config'
import { watchRoom } from '../../../core/scroll-room'
import { holdsFocus, ownsEscape, standsIn } from '../../../core/focus'
import { heightSettleMs } from '../../shared/transition'
import { answerEscape, isFreshEscape } from '../../../core/escape'

/** Where the zone sticks: under the top bar, or what the shell says sticks there with it. */
function stickTop(element: Element): number {
  return lengthPx(element, '--lintje-shell-top', lengthPx(element, '--h-topbar', 56))
}

export class LintjeFilterZone extends LintjeElement {
  // The button's sheet first: the zone's own `:host` rules come after its `:host`.
  static override styles = [iconStyles, badgeStyles, shadowCss(buttonCss), shadowCss(zoneCss)]

  static override properties: PropertyDeclarations = {
    total: { type: Number },
    modified: { type: Number },
    open: { type: Boolean },
    scrolled: { type: Boolean },
    sheetOpen: { type: Boolean, attribute: 'sheet-open' },
    stick: { type: String },
    sentence: { attribute: false },
    settled: { state: true },
  }

  /** Total number of filters, used in the filter count and to wrap the filter row. */
  total: number = 0
  /** Number of filters that differ from their defaults. */
  modified: number = 0
  /** The reader's choice to show the controls, held in the owner's URL. */
  open: boolean = false
  /** Signals that the page has scrolled into the sticky filter state. */
  scrolled: boolean = false
  /** Below 768 px, whether the owner's sheet is open: the sentence that opens it says so. */
  sheetOpen: boolean = false
  /** The open transition is done, so the body may stop clipping the popovers hanging out of it. */
  protected settled: boolean = true
  private settleTimer: ReturnType<typeof setTimeout> | undefined
  /** `fixed` where the zone's own box is too small to stick in (a component mount). */
  stick: 'sticky' | 'fixed' = 'sticky'
  /** Parts of the “Je ziet” sentence that describes the active filters. */
  sentence: SentencePart[] = []

  private readonly mobile = new MediaController(this, MOBILE)
  /** Carries `:state(phone)`, which follows the controller as the template does; `null` in happy-dom. */
  readonly #internals: ElementInternals | null =
    typeof this.attachInternals === 'function' ? this.attachInternals() : null
  private observer: IntersectionObserver | null = null
  // `undefined` until the first update: `null === null` would skip the first report.
  private observed: HTMLElement | null | undefined = undefined
  /** The stick height the observer's margin was made for. */
  #observedTop = 0
  #unsubscribe: (() => void) | null = null
  /** The shell measures where its bars stick after this zone drew, and claims that room at the
      top of the scroller: a new height observes anew. */
  readonly #onRoom = (): void => {
    const sentinel = this.observed
    if (sentinel && stickTop(sentinel) !== this.#observedTop) this.requestUpdate()
  }
  private wasExpanded: boolean | undefined = undefined
  /** The closed bar's height, measured: it wraps below a width, so it is not `--h-contextbar`. */
  #closedHeight = 0
  #closedRow: Element | null = null
  #closedSize: ResizeObserver | null = null

  /**
   * Focuses the sentence, the zone's way to its filters: the phone's button or the closed bar's; the
   * open bar has none, so "Filters". The bar's sheet gives the focus here when it goes at 768 px.
   */
  override focus(options?: FocusOptions): void {
    const root = this.renderRoot
    ;(
      root.querySelector<HTMLElement>(
        '.lintje-filter-bar__mobile-summary, .lintje-summary-bar__sentence',
      ) ?? root.querySelector<HTMLElement>('.lintje-filter-toggle')
    )?.focus(options)
  }

  private readonly onResize = (): void => this.measureOverflow()
  /** The header or summary row held the focus before a re-render that may replace it. */
  #rowHadFocus = false
  /** Escape closed the stuck panel: the focus goes to the toggle once it is drawn closed. */
  #toToggle = false

  /** Stuck and expanded, the panel lies over the page instead of in it. */
  get #overPage(): boolean {
    return this.scrolled && !this.mobile.matches && zoneExpanded(this.state)
  }

  // As a floating panel at a button: a press that takes no focus blurs to nothing, or to a
  // focusable box around the zone, and neither is elsewhere.
  readonly #onFocusOut = (event: FocusEvent): void => {
    const next = event.relatedTarget as Node | null
    if (!this.#overPage || !next || standsIn(next, this) || standsIn(this, next)) return
    this.act({ type: 'collapse' })
  }

  readonly #onKeyDown = (event: KeyboardEvent): void => {
    if (!isFreshEscape(event) || !this.#overPage) return
    if (!ownsEscape(this)) return
    answerEscape(event)
    event.stopPropagation()
    this.#toToggle = true
    this.act({ type: 'collapse' })
  }

  constructor() {
    super()
    this.addEventListener('focusout', this.#onFocusOut)
    this.addEventListener('keydown', this.#onKeyDown)
  }

  override connectedCallback(): void {
    super.connectedCallback()
    window.addEventListener('resize', this.onResize)
    this.#unsubscribe = watchRoom(scrollRoot() ?? document.documentElement, this.#onRoom)
    // A move disconnects and reconnects without a render of its own: one brings back the
    // observer and, open, the page's scroll listener.
    if (this.hasUpdated) {
      this.wasExpanded = undefined
      // Leaving cleared the timer of an opening; drawn anew, the body stands open at once.
      this.settled = true
      this.requestUpdate()
    }
  }

  override disconnectedCallback(): void {
    this.stopObserving()
    this.watchPageScroll(false)
    clearTimeout(this.settleTimer)
    window.removeEventListener('resize', this.onResize)
    this.#closedSize?.disconnect()
    this.#closedSize = null
    this.#closedRow = null
    this.#unsubscribe?.()
    this.#unsubscribe = null
    super.disconnectedCallback()
  }

  // `is-scrollable`: the stuck panel is taller than the space below the top bar, and scrolling
  // clips popovers. Adds up the two boxes instead of reading `scrollHeight`, which counts an open
  // popover and would switch the scroll on, cutting off that popover. Written straight onto the
  // bar: a reactive property set after a render would draw the zone twice.
  private measureOverflow(): void {
    const inner = this.renderRoot.querySelector<HTMLElement>('.lintje-filter-bar__body-inner')
    const row = this.renderRoot.querySelector<HTMLElement>(
      '.lintje-filter-bar__header, .lintje-summary-bar',
    )
    const bar = this.renderRoot.querySelector<HTMLElement>('.lintje-filter-bar')
    if (!bar) return
    const topBar = inner ? stickTop(inner) : 0
    const scrollable =
      inner !== null &&
      row !== null &&
      row.offsetHeight + inner.offsetHeight > window.innerHeight - topBar
    bar.classList.toggle('is-scrollable', scrollable)
  }

  // The wait is the body's computed transition of its height, not `--dur-collapse`: whatever
  // `tokens/base.css` lets move under reduced motion decides it.
  private timeSettling(expanded: boolean): void {
    clearTimeout(this.settleTimer)
    if (!expanded) {
      this.settled = false
      return
    }
    const body = this.renderRoot.querySelector<HTMLElement>('.lintje-filter-bar__body')
    const duration = heightSettleMs(body)
    this.settled = !(duration > 0)
    if (!this.settled) this.settleTimer = setTimeout(() => (this.settled = true), duration)
  }

  private stopObserving(): void {
    this.observer?.disconnect()
    this.observer = null
    this.observed = undefined
  }

  // An IntersectionObserver on a 1 px sentinel marks when the bar reaches the top bar. The
  // sentinel decides whether to re-observe: crossing 768 px changes no tracked property, yet
  // the mobile render drops the sentinel and coming back creates a new one.
  // Open and closed draw the row with two templates, and a reset leaves with its count: a control
  // that held the focus is replaced, so the focus goes to the toggle instead of the page.
  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed)
    // Whether the zone opens follows from its state and the breakpoint, so `settled` is known
    // before the render. The body it times is the one already drawn.
    const expanded = !this.mobile.matches && zoneExpanded(this.state)
    if (expanded !== this.wasExpanded) {
      const first = this.wasExpanded === undefined
      this.wasExpanded = expanded
      this.watchPageScroll(expanded)
      if (!first) this.timeSettling(expanded)
    }
    if (!changed.has('open') && !changed.has('modified')) return
    const row = this.renderRoot.querySelector('.lintje-filter-bar__header, .lintje-summary-bar')
    this.#rowHadFocus = this.#rowHadFocus || (row != null && holdsFocus(row))
  }

  protected override updated(changed: PropertyValues<this>): void {
    const states = this.#internals?.states
    if (states) {
      if (this.mobile.matches) states.add('phone')
      else states.delete('phone')
    }
    if (this.#toToggle && !zoneExpanded(this.state)) {
      this.#toToggle = false
      this.#rowHadFocus = false
      this.renderRoot.querySelector<HTMLElement>('.lintje-filter-toggle')?.focus()
    }
    if (this.#rowHadFocus) {
      this.#rowHadFocus = false
      if (!holdsFocus(this)) {
        this.renderRoot.querySelector<HTMLElement>('.lintje-filter-toggle')?.focus()
      }
    }
    this.measureOverflow()
    this.#watchClosedBar()
    const sentinel =
      this.renderRoot.querySelector<HTMLElement>('.lintje-filter-bar__sentinel') ?? null
    const remeasure =
      changed.has('open') || (sentinel !== null && stickTop(sentinel) !== this.#observedTop)
    if (!remeasure && sentinel === this.observed) return
    this.stopObserving()
    this.observed = sentinel
    if (!sentinel || this.mobile.matches) {
      this.report(false)
      return
    }
    const height = stickTop(sentinel)
    this.#observedTop = height
    this.observer = new IntersectionObserver(
      () => {
        // A line that moved since leaves this margin stale: the next update observes anew.
        if (stickTop(sentinel) !== this.#observedTop) this.requestUpdate()
        // Where the sentinel stands now, not the entry: an entry taken before the page jumped
        // can arrive after the jump, and Chromium need not report again.
        else this.report(sentinel.getBoundingClientRect().top < this.#observedTop)
      },
      {
        rootMargin: `-${height}px 0px 0px 0px`,
        threshold: 0,
      },
    )
    this.observer.observe(sentinel)
  }

  // Only the closed bar: open, the zone lies in the page or, stuck, over it. Its last height holds
  // while it is open, so a pinned zone's placeholder does not jump.
  #watchClosedBar(): void {
    this.#sizePlaceholder()
    const row = this.renderRoot.querySelector('.lintje-summary-bar')
    if (!row || row === this.#closedRow || typeof ResizeObserver === 'undefined') return
    this.#closedSize ??= new ResizeObserver(() => this.#measureClosedBar())
    if (this.#closedRow) this.#closedSize.unobserve(this.#closedRow)
    this.#closedRow = row
    this.#closedSize.observe(row)
  }

  #measureClosedBar(): void {
    const row = this.#closedRow
    const bar = this.renderRoot.querySelector<HTMLElement>('.lintje-filter-bar')
    if (!row?.isConnected || !bar) return
    // With the bar's top line: the stuck bar covers that pixel too.
    const height = row.getBoundingClientRect().height + bar.clientTop
    if (Math.abs(height - this.#closedHeight) < 0.5) return
    this.#closedHeight = height
    this.#sizePlaceholder()
    this.emitLocal('lintje-zone-bar-height', { height })
  }

  #sizePlaceholder(): void {
    const placeholder = this.renderRoot.querySelector<HTMLElement>(
      '.lintje-filter-bar__placeholder',
    )
    if (placeholder && this.#closedHeight > 0) {
      placeholder.style.setProperty('height', `${this.#closedHeight}px`)
    }
  }

  private report(scrolled: boolean): void {
    // The owner holds `scrolled`; it comes back through the property. Going down only pins where
    // the page stays long enough; going back up always unpins.
    this.emitLocal('lintje-zone-scrolled-change', { scrolled: scrolled && this.canPin() })
  }

  // Only a `fixed` zone takes height out of the page when it pins: it leaves a placeholder of
  // the summary bar's height. Measured at the crossing; the sentinel before the bar stays put.
  // A page that grows later (a tile loading) pins at the next crossing.
  private canPin(): boolean {
    if (this.stick !== 'fixed' || this.scrolled) return true
    const sentinel = this.renderRoot.querySelector<HTMLElement>('.lintje-filter-bar__sentinel')
    const bar = this.renderRoot.querySelector<HTMLElement>('.lintje-filter-bar')
    const root = scrollRoot()
    const scroller = root && root !== document.scrollingElement ? root : document.scrollingElement
    if (!sentinel || !bar || !scroller) return true
    const topBar = stickTop(sentinel)
    return canStayScrolled({
      scrollHeight: scroller.scrollHeight,
      viewportHeight: scroller.clientHeight,
      lost: bar.offsetHeight - (this.#closedHeight || lengthPx(bar, '--h-contextbar', 48)),
      threshold: this.pageScroll() + sentinel.getBoundingClientRect().top - topBar,
    })
  }

  private get state(): ZoneState {
    return { open: this.open, scrolled: this.scrolled }
  }

  private act(action: ZoneAction): void {
    const next = zoneReduce(this.state, action)
    if (next.open === this.open) return
    this.emitLocal('lintje-zone-open-change', { open: next.open })
  }

  #openedAt = 0
  #scrollTarget: HTMLElement | Window | null = null

  private readonly onPageScroll = (): void => {
    // A reader working in the controls keeps them, however the page moves under them.
    const body = this.renderRoot.querySelector('.lintje-filter-bar__body')
    if (body && holdsFocus(body)) return
    this.act({ type: 'page-scrolled', distance: this.pageScroll() - this.#openedAt })
  }

  private pageScroll(): number {
    const root = scrollRoot()
    return root && root !== document.scrollingElement ? root.scrollTop : window.scrollY
  }

  private watchPageScroll(open: boolean): void {
    this.#scrollTarget?.removeEventListener('scroll', this.onPageScroll)
    this.#scrollTarget = null
    if (!open || this.mobile.matches) return
    const root = scrollRoot()
    this.#scrollTarget = root && root !== document.scrollingElement ? root : window
    this.#openedAt = this.pageScroll()
    this.#scrollTarget.addEventListener('scroll', this.onPageScroll, { passive: true })
  }

  protected override render(): TemplateResult {
    if (this.mobile.matches) {
      // The sentence that sticks under the header is the way to the sheet; the ring is inset,
      // since the bar runs from edge to edge of the screen.
      return html`<div class="lintje-filter-bar lintje-filter-bar--mobile">
        <button
          type="button"
          class="lintje-filter-bar__mobile-summary focus-inset"
          aria-haspopup="dialog"
          aria-expanded=${this.sheetOpen}
          @click=${() => this.emitLocal('lintje-zone-sheet-open')}
        >
          ${filterSentence(this.sentence)}
          <span class="lintje-filter-bar__mobile-end">
            ${
              this.modified > 0
                ? renderBadge({
                    value: this.modified,
                    label: `${this.modified} afwijkend`,
                    tone: 'attention',
                  })
                : nothing
            }
            ${renderIcon('functioneel-delta-omlaag', { size: 16 })}
          </span>
        </button>
      </div>`
    }

    const expanded = zoneExpanded(this.state)
    const pinned = this.scrolled && this.stick === 'fixed'

    return html`
      <!-- The sentinel sits before the zone, not after it. After the zone it moves along
           when the zone collapses (461 -> 334 px), so when scrolling back up the threshold
           releases 127 px later than it triggered. Before the zone it stays put, and the
           threshold triggers the moment the bar touches the top bar. -->
      <div class="lintje-filter-bar__sentinel" aria-hidden="true"></div>
      ${pinned ? html`<div class="lintje-filter-bar__placeholder" aria-hidden="true"></div>` : nothing}
      <div
        class=${classMap({
          'lintje-filter-bar': true,
          'is-open': expanded,
          'is-settled': expanded && this.settled,
          'is-sticky': this.scrolled,
          'is-stuck-open': this.scrolled && expanded,
          'lintje-filter-bar--fixed': this.stick === 'fixed',
          'lintje-filter-bar--wrap': this.total > 4,
        })}
      >
        ${expanded ? this.renderHeader() : this.renderSummaryBar()}
        <!-- The body stays in the DOM in both states. A height only transitions between
             two values of one element, so swapping the body for the summary bar — what
             this did until now — can never be anything but a snap. It is the grid row
             that opens and closes (0fr to 1fr); see filter-zone.css. -->
        <div class="lintje-filter-bar__body" id="filter-body">
          <div class="lintje-filter-bar__body-inner">
            <div class="lintje-filter-bar__controls"><slot></slot></div>
            <p class="lintje-filter-bar__summary">${filterSentence(this.sentence)}</p>
          </div>
        </div>
      </div>
    `
  }

  private renderHeader(): TemplateResult {
    return html`
      <div class="lintje-filter-bar__header">
        <div class="lintje-filter-bar__row">
          ${renderIcon('functioneel-filters', { size: 16 })}
          <span class="lintje-filter-bar__title">Filters</span>
          <span class="lintje-filter-bar__hint">gelden voor alle cijfers</span>
          <span class="lintje-filter-bar__spacer"></span>
          ${
            this.modified > 0
              ? html`<span class="lintje-filter-bar__counter">
                  <span class="lintje-filter-bar__dot"></span>
                  ${this.modified} van ${this.total} afwijkend
                </span>
                ${this.renderReset('lintje-filter-bar__reset', 'Standaard herstellen')}`
              : nothing
          }
          ${this.renderToggle(true)}
        </div>
      </div>
    `
  }

  private renderSummaryBar(): TemplateResult {
    // The whole bar opens the filters; a button inside it keeps its own job.
    return html`<div
      class="lintje-summary-bar"
      @click=${(event: MouseEvent) => {
        if ((event.target as Element).closest('button')) return
        this.act({ type: 'expand' })
      }}
    >
      <div class="lintje-summary-bar__row">
        <button
          type="button"
          class="lintje-summary-bar__sentence"
          aria-expanded="false"
          aria-controls="filter-body"
          @click=${() => this.act({ type: 'expand' })}
        >
          ${filterSentence(this.sentence)}
        </button>
        <span class="lintje-summary-bar__spacer"></span>
        ${
          this.modified > 0
            ? html`<span class="lintje-summary-bar__counter">
                <span class="lintje-summary-bar__dot"></span>
                ${this.modified} afwijkend
              </span>
              ${this.renderReset('lintje-summary-bar__reset', 'Standaard herstellen')}`
            : nothing
        }
        ${this.renderToggle(false)}
      </div>
    </div>`
  }

  // Native buttons in the button's classes, not `lintje-button`: the focus calls, the summary
  // bar's own click and `aria-controls` need the button in this root.
  private renderReset(className: string, word: string): TemplateResult {
    return html`<button
      type="button"
      class="lintje-button lintje-button--tertiary lintje-button--compact ${className}"
      @click=${() => this.emitLocal('lintje-filters-reset')}
    >
      <span class="lintje-button__label">${word}</span>
    </button>`
  }

  // `expanded` is the rendered state, not `open`: stuck and collapsed the zone is closed
  // however the URL reads. Its name is the word it shows; `aria-expanded` says the state.
  private renderToggle(expanded: boolean): TemplateResult {
    return html`<button
      type="button"
      class=${classMap({
        'lintje-button': true,
        'lintje-button--secondary': true,
        'lintje-button--compact': true,
        'lintje-filter-toggle': true,
        'is-open': expanded,
      })}
      aria-expanded=${expanded}
      aria-controls="filter-body"
      @click=${() => this.act({ type: expanded ? 'collapse' : 'expand' })}
    >
      <span class="lintje-button__label">Filters</span>
      ${renderIcon('functioneel-delta-omlaag', {
        size: 16,
        className: 'lintje-button__icon lintje-filter-toggle__chevron',
      })}
    </button>`
  }
}

define('lintje-filter-zone', LintjeFilterZone)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-filter-zone': LintjeFilterZone
  }
}
