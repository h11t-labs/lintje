/**
 * `<lintje-tabs>` — switches between panels slotted under each tab's `value`.
 *
 * The host holds `value`: the tabs only ask. The row is one tab stop; arrows choose at once. When
 * every tab is a link, the row is a `<nav>` of links with the same look, and the content under it
 * is the page's, not a tab panel.
 *
 * The line variant stays one row: from 768 px the last tabs that do not fit go into a menu "Meer",
 * measured. The row keeps its order: for a tab chosen there, the menu's button takes its name and
 * the chosen look. Below 768 px the row scrolls.
 *
 * Events: `lintje-tab-change` `{ value: string }`, `lintje-navigate` `{ href }` (a tab with an
 * `href`).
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
import { passFocus } from '../../../core/focus'
import { MOBILE, MediaController } from '../../../core/media'
import { shadowCss } from '../../../core/styles'
import { iconStyles, renderIcon } from '../../../icons/render'
import '../../actions/menu-button/menu-button'
import type { LintjeMenuButton, MenuItem } from '../../actions/menu-button/menu-button'
import '../../feedback/badge/badge'
import { FrameResizeObserver } from '../../shared/frame-resize-observer'
import { overflowCount } from '../../shared/overflow'
import tabsCss from './tabs.css?inline'
import { isPlainClick } from '../../../core/links'

export interface TabItem {
  /** What `lintje-tab-change` carries and the name of the panel's slot. */
  value: string
  label: string
  href?: string
  /** A count badge after the label; `null` while it loads keeps the badge's place, empty. */
  count?: number | null
  /** A word beside the label ("Nieuw"); two words at most. */
  badge?: string
  /** The panel variant's icon, by file name. */
  icon?: string
  /** The panel variant's line under the label, hidden on a phone. */
  hint?: string
  disabled?: boolean
}

export type TabsVariant = 'line' | 'panel'

export function scrollEdges(
  scrollLeft: number,
  clientWidth: number,
  scrollWidth: number,
): { start: boolean; end: boolean } {
  return { start: scrollLeft > 1, end: scrollLeft + clientWidth < scrollWidth - 1 }
}

export function scrollToShow(
  tabLeft: number,
  tabWidth: number,
  scrollLeft: number,
  clientWidth: number,
): number {
  if (tabLeft < scrollLeft) return tabLeft
  if (tabLeft + tabWidth > scrollLeft + clientWidth) return tabLeft + tabWidth - clientWidth
  return scrollLeft
}

/**
 * A tab as a row of "Meer"; its badge and count stand at the end. `checked` only while the chosen
 * tab is in the menu, so no row draws a circle in a menu without a choice.
 */
function menuRow(tab: TabItem, checked?: boolean): MenuItem {
  return {
    value: tab.value,
    label: tab.label,
    href: tab.href,
    disabled: tab.disabled,
    checked,
    radio: true,
    hint:
      [tab.badge, tab.count].filter((part) => part != null && part !== '').join(' ') || undefined,
  }
}

const MORE = 'Meer'

export class LintjeTabs extends LintjeElement {
  static override styles = [iconStyles, shadowCss(tabsCss)]

  static override properties: PropertyDeclarations = {
    tabs: { attribute: false },
    value: { type: String },
    label: { type: String },
    variant: { type: String, reflect: true },
    panelSlotted: { state: true },
  }

  /** Tabs in display order. In panel mode each tab's value names its slot. */
  tabs: TabItem[] = []
  /** The chosen tab's value; the first tab when unset. */
  declare value?: string
  /** Accessible name of the tab list or navigation. */
  label: string = ''
  /**
   * `line` (default): a row over the content. `panel`: large tabs that head a bordered panel, each
   * with an icon and a hint; on a phone the icon stands above the label, the hint under it.
   */
  variant: TabsVariant = 'line'
  /** A row of links: whether the host slotted content under the chosen one. */
  panelSlotted: boolean = false
  private readonly mobile = new MediaController(this, MOBILE)
  #resize = new FrameResizeObserver(() => this.measure())
  #observed: Element[] = []
  /** Where the list last scrolled to by itself; anywhere else, the reader scrolled it. */
  #place = 0
  /** A press inside a panel: Safari focuses the panel itself when the pressed control takes no
      focus, and that focus draws no ring. */
  #pressed = false

  /** Only the press itself counts: one cancelled or released elsewhere leaves no mark. */
  private readonly onPanelPress = (): void => {
    this.#pressed = true
    document.addEventListener('pointerup', this.onPressEnd, true)
    document.addEventListener('pointercancel', this.onPressEnd, true)
  }

  private readonly onPressEnd = (): void => {
    this.#pressed = false
    document.removeEventListener('pointerup', this.onPressEnd, true)
    document.removeEventListener('pointercancel', this.onPressEnd, true)
  }

  private onPanelSlotChange(event: Event): void {
    this.panelSlotted = (event.target as HTMLSlotElement).assignedElements().length > 0
  }

  private onPanelFocus(event: FocusEvent): void {
    ;(event.currentTarget as HTMLElement).classList.toggle('is-pointer', this.#pressed)
    this.#pressed = false
  }

  get selectedIndex(): number {
    const index = this.tabs.findIndex((tab) => tab.value === this.value)
    return index < 0 ? 0 : index
  }

  /** Every tab a link: the row is navigation between pages. */
  private get isNav(): boolean {
    return this.tabs.length > 0 && this.tabs.every((tab) => Boolean(tab.href))
  }

  private get list(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>('.lintje-tabs__list')
  }

  private get more(): LintjeMenuButton | null {
    return this.renderRoot.querySelector<LintjeMenuButton>('.lintje-tabs__more')
  }

  private tabElement(index: number): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(`#tab-${index}`)
  }

  // A move disconnects and reconnects without a new render: the observer comes back here, and the
  // browser has put the list back at its start.
  override connectedCallback(): void {
    super.connectedCallback()
    if (this.hasUpdated) this.measure(true)
  }

  override disconnectedCallback(): void {
    this.#resize.disconnect()
    this.#observed = []
    this.onPressEnd()
    super.disconnectedCallback()
  }

  private choose(index: number, event?: MouseEvent): void {
    const tab = this.tabs[index]
    if (!tab || tab.disabled) return
    this.emit('lintje-tab-change', { value: tab.value })
    if (tab.href) this.followLink(tab.href, event)
  }

  private onClick(event: MouseEvent, index: number): void {
    const tab = this.tabs[index]
    if (!tab) return
    if (tab.href && !tab.disabled && !isPlainClick(event)) return
    this.choose(index, event)
  }

  private onKeydown(event: KeyboardEvent): void {
    // A tab in "Meer" is not in the row: the arrows pass it.
    const row = this.tabs.map((_, index) => index).filter((i) => !this.tabElement(i)?.inert)
    if (!row.length) return
    const active = this.shadowRoot?.activeElement
    const current = Math.max(
      0,
      row.findIndex((index) => this.tabElement(index) === active),
    )
    let next: number | undefined
    if (event.key === 'ArrowRight') next = row[(current + 1) % row.length]
    else if (event.key === 'ArrowLeft') next = row.at(current - 1)
    else if (event.key === 'Home') next = row[0]
    else if (event.key === 'End') next = row.at(-1)
    if (next === undefined) return
    event.preventDefault()
    this.tabElement(next)?.focus()
    // A link tab is a page: an arrow only moves the focus, Enter goes there.
    if (!this.tabs[next]?.href) this.choose(next)
  }

  // Straight onto the list: a reactive property set after a render would draw it twice.
  private measureEdges(): void {
    const list = this.list
    if (!list) return
    const edges = scrollEdges(list.scrollLeft, list.clientWidth, list.scrollWidth)
    list.classList.toggle('is-scroll-start', edges.start)
    list.classList.toggle('is-scroll-end', edges.end)
  }

  private measure(moved = false): void {
    this.observeRow()
    this.foldRow()
    this.showChosen(moved)
    this.measureEdges()
  }

  /**
   * Scrolls the chosen tab into sight: after a choice (`moved`), and when widths change later, as
   * when the font arrives or the menu empties on a phone. Not then when the reader has scrolled.
   */
  private showChosen(moved: boolean): void {
    const list = this.list
    const tab = this.tabElement(this.selectedIndex)
    if (!list || !tab) return
    // A list that fits more scrolls less far, so the browser may have moved it back.
    const place = Math.min(this.#place, list.scrollWidth - list.clientWidth)
    if (!moved && Math.abs(list.scrollLeft - place) > 1) return
    if (list.scrollWidth > list.clientWidth) {
      list.scrollLeft = scrollToShow(
        tab.offsetLeft,
        tab.offsetWidth,
        list.scrollLeft,
        list.clientWidth,
      )
    }
    this.#place = list.scrollLeft
  }

  /** Every box whose width decides what fits: a font or a count that comes later is seen too. */
  private observeRow(): void {
    const row = this.renderRoot.querySelector('.lintje-tabs__row')
    const boxes = [row, ...(this.list?.children ?? []), this.more].filter((box) => box !== null)
    if (
      boxes.length === this.#observed.length &&
      boxes.every((box, index) => box === this.#observed[index])
    )
      return
    this.#resize.disconnect()
    for (const box of boxes) this.#resize.observe(box)
    this.#observed = boxes
  }

  /**
   * Puts the last tabs that do not fit into "Meer"; the first never goes. A tab in the menu and a
   * spare menu stay laid out, invisible, and the menu's button counts as wide as its longest name,
   * so no width depends on the outcome or on the choice. Straight onto the elements, like the
   * edges.
   */
  private foldRow(): void {
    const row = this.renderRoot.querySelector<HTMLElement>('.lintje-tabs__row')
    if (!row) return
    const more = this.more
    const tabs = this.tabs.map((_, index) => this.tabElement(index)!)
    const chosen = tabs[this.selectedIndex]
    const width = (box?: Element | null): number => box?.getBoundingClientRect().width ?? 0
    const last = [...tabs].reverse()
    const names = last.map((tab) => width(tab.querySelector('.lintje-tabs__label')))
    const word = width(row.querySelector('.lintje-tabs__more-word'))
    const around = width(more) - width(more?.renderRoot?.querySelector?.('.lintje-button__label'))
    // The half pixel the helper gives would wrap the last tab here; a hundredth stays, for the
    // rounding of a zoomed page. The button gets a whole one, or it would cut its longest name.
    const count =
      more && !this.mobile.matches
        ? overflowCount(
            last.map((tab) => ({ width: width(tab), fixed: tab === tabs[0] })),
            (hidden) => around + Math.max(word, ...names.slice(0, hidden)) + 1,
            0,
            width(row) - 0.49,
          )
        : 0
    const folded = new Set(last.slice(0, count))
    const spare = folded.size === 0
    row.classList.toggle('has-more', !spare)
    const claim = [...folded].reduce((sum, tab) => sum + width(tab), 0)
    row.style.setProperty('--lintje-tabs-folded', `${claim}px`)
    const put = (tab: HTMLElement, away: boolean): void => {
      tab.classList.toggle('is-folded', away)
      tab.inert = away
    }
    // What comes back is there before what goes, so it can take the focus of what goes.
    for (const tab of tabs) if (!folded.has(tab)) put(tab, false)
    if (!this.isNav) {
      // With the chosen tab in the menu, Tab reaches the row at its first.
      const stop = chosen && folded.has(chosen) ? tabs[0] : chosen
      for (const tab of tabs) tab.tabIndex = tab === stop ? 0 : -1
    }
    if (more) {
      if (spare) {
        passFocus(more, [chosen])
        more.open = false
      }
      more.classList.toggle('is-spare', spare)
      more.inert = spare
      this.fillMore(
        more,
        tabs.filter((tab) => folded.has(tab)).map((tab) => tabs.indexOf(tab)),
      )
    }
    for (const tab of folded) {
      if (!tab.inert) passFocus(tab, [more])
      put(tab, true)
    }
  }

  private fillMore(more: LintjeMenuButton, folded: number[]): void {
    const inside = folded.includes(this.selectedIndex)
    const name = this.tabs[this.selectedIndex]?.label
    const what = this.isNav ? "Meer pagina's" : 'Meer tabs'
    more.label = inside && name ? name : MORE
    more.accessibleName = inside ? `${what}, gekozen: ${name}` : what
    more.classList.toggle('is-selected', inside)
    more.items = folded.map((index) =>
      menuRow(this.tabs[index]!, inside ? index === this.selectedIndex : undefined),
    )
  }

  /** The menu sends a link row's `lintje-navigate` itself. */
  private onMore(event: CustomEvent<{ value: string }>): void {
    event.stopPropagation()
    this.emit('lintje-tab-change', { value: event.detail.value })
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed)
    this.measure(changed.has('value') || changed.has('tabs'))
  }

  private renderTab(tab: TabItem, index: number, selected: boolean): TemplateResult {
    const classes = classMap({
      'lintje-tabs__tab': true,
      'focus-inset': true,
      'is-selected': selected,
      'is-disabled': Boolean(tab.disabled),
    })
    const label = html`<span class="lintje-tabs__label bold-room" data-text=${tab.label}>${tab.label}</span>${
      tab.count === undefined
        ? nothing
        : html`<lintje-badge variant="count">${tab.count ?? ''}</lintje-badge>`
    }${tab.badge ? html`<lintje-badge tone="info">${tab.badge}</lintje-badge>` : nothing}`
    const content =
      this.variant === 'panel'
        ? html`${tab.icon ? renderIcon(tab.icon, { size: 24, className: 'lintje-tabs__icon' }) : nothing}<span
              class="lintje-tabs__text"
              ><span class="lintje-tabs__head">${label}</span>${
                tab.hint ? html`<span class="lintje-tabs__hint">${tab.hint}</span>` : nothing
              }</span
            >`
        : label
    if (this.isNav) {
      // A disabled page is a link without a target: `aria-disabled` needs the link role.
      return tab.disabled
        ? html`<a id="tab-${index}" class=${classes} role="link" aria-disabled="true">${content}</a>`
        : html`<a
            id="tab-${index}"
            class=${classes}
            href=${tab.href!}
            aria-current=${selected ? 'page' : nothing}
            @click=${(event: MouseEvent) => this.onClick(event, index)}
            >${content}</a
          >`
    }
    if (tab.href && !tab.disabled) {
      return html`<a
        id="tab-${index}"
        class=${classes}
        role="tab"
        href=${tab.href}
        aria-selected=${String(selected)}
        aria-controls="panel-${index}"
        @click=${(event: MouseEvent) => this.onClick(event, index)}
        >${content}</a
      >`
    }
    return html`<button
      id="tab-${index}"
      type="button"
      class=${classes}
      role="tab"
      aria-selected=${String(selected)}
      aria-controls="panel-${index}"
      aria-disabled=${tab.disabled ? 'true' : nothing}
      @click=${(event: MouseEvent) => this.onClick(event, index)}
    >
      ${content}
    </button>`
  }

  protected override render(): TemplateResult {
    const chosen = this.selectedIndex
    const nav = this.isNav
    const list = html`<div
      class="lintje-tabs__list"
      role=${nav ? nothing : 'tablist'}
      aria-label=${nav ? nothing : this.label || nothing}
      @keydown=${nav ? nothing : this.onKeydown}
      @scroll=${this.measureEdges}
    >
      ${this.tabs.map((tab, index) => this.renderTab(tab, index, index === chosen))}
    </div>`
    // Beside the list, not in it: a tablist holds tabs only.
    const row = html`<div class="lintje-tabs__row">
      ${list}
      ${
        this.variant === 'panel'
          ? nothing
          : html`<lintje-menu-button
              class="lintje-tabs__more"
              variant="tertiary"
              @lintje-action=${this.onMore}
            ></lintje-menu-button
            ><span class="lintje-tabs__more-word" aria-hidden="true">${MORE}</span>`
      }
    </div>`
    const classes = classMap({
      'lintje-tabs': true,
      'lintje-tabs--panel': this.variant === 'panel',
    })
    if (nav) {
      // Under a row of links the content is usually the page's own: the panel shows only for
      // what the host slots under the chosen one, also later, so an empty one adds no room.
      return html`<div class=${classes}>
        <nav aria-label=${this.label || nothing}>${row}</nav>
        <div class="lintje-tabs__panel" ?hidden=${!this.panelSlotted}>
          <slot name=${this.tabs[chosen]!.value} @slotchange=${this.onPanelSlotChange}></slot>
        </div>
      </div>`
    }
    return html`<div class=${classes}>
      ${row}
      ${this.tabs.map(
        (tab, index) => html`<div
          id="panel-${index}"
          class="lintje-tabs__panel"
          role="tabpanel"
          aria-labelledby="tab-${index}"
          tabindex="0"
          ?hidden=${index !== chosen}
          @pointerdown=${this.onPanelPress}
          @focus=${this.onPanelFocus}
          @blur=${(event: FocusEvent) => (event.currentTarget as HTMLElement).classList.remove('is-pointer')}
        >
          <slot name=${tab.value}></slot>
        </div>`,
      )}
    </div>`
  }
}

define('lintje-tabs', LintjeTabs)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-tabs': LintjeTabs
  }
}
