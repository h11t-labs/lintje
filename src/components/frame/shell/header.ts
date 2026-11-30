/**
 * The header of the top layout: a logo bar and a navigation bar, as two render functions styled
 * by `header.css`. The calling element adopts the stylesheet and owns all state (open group,
 * active page, clicks); the functions read no URL.
 *
 * When the entries do not fit (`collapsed`) they give way to "Menu". They stay in the DOM, hidden,
 * so their width can be measured in either state (`SubmenuController`).
 */
import {
  html,
  nothing,
  type ReactiveController,
  type ReactiveControllerHost,
  type TemplateResult,
} from 'lit'
import { classMap } from 'lit/directives/class-map.js'
import { renderIcon } from '../../../icons/render'
import { isPlainClick } from '../../../core/links'
import { MOBILE, MediaController } from '../../../core/media'
import { ownsEscape } from '../../shared/focus-trap'
import { holdsFocus, passFocus } from '../../../core/focus'
import '../../actions/logo/logo'
import { renderBadge } from '../../feedback/badge/badge'
import type { ShellLink } from '../../../types'
import { answerEscape, isFreshEscape } from '../../../core/escape'

/** Pages as the bars draw them: adjacent loose pages form one group without a heading. */
export interface NavGroup {
  heading?: string
  items: ShellLink[]
}

export interface LogoBarOptions {
  /** URL or data URI of an emblem the host resolved itself; wins over `emblem`. */
  logo?: string
  /** The theme's emblem (the ribbon) by file name, with the organisation's name and byline. */
  emblem?: { name: string; label: string; byline?: string }
  /** The environment outside production ("Acceptatie"); a phone shows its first three letters. */
  environment?: string
  /** Without it the logo is not a link. */
  home?: { href: string; onNavigate: (event: MouseEvent) => void }
}

/**
 * The home link's description. Its name is what the logo shows, the organisation (WCAG 2.5.3);
 * only a logo without a name leaves this as the name, so the link is never nameless.
 */
export const HOME_LABEL = 'Naar de startpagina'

export function renderLogoBar(options: LogoBarOptions): TemplateResult {
  const { logo, emblem, environment, home } = options
  const drawing = html`<lintje-logo
    full
    src=${logo ?? nothing}
    name=${emblem?.name ?? nothing}
    alt=${emblem?.label ?? nothing}
    byline=${emblem?.byline ?? nothing}
  ></lintje-logo>`
  return html`<div class="lintje-logobar">
    ${
      home
        ? html`<a
          class="lintje-logobar__home focus-inset"
          href=${home.href}
          aria-label=${emblem?.label ? nothing : HOME_LABEL}
          title=${HOME_LABEL}
          @click=${(event: MouseEvent) => {
            if (isPlainClick(event)) home.onNavigate(event)
          }}
          >${drawing}</a
        >`
        : drawing
    }
    ${
      environment
        ? html`<p class="lintje-logobar__environment" title=${environment}>
          <span class="lintje-logobar__environment-label">${environment}</span>
          <span class="lintje-logobar__environment-short" aria-hidden="true"
            >${environment.slice(0, 3)}</span
          >
        </p>`
        : nothing
    }
  </div>`
}

/** `NavBarOptions.open` while the panel of "Menu", the whole menu, is open. */
export const WHOLE_MENU = -1

export interface NavBarOptions {
  /** Unique within the calling shadow root: the submenus' ids are built from it. */
  id: string
  groups: NavGroup[]
  /** Index in `groups` of the open group, `WHOLE_MENU`, or `null`. */
  open: number | null
  collapsed?: boolean
  /** A plain click on an entry with a page. */
  onNavigate: (item: ShellLink, event: MouseEvent) => void
  /** A click on an entry with `action`. */
  onAction?: (item: ShellLink) => void
  /** Opens the submenu of this group, or closes whichever is open (`null`). */
  onOpen: (index: number | null) => void
  start?: TemplateResult | typeof nothing
  end?: TemplateResult | typeof nothing
}

/** An entry the reader can open: it has a page and nothing withholds it. */
export const hasPage = (item: ShellLink): boolean => Boolean(item.href) && !item.noAccess

/** An entry that opens something of the host's (`action`) instead of a page. */
export const isAction = (item: ShellLink): boolean =>
  Boolean(item.action) && !item.href && !item.noAccess

/** Why an entry cannot be opened, in words: `aria-disabled` means nothing on a plain span, and
 * the muted colour alone is no reason (rule 13). Only heard: in the bar and the shut rail. */
export function unavailableWord(item: ShellLink): TemplateResult {
  return html`<span class="visually-hidden"
    >${item.noAccess ? ', geen toegang' : ', niet beschikbaar'}</span
  >`
}

/** The lock, or the words "geen toegang": the strikethrough alone is not a reason (rule 13). */
export function noAccessMark(className: string): TemplateResult {
  const glyph = renderIcon('gebruiksvoorwerpen-hangslot-dicht', { size: 16, label: 'Geen toegang' })
  return glyph === nothing ? html`<span class=${className}>geen toegang</span>` : glyph
}

/** An entry without a page says so where it is seen, in small text; heard once, after a pause. */
export function unavailableNote(className: string): TemplateResult {
  return html`<span class=${className}><span class="visually-hidden">, </span>niet beschikbaar</span>`
}

function follow(options: NavBarOptions, item: ShellLink, event: MouseEvent): void {
  if (!isPlainClick(event)) return
  // A page chosen in a group closes the group with the link in it: the focus goes to the group's
  // button, as Escape puts it there, and the host takes it on to its new page.
  const link = event.currentTarget as Element
  const group = link.closest('.lintje-navbar__submenu')?.parentElement
  passFocus(link, [group?.querySelector<HTMLElement>(':scope > .lintje-navbar__entry')])
  options.onOpen(null)
  options.onNavigate(item, event)
}

function pageBadge(item: ShellLink): TemplateResult | typeof nothing {
  const badge = item.badge
  if (!badge) return nothing
  return renderBadge({
    value: badge.value,
    variant: badge.tone === 'new' ? 'label' : badge.tone === 'action' ? 'unread' : 'count',
    label: badge.label,
    className: 'lintje-navbar__badge',
  })
}

/** An entry with `action`: a button with the entry's look, marked when the host says the reader is on it. */
function actionButton(
  options: NavBarOptions,
  item: ShellLink,
  className: string,
  content: TemplateResult,
): TemplateResult {
  return html`<button
    type="button"
    class=${classMap({
      [className]: true,
      [`${className}--action`]: true,
      'focus-inset': true,
      'is-active': Boolean(item.active),
    })}
    aria-current=${item.active ? 'page' : nothing}
    @click=${() => {
      options.onOpen(null)
      options.onAction?.(item)
    }}
  >
    ${content}
  </button>`
}

function barLink(options: NavBarOptions, item: ShellLink): TemplateResult {
  if (isAction(item)) {
    return actionButton(
      options,
      item,
      'lintje-navbar__entry',
      html`<span class="lintje-navbar__label">${item.label}</span>`,
    )
  }
  if (!hasPage(item)) {
    // Behind the label: the lock of an entry without access. An entry without a page is only
    // muted in the bar, where small words beside it crowded the row; it says so to a screen reader.
    return html`<span
      class=${classMap({
        'lintje-navbar__entry': true,
        'is-unavailable': true,
        'is-no-access': Boolean(item.noAccess),
      })}
      aria-disabled="true"
      ><span class="lintje-navbar__label">${item.label}</span>${
        item.noAccess ? noAccessMark('lintje-navbar__note') : unavailableWord(item)
      }</span
    >`
  }
  const active = Boolean(item.active)
  return html`<a
    class=${classMap({ 'lintje-navbar__entry': true, 'focus-inset': true, 'is-active': active })}
    href=${item.href as string}
    aria-current=${active ? 'page' : nothing}
    @click=${(event: MouseEvent) => follow(options, item, event)}
    ><span class="lintje-navbar__label">${item.label}</span></a
  >`
}

function pageLink(options: NavBarOptions, item: ShellLink): TemplateResult {
  const content = html`${renderIcon(item.icon, { size: 20, src: item.iconSrc })}
    <span class="lintje-navbar__page-text">
      <span class="lintje-navbar__label">${item.label}</span>
      ${hasPage(item) || isAction(item) || item.noAccess ? nothing : unavailableNote('lintje-navbar__note')}
      ${
        item.metric
          ? html`<span class="lintje-navbar__metric"
              ><span class="lintje-navbar__metric-value">${item.metric.value}</span> ${
                item.metric.label
              }</span
            >`
          : nothing
      }
    </span>
    ${item.noAccess ? noAccessMark('lintje-navbar__note') : nothing}
    ${pageBadge(item)}`
  if (isAction(item)) return actionButton(options, item, 'lintje-navbar__page', content)
  if (!hasPage(item)) {
    return html`<span
      class=${classMap({
        'lintje-navbar__page': true,
        'is-unavailable': true,
        'is-no-access': Boolean(item.noAccess),
      })}
      aria-disabled="true"
      >${content}</span
    >`
  }
  const active = Boolean(item.active)
  return html`<a
    class=${classMap({ 'lintje-navbar__page': true, 'is-active': active })}
    href=${item.href as string}
    aria-current=${active ? 'page' : nothing}
    @click=${(event: MouseEvent) => follow(options, item, event)}
    >${content}</a
  >`
}

/** A finger is down on this entry; its click is a tap. */
const touching = new WeakSet<Element>()
/** This entry's group was opened by a tap, so leaving the bar leaves it open. Every way of opening
 * a group (its `mouseenter` or its click) sets or clears the mark. */
const tapped = new WeakSet<Element>()
/** Whether a group was open when a finger came down on it: the tap's own `mouseenter` opens it
 * before the click arrives. */
const openAtTouch = new WeakMap<Element, boolean>()

function barPanel(
  options: NavBarOptions,
  index: number,
  panel: string,
  label: string,
  active: boolean,
  content: (entry: string) => TemplateResult,
  extra: Record<string, boolean> = {},
): TemplateResult {
  const open = options.open === index
  const whole = index === WHOLE_MENU
  const entry = `${panel}-entry`
  return html`<div class="lintje-navbar__group">
    <button
      type="button"
      id=${entry}
      class=${classMap({
        'lintje-navbar__entry': true,
        'lintje-navbar__entry--group': true,
        'focus-inset': true,
        'is-active': active,
        'is-open': open,
        ...extra,
      })}
      aria-expanded=${whole ? nothing : String(open)}
      aria-controls=${whole && !open ? nothing : panel}
      @pointerdown=${
        whole
          ? nothing
          : (event: PointerEvent) => {
              const button = event.currentTarget as Element
              if (event.pointerType === 'touch') {
                touching.add(button)
                openAtTouch.set(button, open)
              } else {
                touching.delete(button)
                openAtTouch.delete(button)
              }
            }
      }
      @click=${(event: MouseEvent) => {
        const button = event.currentTarget as Element
        // A tap brings its own `mouseenter` before this click, so the mark goes on here.
        if (event.detail !== 0 && touching.has(button)) tapped.add(button)
        else tapped.delete(button)
        touching.delete(button)
        // A mouse click never closes a group: hover has opened it already, and closing again
        // would make the entry blink. A tap and "Menu" toggle, as do Enter and space.
        const touched = openAtTouch.get(button)
        openAtTouch.delete(button)
        const was = touched ?? open
        const toggles = whole || event.detail === 0 || touched !== undefined
        options.onOpen(was && toggles ? null : index)
      }}
      @mouseenter=${
        whole
          ? nothing
          : (event: MouseEvent) => {
              tapped.delete(event.currentTarget as Element)
              options.onOpen(index)
            }
      }
    >
      ${
        whole
          ? open
            ? html`<span class="lintje-navbar__label">Sluiten</span>${renderIcon('functioneel-kruis', { size: 16 })}`
            : html`${renderIcon('functioneel-menu', { size: 16 })}<span class="lintje-navbar__label">${label}</span>`
          : html`<span class="lintje-navbar__label">${label}</span>
              ${renderIcon('functioneel-delta-omlaag', { size: 16, rotate: open ? 180 : undefined })}`
      }
    </button>
    ${open ? html`<div id=${panel} class="lintje-navbar__submenu">${content(entry)}</div>` : nothing}
  </div>`
}

function pageList(options: NavBarOptions, items: ShellLink[], labelledBy: string): TemplateResult {
  return html`<ul class="lintje-navbar__pages" aria-labelledby=${labelledBy}>
    ${items.map((item) => html`<li class="lintje-navbar__item">${pageLink(options, item)}</li>`)}
  </ul>`
}

const isActiveIn = (items: ShellLink[]): boolean =>
  items.some((item) => (hasPage(item) || isAction(item)) && Boolean(item.active))

function barGroup(options: NavBarOptions, group: NavGroup, index: number): TemplateResult {
  return barPanel(
    options,
    index,
    `${options.id}-submenu-${index}`,
    group.heading ?? '',
    isActiveIn(group.items),
    (entry) => pageList(options, group.items, entry),
  )
}

/**
 * "Menu": headingless pages first, then each headed group under its heading. It never carries the
 * active edge: the reader's page is nearly always in it, so the mark would say nothing.
 */
function barMenu(options: NavBarOptions): TemplateResult {
  const panel = `${options.id}-menu`
  const loose = options.groups.filter((group) => !group.heading).flatMap((group) => group.items)
  return barPanel(
    options,
    WHOLE_MENU,
    panel,
    'Menu',
    false,
    (entry) => html`${loose.length ? pageList(options, loose, entry) : nothing}
      ${options.groups.map((group, index) => {
        if (!group.heading) return nothing
        const heading = `${panel}-heading-${index}`
        return html`<p id=${heading} class="lintje-navbar__heading">${group.heading}</p>
          ${pageList(options, group.items, heading)}`
      })}`,
    { 'lintje-navbar__entry--menu': true },
  )
}

export function renderNavBar(options: NavBarOptions): TemplateResult {
  const collapsed = Boolean(options.collapsed)
  // "Menu" was opened by a click and a group by a tap, so leaving the bar closes neither: the
  // mouse resting elsewhere on the page takes the hover back after a tap.
  const leave = (event: MouseEvent): void => {
    if (options.open === WHOLE_MENU) return
    const entry = (event.currentTarget as Element).querySelector('.lintje-navbar__entry.is-open')
    if (entry && tapped.has(entry)) return
    options.onOpen(null)
  }
  return html`<div class="lintje-navbar" @mouseleave=${leave}>
    <div class="lintje-navbar__start">
      ${options.start ?? nothing}
      <nav class="lintje-navbar__entries" aria-label="Hoofdnavigatie">
        <div
          class=${classMap({ 'lintje-navbar__list': true, 'is-hidden': collapsed })}
          ?inert=${collapsed}
          aria-hidden=${collapsed ? 'true' : nothing}
        >
          ${options.groups.map((group, index) =>
            group.heading
              ? barGroup(options, group, index)
              : group.items.map((item) => barLink(options, item)),
          )}
        </div>
        ${collapsed ? barMenu(options) : nothing}
      </nav>
    </div>
    ${options.end ? html`<div class="lintje-navbar__end">${options.end}</div>` : nothing}
  </div>`
}

export interface SubmenuHost extends ReactiveControllerHost {
  /** As `NavBarOptions.open`. */
  openGroup: number | null
  readonly renderRoot: HTMLElement | DocumentFragment
}

/**
 * Closes the open submenu from outside the bar: Escape (unless a dialog over the bar owns it), a
 * click outside, focus leaving, a viewport under 768 px. It also decides `collapsed` (`measure`).
 * Both widths compared are independent of the outcome, so it cannot flip back and forth.
 */
export class SubmenuController implements ReactiveController {
  readonly #mobile: MediaController
  /** Pass as `NavBarOptions.collapsed`. */
  collapsed = false
  #observer: ResizeObserver | null = null
  #observed: Element[] = []

  constructor(private readonly host: SubmenuHost) {
    host.addController(this)
    this.#mobile = new MediaController(host, MOBILE)
  }

  get #bar(): HTMLElement | null {
    return this.host.renderRoot.querySelector<HTMLElement>('.lintje-navbar')
  }

  readonly #onKeyDown = (event: KeyboardEvent): void => {
    if (!isFreshEscape(event) || this.host.openGroup === null) return
    const bar = this.#bar
    if (bar && !ownsEscape(bar)) return
    answerEscape(event)
    const entry = this.host.renderRoot.querySelector<HTMLButtonElement>(
      '.lintje-navbar__entry[aria-expanded="true"]',
    )
    // A submenu opened by hover closes without taking the focus from where it is.
    const group = entry?.parentElement
    const refocus = group ? holdsFocus(group) : false
    this.host.openGroup = null
    if (refocus) entry?.focus()
  }

  readonly #onClick = (event: MouseEvent): void => {
    if (this.host.openGroup === null) return
    const bar = this.#bar
    if (bar && event.composedPath().includes(bar)) return
    this.host.openGroup = null
  }

  /** Focus to nowhere (a click on the page) is `#onClick`'s. */
  readonly #onFocusOut = (event: Event): void => {
    if (this.host.openGroup === null) return
    const next = (event as FocusEvent).relatedTarget as Node | null
    const bar = this.#bar
    if (!next || !bar || bar.contains(next)) return
    this.host.openGroup = null
  }

  hostConnected(): void {
    document.addEventListener('keydown', this.#onKeyDown)
    document.addEventListener('click', this.#onClick)
    this.host.renderRoot.addEventListener('focusout', this.#onFocusOut)
  }

  hostDisconnected(): void {
    document.removeEventListener('keydown', this.#onKeyDown)
    document.removeEventListener('click', this.#onClick)
    this.host.renderRoot.removeEventListener('focusout', this.#onFocusOut)
    this.#observer?.disconnect()
    this.#observer = null
    this.#observed = []
  }

  /** Below 768 px there is no bar: the open group closes and stays closed on widening. */
  hostUpdate(): void {
    if (this.#mobile.matches && this.host.openGroup !== null) this.host.openGroup = null
  }

  // `collapsed` draws another bar, so it is measured in the observer, whose first report on a new
  // box comes before the paint, and not after a render: that would draw the host twice.
  hostUpdated(): void {
    const root = this.host.renderRoot
    const nav = root.querySelector('.lintje-navbar__entries')
    const list = root.querySelector('.lintje-navbar__list')
    this.#observe([nav, list].filter((box): box is Element => box !== null))
    this.#giveRoom()
  }

  /** An open panel gets the room under the bar to scroll inside itself. */
  #giveRoom(): void {
    const bar = this.#bar
    if (!bar || this.host.openGroup === null) return
    const room = Math.max(0, window.innerHeight - bar.getBoundingClientRect().bottom)
    bar.style.setProperty('--lintje-navbar-room', `${Math.floor(room)}px`)
  }

  /**
   * A change of `collapsed` closes whatever was open, whose entry has gone. Without layout it
   * leaves the state as is.
   */
  measure(): void {
    const root = this.host.renderRoot
    const nav = root.querySelector('.lintje-navbar__entries')
    const list = root.querySelector('.lintje-navbar__list')
    this.#giveRoom()
    if (!nav || !list) return
    const need = list.getBoundingClientRect().width
    if (!need) return
    const collapsed = need > nav.getBoundingClientRect().width + 0.5
    if (collapsed === this.collapsed) return
    this.collapsed = collapsed
    this.host.openGroup = null
    this.host.requestUpdate()
  }

  #observe(boxes: Element[]): void {
    if (typeof ResizeObserver === 'undefined') return
    if (
      boxes.length === this.#observed.length &&
      boxes.every((box, i) => box === this.#observed[i])
    )
      return
    this.#observer ??= new ResizeObserver(() => this.measure())
    this.#observer.disconnect()
    for (const box of boxes) this.#observer.observe(box)
    this.#observed = boxes
  }
}

/** A sibling of the bars: inside the bar's stacking context it would dim the submenu itself. */
export function renderHeaderScrim(visible: boolean): TemplateResult | typeof nothing {
  return visible ? html`<div class="lintje-header-scrim" aria-hidden="true"></div>` : nothing
}
