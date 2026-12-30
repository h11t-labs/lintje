/**
 * `<lintje-notifications>` — the bell with its unread counter, and the panel it opens.
 *
 * It fetches and marks nothing: the host sets `items`. More unread items than before are spoken
 * from a status region beside the bell. Above 768 px the panel is a popover; below, a full-screen
 * sheet that traps the focus.
 *
 * Events: `lintje-notification-open` `{ id, href? }` (a title was clicked; with an `href`, cancel
 * it to route), `lintje-notifications-read` ("Alles gelezen" was pressed).
 */
import {
  html,
  nothing,
  type PropertyDeclarations,
  type PropertyValues,
  type TemplateResult,
} from 'lit'
import { classMap } from 'lit/directives/class-map.js'
import { keyed } from 'lit/directives/keyed.js'
import { repeat } from 'lit/directives/repeat.js'
import { LintjeElement, define } from '../../../core/element'
import { holdsFocus, standsIn } from '../../../core/focus'
import { RowFocus } from '../../shared/files'
import { MediaController, MOBILE } from '../../../core/media'
import { shadowCss } from '../../../core/styles'
import { iconStyles, renderIcon } from '../../../icons/render'
import { badgeStyles } from '../../feedback/badge/badge'
import '../../feedback/empty-state/empty-state'
import '../../overlays/popover/popover'
import { DialogHold } from '../../shared/dialog'
import { LiveMessage } from '../../shared/live-message'
import tabCss from '../shared/tab.css?inline'
import notificationsCss from './notifications.css?inline'
import dialogCloseCss from '../../shared/dialog-close.css?inline'
import sheetCss from '../../shared/sheet.css?inline'
import { SheetLeave, renderSheetHead } from '../../shared/sheet'
import { isPlainClick } from '../../../core/links'
import { uniqueId } from '../../../core/id'

export interface NotificationItem {
  id: string
  title: string
  /** One line under the title: the file, the reason. */
  text?: string
  /** When, as text the host formatted: "2 minuten geleden". */
  when: string
  href?: string
  unread?: boolean
}

export function countLabel(count: number, max = 9): string {
  return count > max ? `${max}+` : String(count)
}

/** The bell's name says the count as the badge shows it, so a voice command can use it (WCAG 2.5.3). */
export function bellLabel(count: number, max = 9): string {
  return count > 0 ? `Meldingen, ${countLabel(count, max)} ongelezen` : 'Meldingen'
}

export function newsMessage(added: number): string {
  return added === 1 ? '1 nieuwe melding' : `${added} nieuwe meldingen`
}

export class LintjeNotifications extends LintjeElement {
  static override styles = [
    iconStyles,
    shadowCss(dialogCloseCss),
    shadowCss(notificationsCss),
    badgeStyles,
    shadowCss(tabCss),
    shadowCss(sheetCss),
  ]

  static override properties: PropertyDeclarations = {
    items: { attribute: false },
    open: { type: Boolean, reflect: true },
    max: { type: Number },
    variant: { type: String, reflect: true },
    emptyText: { type: String, attribute: 'empty-text' },
  }

  /** Notifications in display order; unread items count towards the counter. */
  items: NotificationItem[] = []
  /**
   * The highest figure the counter shows; above it the figure gets a plus, "9+". The bell's name
   * says the exact count.
   */
  max: number = 9
  /** Whether the panel is open; set it to open it, and the element sets it as the reader toggles. */
  open: boolean = false
  /** `tab`: the bell is a tab of the shell's tab bar below 768 px, with the word Meldingen. */
  declare variant?: 'tab'
  /** The line that stands in the panel without items. */
  emptyText: string = 'Geen meldingen. Wat klaar is of mislukt, verschijnt hier.'

  #shown = 0
  #replaced = false
  readonly #news = new LiveMessage(this)
  #refocus = false
  readonly #rowFocus = new RowFocus()

  readonly #mobile = new MediaController(this, MOBILE)
  readonly #leave = new SheetLeave(
    this,
    () => this.open,
    () => this.#mobile.matches,
  )
  #wasMobile: boolean | null = null
  readonly #panelId = uniqueId('lintje-notifications')

  private get bell(): HTMLButtonElement | null {
    return this.renderRoot.querySelector<HTMLButtonElement>(
      '.lintje-notifications__bell, .lintje-tab-bar__tab',
    )
  }

  private get unread(): number {
    return this.items.filter((item) => item.unread).length
  }

  private hide(returnFocus: boolean): void {
    this.open = false
    if (returnFocus) this.bell?.focus()
  }

  /** Another tab of the shell was tapped: the sheet closes and the focus stays with that tab. */
  leave(): void {
    this.#hold.release(false)
    this.open = false
  }

  // The focus leaving the element closes the popover; the sheet below 768 px holds the focus.
  // A press that takes no focus blurs to nothing, or to a focusable box around the element.
  private readonly onFocusOut = (event: FocusEvent): void => {
    const next = event.relatedTarget as Node | null
    if (!this.open || this.#mobile.matches || !next) return
    if (standsIn(next, this) || standsIn(this, next)) return
    this.hide(false)
  }

  constructor() {
    super()
    this.addEventListener('focusout', this.onFocusOut)
  }

  /** The sheet on a phone has no popover to answer Escape: the hold does, while it is on top. */
  readonly #hold = new DialogHold(() => this.hide(true))

  override connectedCallback(): void {
    super.connectedCallback()
    // Moved on the page while open: the disconnect let go of the focus and the scroll.
    if (this.open && this.hasUpdated) this.requestUpdate()
  }

  override disconnectedCallback(): void {
    this.#hold.release()
    super.disconnectedCallback()
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed)
    // A viewport of 768 px or wider closes the open sheet, as it closes the shell's menu. The hold
    // lets go first, or its trap would pull the bell's focus back into the sheet that goes.
    if (this.#wasMobile === true && !this.#mobile.matches && this.open) {
      this.#hold.release()
      this.hide(true)
    }
    this.#wasMobile = this.#mobile.matches
    if (!changed.has('items')) return
    const count = this.unread
    const before = this.#shown
    this.#replaced = before > 0 && count > 0 && count !== before
    this.#shown = count
    if (this.hasUpdated && count > before) this.#news.say(newsMessage(count - before))
    this.#rowFocus.hold(this.#titles)
    const read = this.renderRoot.querySelector('.lintje-notifications__read')
    if (count === 0 && read && holdsFocus(read)) this.#refocus = true
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed)
    // The next item, else the line that says the list is empty: the panel stays open.
    this.#rowFocus.restore(this.#titles, () => this.#focusEmpty())
    if (this.#refocus) {
      this.#refocus = false
      const first = this.#titles[0]
      if (first) first.focus()
      else this.#focusEmpty()
    }
    // Only the phone's sheet is modal.
    const sheet = this.open && this.#mobile.matches
    if (sheet && !this.#hold.held) this.#holdSheet()
    else if (!sheet && this.#hold.held) this.#hold.release()
  }

  get #titles(): HTMLElement[] {
    return [...this.renderRoot.querySelectorAll<HTMLElement>('.lintje-notifications__title')]
  }

  #focusEmpty(): void {
    const root = this.renderRoot
    ;(
      root.querySelector<HTMLElement>('.lintje-notifications__empty') ??
      root.querySelector<HTMLElement>('.lintje-notifications__close')
    )?.focus()
  }

  #holdSheet(): void {
    const sheet = this.renderRoot.querySelector<HTMLElement>('.lintje-notifications__sheet')
    const close = this.renderRoot.querySelector<HTMLElement>('.lintje-notifications__close')
    if (sheet) this.#hold.hold(sheet, { focus: close ?? true })
  }

  private onPopoverClose(event: CustomEvent<{ reason: string }>): void {
    event.stopPropagation()
    this.hide(event.detail?.reason === 'escape')
  }

  private choose(item: NotificationItem, event: MouseEvent): void {
    if (item.href && !isPlainClick(event)) return
    this.hide(true)
    const followed = this.emit(
      'lintje-notification-open',
      item.href ? { id: item.id, href: item.href } : { id: item.id },
    )
    // With an href the browser follows the link, unless the host cancels the event.
    if (!followed) event.preventDefault()
  }

  private renderItem(item: NotificationItem): TemplateResult {
    const unread = Boolean(item.unread)
    const title = item.href
      ? html`<a
          class="lintje-notifications__title"
          data-id=${item.id}
          href=${item.href}
          @click=${(event: MouseEvent) => this.choose(item, event)}
          >${item.title}</a
        >`
      : html`<button
          type="button"
          class="lintje-notifications__title"
          data-id=${item.id}
          @click=${(event: MouseEvent) => this.choose(item, event)}
        >
          ${item.title}
        </button>`
    return html`<li class=${classMap({ 'lintje-notifications__item': true, 'is-unread': unread })}>
      ${
        unread
          ? html`<span class="lintje-notifications__dot" role="img" aria-label="Ongelezen"></span>`
          : html`<span class="lintje-notifications__dot-space"></span>`
      }
      <div class="lintje-notifications__body">
        ${title}
        ${item.text ? html`<p class="lintje-notifications__text">${item.text}</p>` : nothing}
        <p class="lintje-notifications__when">${item.when}</p>
      </div>
    </li>`
  }

  private renderRead(): TemplateResult | typeof nothing {
    if (this.unread <= 0) return nothing
    return html`<button
      type="button"
      class="lintje-notifications__read"
      @click=${() => this.emit('lintje-notifications-read')}
    >
      Alles gelezen
    </button>`
  }

  private renderPanel(mobile: boolean): TemplateResult {
    return html`<div class=${classMap({ 'lintje-notifications__panel': true, 'is-sheet': mobile })}>
      ${
        mobile
          ? renderSheetHead({
              title: 'Meldingen',
              closeClass: 'lintje-notifications__close',
              extra: this.renderRead(),
              onClose: () => this.hide(true),
            })
          : html`<div class="lintje-notifications__head">
              <h2 class="lintje-notifications__heading">Meldingen</h2>
              ${this.renderRead()}
            </div>`
      }
      ${
        this.items.length
          ? html`<ul class="lintje-notifications__list" role="list">
            ${repeat(
              this.items,
              (item) => item.id,
              (item) => this.renderItem(item),
            )}
          </ul>`
          : html`<lintje-empty-state
              class="lintje-notifications__empty"
              tabindex="-1"
              compact
              text=${this.emptyText}
            ></lintje-empty-state>`
      }
    </div>`
  }

  /** The unread counter: the figure changes with a short movement when new ones arrive. */
  private renderCount(count: number, className: string): TemplateResult | typeof nothing {
    if (count <= 0) return nothing
    return html`<lintje-badge class=${className} variant="unread" aria-hidden="true"
      >${keyed(
        countLabel(count, this.max),
        html`<span
          class=${classMap({ 'lintje-notifications__figure': true, 'is-replaced': this.#replaced })}
          >${countLabel(count, this.max)}</span
        >`,
      )}</lintje-badge
    >`
  }

  /** As a tab: the bell's glyph with the counter on its corner, and the word under it. The counter
   * is drawn here, not as `<lintje-badge>`, so the tab's smaller size reaches it. */
  private renderTab(count: number): TemplateResult {
    return html`<span class="lintje-tab-bar__glyph" aria-hidden="true"
        >${renderIcon('functioneel-bel', { size: 24 })}${
          count > 0
            ? html`<span class="lintje-badge lintje-badge--unread lintje-tab-bar__badge"
                ><span class="lintje-badge__value">${countLabel(count, this.max)}</span></span
              >`
            : nothing
        }</span
      ><span class="lintje-tab-bar__label">Meldingen</span>${
        // The tab is named by its word; the count follows it, heard only.
        count > 0
          ? html`<span class="visually-hidden">, ${countLabel(count, this.max)} ongelezen</span>`
          : nothing
      }`
  }

  protected override render(): TemplateResult {
    const count = this.unread
    const mobile = this.#mobile.matches
    const tab = this.variant === 'tab'
    const leaving = this.#leave.leaving
    // The popover stands right after the bell: its previous sibling is what it is placed by.
    return html`<button
        type="button"
        class=${classMap({
          'lintje-notifications__bell': !tab,
          'lintje-tab-bar__tab': tab,
          'focus-inset': tab,
          'is-open': this.open,
        })}
        aria-label=${tab ? nothing : bellLabel(count, this.max)}
        aria-haspopup="dialog"
        aria-expanded=${String(this.open)}
        aria-controls=${this.#panelId}
        @click=${() => (this.open ? this.hide(false) : (this.open = true))}
      >
        ${tab ? this.renderTab(count) : html`${renderIcon('functioneel-bel', { size: 20 })}${this.renderCount(count, 'lintje-notifications__count')}`}
      </button>
      ${
        mobile
          ? this.open || leaving
            ? html`<div
                class=${classMap({
                  'lintje-sheet__scrim': true,
                  'lintje-sheet__scrim--tab': tab,
                  'lintje-notifications__scrim': true,
                  'is-leaving': leaving,
                })}
                @click=${() => this.hide(true)}
              ></div><div
              id=${this.#panelId}
              class=${classMap({
                'lintje-sheet': true,
                'lintje-sheet--tab': tab,
                'lintje-notifications__sheet': true,
                'is-leaving': leaving,
              })}
              ?inert=${leaving}
              @animationend=${this.#leave.end}
              role=${leaving ? nothing : 'dialog'}
              aria-modal=${leaving ? nothing : 'true'}
              aria-label="Meldingen"
              tabindex="-1"
            >
              ${this.renderPanel(true)}
            </div>`
            : nothing
          : html`<lintje-popover
            id=${this.#panelId}
            panel-role="dialog"
            label="Meldingen"
            placement="bottom-end"
            ?open=${this.open}
            @lintje-close=${this.onPopoverClose}
            >${this.renderPanel(false)}</lintje-popover
          >`
      }
      <span class="visually-hidden" role="status">${this.#news.text}</span>`
  }
}

define('lintje-notifications', LintjeNotifications)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-notifications': LintjeNotifications
  }
}
