/**
 * `<lintje-page-header>` — the title zone of a page, with an announcement above it.
 *
 * The title is an h2: the page's h1 is the shell's `name`. Actions that do not fit on one line go
 * into one menu, "Meer": the first goes first, the last never, and a chosen row clicks its button,
 * so the host's own listener sees the click. In the page's content it is a band that tells the
 * shell when the title scrolls under the top bar. In a shell whose menu is light (the new house
 * style, or `nav-tone="light"`), in either slot, it is the page's band in the primary colour,
 * square from edge to edge (with `narrow` inside the margins, with the one corner), and every button in `actions` turns to its reverse by
 * itself. `meta` takes a
 * line of facts under the title, `tabs` a `lintje-tabs` row on the head's lower edge: the parts
 * of the page, in the band's ink on the band.
 *
 * Events: `lintje-title-edit` (the pencil was pressed: the page renames, the header only asks).
 */
import {
  html,
  nothing,
  type PropertyDeclarations,
  type TemplateResult,
  type PropertyValues,
} from 'lit'
import { classMap } from 'lit/directives/class-map.js'
import { LintjeElement, define, type FrameSettings } from '../../../core/element'
import { shadowCss } from '../../../core/styles'
import { lengthPx } from '../../../core/length'
import { MOBILE, MediaController } from '../../../core/media'
import { setTitleHidden } from '../../../core/frame-state'
import { iconStyles, renderIcon, renderKindIcon } from '../../../icons/render'
import { OverflowController } from '../../shared/overflow'
import '../../feedback/announcement/announcement'
import '../../actions/menu-button/menu-button'
import '../../actions/icon-button/icon-button'
import bandInkCss from '../shared/band-ink.css?inline'
import headerCss from './page-header.css?inline'
import type { PageHeaderData } from '../../../types'

export class LintjePageHeader extends LintjeElement {
  static override styles = [iconStyles, shadowCss(bandInkCss), shadowCss(headerCss)]

  static override properties: PropertyDeclarations = {
    data: { attribute: false },
    inShell: { state: true },
    band: { state: true },
    hasActions: { state: true },
    hasTabs: { type: Boolean, attribute: 'has-tabs', reflect: true },
    editable: { type: Boolean, reflect: true },
    narrow: { type: Boolean, reflect: true },
  }

  /** The page's head: title, breadcrumbs, actions (`PageHeaderData`). */
  declare data?: PageHeaderData | null
  /**
   * In `lintje-shell`'s `header` slot: an application's title row, flush in the content column,
   * with no band and no top bar to tell.
   */
  inShell: boolean = false
  /** In a shell with a light menu, in any of its slots: the band in the primary colour, read from the shell's `data-tone`. */
  band: boolean = false
  /** An empty actions slot takes no place, so a long title never wraps onto an empty line. */
  hasActions: boolean = false
  /** With a row of tabs the head ends on their line and sticks under the top bar, risen by what
   * stands above the tabs, so only their row stays in view. */
  hasTabs: boolean = false
  /** A pencil beside the title, shown while it is pointed at or focused, asks to rename it. */
  editable: boolean = false
  /** As a band: inside the page's margins, in the content column, with the one corner top right;
   * without it the band runs edge to edge and is square. */
  narrow: boolean = false

  protected override get dataSettings(): FrameSettings | undefined {
    return this.data ?? undefined
  }

  private readonly mobile = new MediaController(this, MOBILE)
  private readonly overflow = new OverflowController(this, {
    row: '.lintje-page-header__row',
    menu: '.lintje-page-header__overflow',
    slot: 'actions',
  })
  private observer: IntersectionObserver | null = null
  /** Watches the shell's effective tone (`data-tone`), so the band follows a change of it. */
  #tone: MutationObserver | null = null
  /** Measures what stands above the tabs: the head sticks that much above the top bar. */
  #lift: ResizeObserver | null = null
  /** Watches `hidden` on the slotted tabs: a slot does not tell when its element hides. */
  #shown: MutationObserver | null = null

  /** Hidden tabs are no tabs: the head keeps its own lower edge until they show. */
  #readTabs(): void {
    this.hasTabs = [...this.children].some(
      (child) => child.slot === 'tabs' && !(child as HTMLElement).hidden,
    )
  }

  override connectedCallback(): void {
    super.connectedCallback()
    this.inShell = this.slot === 'header' && this.parentElement?.localName === 'lintje-shell'
    // Only a direct child: a head deeper in the content, such as a specimen, keeps its own surface.
    const shell = this.parentElement?.localName === 'lintje-shell' ? this.parentElement : null
    if (shell) {
      const read = (): void => {
        this.band = shell.dataset.tone === 'light'
      }
      read()
      this.#tone = new MutationObserver(read)
      this.#tone.observe(shell, { attributes: true, attributeFilter: ['data-tone'] })
    }
    this.#lift = new ResizeObserver(() => {
      const tabs = this.querySelector<HTMLElement>('[slot="tabs"]')
      if (!tabs) return
      const lift = tabs.getBoundingClientRect().top - this.getBoundingClientRect().top
      this.style.setProperty('--lintje-page-header-lift', `${lift}px`)
    })
    this.#lift.observe(this)
    this.#shown = new MutationObserver(() => this.#readTabs())
    this.#shown.observe(this, {
      subtree: true,
      attributes: true,
      attributeFilter: ['hidden', 'slot'],
    })
  }

  override disconnectedCallback(): void {
    this.stopObserving()
    this.#tone?.disconnect()
    this.#tone = null
    this.#lift?.disconnect()
    this.#lift = null
    this.#shown?.disconnect()
    this.#shown = null
    if (!this.inShell) setTitleHidden(false)
    super.disconnectedCallback()
  }

  private stopObserving(): void {
    this.observer?.disconnect()
    this.observer = null
  }

  /**
   * Thresholds 0 and 1: the observer fires when the title starts to disappear and when it is
   * gone. The top edge decides, so a title below the viewport does not count as hidden.
   */
  protected override updated(changed: PropertyValues<this>): void {
    if (this.inShell) return
    const relevant = changed.has('data') || this.observer === null
    if (!relevant) return
    this.stopObserving()
    const title = this.renderRoot.querySelector<HTMLElement>('.lintje-page-header__title')
    if (!title || this.mobile.matches) {
      setTitleHidden(false)
      return
    }
    // Read from the title itself: the token inherits from wherever the mode root is.
    const height = lengthPx(title, '--h-topbar', 56)
    // The title itself is watched: a sentinel in this column would pick up the gap and push the
    // page down 6 px.
    this.observer = new IntersectionObserver(
      // Only "hidden" when it has scrolled out at the top, not when it is below the viewport.
      ([entry]) => setTitleHidden(entry.boundingClientRect.top < height),
      { rootMargin: `-${height}px 0px 0px 0px`, threshold: [0, 1] },
    )
    this.observer.observe(title)
  }

  protected override render(): TemplateResult | typeof nothing {
    const data = this.data
    if (!data) return nothing
    const isMobile = this.mobile.matches
    const inShell = this.inShell
    const showDescription = Boolean(data.description)
    const { asOf, source, more } = data

    // Parts are collected, not laid out over template lines: whitespace between two expressions
    // is a text node in a Lit template and would put a space before every separator.
    const meta: unknown[] = []
    if (asOf) meta.push(html`<span>Waarde van ${asOf}</span>`)
    if (asOf && source) meta.push(html`<span aria-hidden="true"> · </span>`)
    if (source) meta.push(html`<span>Bron: ${source}</span>`)
    if (more) {
      meta.push(html`<span aria-hidden="true"> · </span>`)
      meta.push(
        html`<a href=${more.href} class="lintje-page-header__more"
          >${more.label ?? 'Meer over deze cijfers'}${renderIcon('functioneel-delta-rechts', { size: 16 })}</a
        >`,
      )
    }

    return html`
      ${
        data.announcement
          ? html`<lintje-announcement
              class=${classMap({ 'lintje-page-header__announcement': true, 'is-inset': this.band })}
              .data=${data.announcement}
            ></lintje-announcement>`
          : nothing
      }
      <div
        class=${classMap({
          'lintje-page-header': true,
          'lintje-page-header--shell': inShell,
          'lintje-page-header--band': this.band,
          'has-tabs': this.hasTabs,
        })}
      >
        <slot name="breadcrumbs"></slot>
        ${
          isMobile && data.kicker
            ? html`<p class="lintje-page-header__kicker">${data.kicker}</p>`
            : nothing
        }
        <div class=${classMap({ 'lintje-page-header__row': true, 'is-described': showDescription })}>
          <div class="lintje-page-header__heading">
            <div class="lintje-page-header__title-row">
              ${renderKindIcon(
                data,
                { size: isMobile ? 24 : 32, className: 'lintje-page-header__icon' },
                { size: isMobile ? 24 : 32, className: 'lintje-page-header__mark' },
              )}
              <h2 class="lintje-page-header__title">${data.title}</h2>
              ${
                this.editable
                  ? html`<lintje-icon-button
                      class="lintje-page-header__edit"
                      icon="functioneel-bewerken"
                      label="Naam wijzigen"
                      variant="flat"
                      @click=${() => this.emit('lintje-title-edit')}
                    ></lintje-icon-button>`
                  : nothing
              }
            </div>
            ${
              showDescription
                ? html`<p class="lintje-page-header__description">${data.description}</p>`
                : nothing
            }
          </div>
          <div class=${classMap({ 'lintje-page-header__actions': true, 'is-empty': !this.hasActions })}>
            <!-- Spare, inert and its items are written by the overflow controller. -->
            <lintje-menu-button
              class="lintje-page-header__overflow"
              label="Meer"
              accessible-name="Meer acties"
              @lintje-action=${(event: CustomEvent<{ value: string }>) => {
                event.stopPropagation()
                this.overflow.activate(event.detail.value)
              }}
            ></lintje-menu-button>
            <slot
              name="actions"
              @slotchange=${(event: Event) => {
                this.hasActions = (event.target as HTMLSlotElement).assignedElements().length > 0
                this.overflow.measure()
              }}
            ></slot>
          </div>
        </div>
        ${meta.length > 0 ? html`<p class="lintje-page-header__meta">${meta}</p>` : nothing}
        <slot name="meta"></slot>
        <slot
          name="tabs"
          @slotchange=${() => this.#readTabs()}
        ></slot>
      </div>
    `
  }
}

define('lintje-page-header', LintjePageHeader)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-page-header': LintjePageHeader
  }
}
