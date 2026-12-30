/**
 * `<lintje-menu-button>` — a button with a menu of actions, or with a panel of choices.
 *
 * Without `items` the button opens its own content instead, as a panel: choices that are not
 * actions, such as how a message is sent. The panel's first element takes the focus, so it is a
 * control or has `tabindex="-1"`; Escape puts the focus back on the button.
 *
 * A disabled trigger stays in the tab order and refuses to open. The keys reach disabled rows
 * too, so their `reason` tooltip shows on focus.
 *
 * A row with `items` opens a submenu, one level deep: beside the menu, on its left without the
 * room, under the pointer, with a click or tap, Enter, space or Arrow right. Arrow left and
 * Escape close it, with the focus back on its row. Below 768 px it takes the menu's place, under
 * a row "Terug".
 *
 * Events: `lintje-action` `{ value }` (the row's value, or `action` from a split button's own
 * half), `lintje-navigate` `{ href }` (a link row).
 */
import {
  html,
  nothing,
  type PropertyDeclarations,
  type PropertyValues,
  type TemplateResult,
} from 'lit'
import { classMap } from 'lit/directives/class-map.js'
import { ifDefined } from 'lit/directives/if-defined.js'
import { keyed } from 'lit/directives/keyed.js'
import { LintjeElement, define } from '../../../core/element'
import { shadowCss } from '../../../core/styles'
import { iconStyles, renderIcon } from '../../../icons/render'
import '../../overlays/popover/popover'
import type { LintjePopover } from '../../overlays/popover/popover'
import '../../feedback/spinner/spinner'
import '../../overlays/tooltip/tooltip'
import buttonCss from '../button/button.css?inline'
import menuCss from '../../shared/menu.css?inline'
import menuButtonCss from './menu-button.css?inline'
import screenOnlyCss from '../../shared/screen-only.css?inline'
import keyCss from '../../shared/key.css?inline'
import { isPlainClick } from '../../../core/links'
import { holdsFocus, passFocus } from '../../../core/focus'
import { MenuInteraction, answerMenuKey, nextRow } from '../../shared/menu-keys'
import { answerEscape } from '../../../core/escape'
import { MOBILE, MediaController } from '../../../core/media'
import { titleWhenCut } from '../../shared/cut-text'
import { BUTTON_ICON_SIZE } from '../shared/button-icon'
import { nameTip } from '../../shared/name-tip'
import { uniqueId } from '../../../core/id'

export interface MenuItem {
  /** What `lintje-action` carries as `value`; a row with `items` sends nothing. */
  value: string
  label: string
  /** An icon file name. */
  icon?: string
  /** The row is a link. */
  href?: string
  disabled?: boolean
  /** Why the row is disabled: the tooltip on it. */
  reason?: string
  /** An action that cannot be undone; the host puts it last, after a separator. */
  danger?: boolean
  /** Right-aligned muted text: a format or a size (`.pdf`). A shortcut goes in `keys`. */
  hint?: string
  /** A shortcut, as keyboard keys: one framed key each, at the end of the row (`['Ctrl', 'S']`). */
  keys?: string[]
  /**
   * A switch: the row is a `menuitemcheckbox` with a check while on. On a link: the page the
   * reader is on (`aria-current`).
   */
  checked?: boolean
  /**
   * With `checked`: one choice of its group, a `menuitemradio` with a circle, or with a check at the
   * end where the row starts with an `icon`.
   */
  radio?: boolean
  /**
   * The rows of a submenu: the row opens them instead of being an action. One level deep: `items`
   * inside a submenu are not drawn. Only `lintje-menu-button` opens it.
   */
  items?: MenuEntry[]
}

/** The name above a group of rows; the group runs to the next separator or heading. */
export interface MenuHeading {
  heading: string
}

/** A row, a group's heading, or the line between two groups. */
export type MenuEntry = MenuItem | MenuHeading | 'separator'

const isItem = (entry: MenuEntry): entry is MenuItem =>
  entry !== 'separator' && !('heading' in entry)

/** A row that opens a submenu. */
const opensMenu = (item: MenuItem): boolean => Boolean(item.items?.some(isItem))

/** The row above a submenu that took the menu's place below 768 px. */
const BACK: MenuItem = { value: '', label: 'Terug' }

/** The pointer resting on a row before its submenu opens, so passing over it opens nothing. */
const HOVER_OPEN_MS = 100
/** The time the pointer has to cross other rows on its way into an open submenu. */
const HOVER_CLOSE_MS = 300

type Level = 'root' | 'sub'

/**
 * How the trigger looks, in every form: `primary` filled, `secondary` outlined, `tertiary` without
 * a line; `ellipsis` is the breadcrumbs' "…". `flat` is deprecated: it works as `tertiary` with
 * `size="compact"` until 1.0.0.
 */
export type MenuButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'flat' | 'ellipsis'

/** The words of the button: `regular` is a button's height, `compact` for a row, list or toolbar. */
export type MenuButtonSize = 'regular' | 'compact'

/**
 * What stands before a row's label: a switch's check, one of a choice's circle, else its icon. One
 * of a choice with an icon keeps that icon here: `renderMenuChosen` marks it at the end.
 * Shared with the user menu, which draws its own rows.
 */
export function renderMenuMark(item: MenuItem): TemplateResult | typeof nothing {
  const icon = menuIcon(item)
  if (item.checked === undefined || (item.radio && icon !== nothing)) return icon
  if (item.radio) {
    // One of a choice is a radio's circle, as in a form; a switch is a check.
    return html`<span
      class=${classMap({ 'lintje-menu__icon': true, 'lintje-menu__radio': true, 'is-checked': Boolean(item.checked) })}
    ></span>`
  }
  return renderCheck(item.checked)
}

/** The check at the end of a row that is one of a choice and starts with its icon. */
export function renderMenuChosen(item: MenuItem): TemplateResult | typeof nothing {
  return item.radio && item.checked && menuIcon(item) !== nothing ? renderCheck(true) : nothing
}

function menuIcon(item: MenuItem): TemplateResult | typeof nothing {
  return item.icon ? renderIcon(item.icon, { size: 16, className: 'lintje-menu__icon' }) : nothing
}

/** An unchecked row keeps the empty slot, so what stands beside it stays in line. */
function renderCheck(checked: boolean): TemplateResult | typeof nothing {
  return checked
    ? renderIcon('functioneel-vinkje', {
        size: 16,
        className: 'lintje-menu__icon lintje-menu__check',
      })
    : html`<span class="lintje-menu__icon lintje-menu__slot"></span>`
}

/** A row's shortcut, one framed key each; shared with the user menu, which draws its own rows. */
export function renderMenuKeys(item: MenuItem): TemplateResult | typeof nothing {
  if (!item.keys?.length) return nothing
  return html`<span class="lintje-menu__keys"
    >${item.keys.map((key) => html`<kbd class="lintje-key">${key}</kbd>`)}</span
  >`
}

/**
 * The entries of a menu: a heading and the rows under it form a `group` named by it, since a menu
 * takes no loose text. Shared with the user menu, which draws its own rows.
 */
export function renderMenuEntries(
  entries: MenuEntry[],
  idPrefix: string,
  renderRow: (item: MenuItem) => TemplateResult,
): TemplateResult[] {
  const out: TemplateResult[] = []
  let group: { heading: string; rows: TemplateResult[] } | null = null
  const close = (): void => {
    if (!group) return
    const id = `${idPrefix}-group-${out.length}`
    out.push(html`<div class="lintje-menu__group" role="group" aria-labelledby=${id}>
      <div class="lintje-menu__heading" id=${id} role="presentation">${group.heading}</div>
      ${group.rows}
    </div>`)
    group = null
  }
  for (const entry of entries) {
    if (entry === 'separator') {
      close()
      out.push(html`<div class="lintje-menu__separator" role="separator"></div>`)
    } else if (!isItem(entry)) {
      close()
      group = { heading: entry.heading, rows: [] }
    } else if (group) {
      group.rows.push(renderRow(entry))
    } else {
      out.push(renderRow(entry))
    }
  }
  close()
  return out
}

const REASON_ID = 'lintje-menu-button-reason'

export class LintjeMenuButton extends LintjeElement {
  static override styles = [
    iconStyles,
    shadowCss(buttonCss),
    shadowCss(menuCss),
    shadowCss(menuButtonCss),
    shadowCss(screenOnlyCss),
    shadowCss(keyCss),
  ]

  static override properties: PropertyDeclarations = {
    label: { type: String },
    accessibleName: { type: String, attribute: 'accessible-name' },
    accessibleLabel: { type: String, attribute: 'accessible-label' },
    variant: { type: String, reflect: true },
    size: { type: String, reflect: true },
    icon: { type: Boolean, reflect: true },
    leadingIcon: { type: String, attribute: 'leading-icon' },
    disabled: { type: Boolean, reflect: true },
    reason: { type: String },
    busy: { type: Boolean, reflect: true },
    busyLabel: { type: String, attribute: 'busy-label' },
    placement: { type: String },
    items: { attribute: false },
    open: { type: Boolean, reflect: true },
    split: { type: Boolean, reflect: true },
    action: { type: String },
    actionDisabled: { type: Boolean, attribute: 'action-disabled', reflect: true },
    iconOnly: { type: Boolean, attribute: 'icon-only', reflect: true },
  }

  /** Trigger text, or the accessible name of an icon-only trigger. */
  label: string = ''
  /**
   * The trigger's and the menu's name when `label` alone does not say what it chooses ("1×").
   * It contains the label, so speech input finds the button by what it shows.
   */
  accessibleName: string = ''
  /** @deprecated The old name of `accessibleName` (`accessible-name`); it works until 1.0.0. */
  declare accessibleLabel?: string
  /** Trigger style; defaults to `secondary`. `ellipsis` draws a compact “…” trigger. */
  variant: MenuButtonVariant = 'secondary'
  /**
   * `compact` where the trigger stands in a table row, a list or a toolbar among icon buttons; the
   * square of `icon-only` follows it. The trigger never guesses where it stands.
   */
  size: MenuButtonSize = 'regular'
  /**
   * @deprecated Works as `icon-only` until 1.0.0. `icon` on every other element is an icon's file
   * name.
   */
  icon: boolean = false
  /**
   * An icon file name before the label, saying what the label is a value of (the speed's "1×").
   * With `icon-only` the trigger is this icon alone.
   */
  leadingIcon: string = ''
  /** Prevents activation of the trigger and, in a split button, the main action. */
  disabled: boolean = false
  /**
   * Why the trigger is disabled, read with it. Say it on the page as well: a mouse does not hear
   * it.
   */
  declare reason?: string
  /**
   * An action is under way: the trigger keeps its colours, does not open and is `aria-busy`; a
   * split button turns its icon into the ring.
   */
  busy: boolean = false
  /**
   * The sentence beside the spinner while `busy`, read out when it appears; a split button keeps
   * it for the screen reader. A non-empty `busyLabel` alone also makes it busy until 1.0.0
   * (deprecated: set `busy`).
   */
  busyLabel: string = ''
  /** Preferred menu position relative to the trigger; defaults to `bottom-start`. */
  placement: 'bottom-start' | 'bottom-end' | 'top-end' = 'bottom-start'
  /** Menu rows, headings and separators. An empty array opens the slotted panel. */
  items: MenuEntry[] = []
  /** Reflected, so a sheet around it can see a menu is open and leave Escape to it. */
  open: boolean = false
  /**
   * Two halves of one button with a line in its ink between them: the label does the usual action
   * (`action`), the arrow beside it opens the other ways to do it, or the panel.
   */
  split: boolean = false
  /** What a split button's own half sends as the `value` of `lintje-action`. */
  action: string = ''
  /**
   * A split button's own half is off while its arrow still opens: a message that cannot be sent
   * yet keeps its options. The arrow drops from primary to secondary, so the grey half does not
   * stand beside the strongest fill.
   */
  actionDisabled: boolean = false
  /**
   * Without the text: the trigger is its `leading-icon` alone, else `functioneel-meer`, in a
   * square named by `label`. On a split button it is the own half: a phone's send button, where
   * the label would take a line of its own.
   */
  iconOnly: boolean = false

  // The trigger is a native `<button>`, so the ARIA sits on what has the focus; `aria-controls`
  // names the popover, because the `role="menu"` panel is in the popover's shadow root.
  private readonly menuId = uniqueId('lintje-menu')
  private pendingFocus: { level: Level; index: number } | null = null
  /** Where the focus stood before new `items`: the row there may leave. */
  private heldRow: { level: Level; index: number } | null = null
  /** Index in `rows` of the row whose submenu is open. */
  private sub: number | null = null
  private readonly mobile = new MediaController(this, MOBILE)
  private wasMobile = false
  /** The submenu flipped to the left of the menu: its rows' arrows point there. */
  private subOnLeft = false
  private hoverTimer: ReturnType<typeof setTimeout> | undefined
  /** The last press on a row was a finger or a pen: a tap on an open row closes its submenu. */
  private touchPress: boolean = false

  private get spokenName(): string {
    return this.accessibleName || this.accessibleLabel || ''
  }

  /** `flat` is the deprecated spelling of the compact tertiary. */
  private get look(): 'primary' | 'secondary' | 'tertiary' {
    if (this.variant === 'flat') return 'tertiary'
    return this.variant === 'primary' || this.variant === 'tertiary' ? this.variant : 'secondary'
  }

  private get compact(): boolean {
    return this.size === 'compact' || this.variant === 'flat'
  }

  /** Also the deprecated `icon`, and an icon without a `label`, named by `accessible-name`. */
  private get square(): boolean {
    return this.iconOnly || this.icon || (!this.label && Boolean(this.leadingIcon))
  }

  private get working(): boolean {
    return this.busy || Boolean(this.busyLabel)
  }

  private get unavailable(): boolean {
    return this.disabled || this.working
  }

  /** Busy says its own sentence: the reason is for a disabled trigger only. */
  private get reasoned(): boolean {
    return this.disabled && !this.working && Boolean(this.reason)
  }

  private get rows(): MenuItem[] {
    return this.items.filter(isItem)
  }

  /** No rows: the arrow opens the element's own content. */
  private get panel(): boolean {
    return this.items.length === 0
  }

  private get popup(): 'menu' | 'dialog' {
    return this.panel ? 'dialog' : 'menu'
  }

  private get trigger(): HTMLButtonElement | null {
    return this.renderRoot.querySelector<HTMLButtonElement>('.lintje-menu-button__trigger')
  }

  // Not `delegatesFocus`: a press on the menu's padding would hand the focus back to the trigger.
  override focus(options?: FocusOptions): void {
    this.renderRoot
      .querySelector<HTMLButtonElement>('.lintje-menu-button__main, .lintje-menu-button__trigger')
      ?.focus(options)
  }

  /** The row whose submenu is open. */
  private get parent(): MenuItem | null {
    return this.sub === null ? null : (this.rows[this.sub] ?? null)
  }

  /** Below 768 px the submenu stands in the menu itself. */
  private get drilled(): boolean {
    return this.parent !== null && this.mobile.matches
  }

  /** The rows of a level as the keys walk them. */
  private levelRows(level: Level): MenuItem[] {
    if (level === 'root') return this.rows
    const rows = (this.parent?.items ?? []).filter(isItem)
    return this.drilled ? [BACK, ...rows] : rows
  }

  private levelMenu(level: Level): HTMLElement | null {
    const sub = level === 'sub' && !this.drilled
    return this.renderRoot.querySelector<HTMLElement>(
      sub ? '.lintje-menu--sub' : '.lintje-menu--root',
    )
  }

  private rowElements(level: Level): HTMLElement[] {
    return [...(this.levelMenu(level)?.querySelectorAll<HTMLElement>('.lintje-menu__row') ?? [])]
  }

  private show(focus: 'first' | 'last'): void {
    const count = this.rows.length
    this.pendingFocus = {
      level: 'root',
      index: focus === 'first' ? nextRow(count, -1, 1) : nextRow(count, count, -1),
    }
    this.open = true
  }

  readonly #menu = new MenuInteraction(
    this,
    () => this.trigger,
    (focus) => this.show(focus),
    () => {
      this.open = false
    },
  )

  private openSub(index: number, focus: boolean): void {
    clearTimeout(this.hoverTimer)
    this.sub = index
    if (focus) this.pendingFocus = { level: 'sub', index: 0 }
    this.requestUpdate()
  }

  /** Closes the submenu; with `focus` its row takes the focus back. */
  private closeSub(focus: boolean): void {
    clearTimeout(this.hoverTimer)
    const index = this.sub
    if (index === null) return
    this.sub = null
    if (focus) this.pendingFocus = { level: 'root', index }
    this.requestUpdate()
  }

  private focusRow(index: number, level: Level = 'root'): void {
    if (index < 0) return
    this.rowElements(level)[index]?.focus()
  }

  private currentRow(level: Level): number {
    const active = this.shadowRoot?.activeElement
    return this.rowElements(level).findIndex((row) => row === active)
  }

  private rowWithFocus(): { level: Level; index: number } | null {
    const row = this.shadowRoot?.activeElement
    const menu = row?.closest('.lintje-menu')
    if (!row || !menu) return null
    const index = [...menu.querySelectorAll('.lintje-menu__row')].indexOf(row as HTMLElement)
    const sub =
      menu.classList.contains('lintje-menu--sub') || (this.sub !== null && this.mobile.matches)
    return { level: sub ? 'sub' : 'root', index }
  }

  /** The row with the focus left: the row now in its place takes it, else the last one. */
  private focusNear({ level, index }: { level: Level; index: number }): void {
    // Its whole submenu may have left.
    const inSub = level === 'sub' && this.parent !== null && opensMenu(this.parent)
    const at = level === 'sub' && !inSub ? (this.sub ?? 0) : index
    const last = this.levelRows(inSub ? 'sub' : 'root').length - 1
    if (last < 0) this.trigger?.focus()
    else this.pendingFocus = { level: inSub ? 'sub' : 'root', index: Math.min(at, last) }
  }

  private readonly onTriggerKeydown = (event: KeyboardEvent): void => {
    if (this.unavailable || this.panel) return
    this.#menu.onTriggerKeydown(event)
  }

  private readonly onTriggerClick = (): void => {
    if (this.unavailable) return
    this.#menu.toggle()
  }

  private readonly onMenuKeydown = (event: KeyboardEvent): void => {
    const level: Level =
      (event.currentTarget as Element).classList.contains('lintje-menu--sub') || this.drilled
        ? 'sub'
        : 'root'
    const rows = this.levelRows(level)
    const current = this.currentRow(level)
    switch (event.key) {
      case 'ArrowRight': {
        const row = rows[current]
        if (level === 'root' && row && opensMenu(row) && !row.disabled) {
          event.preventDefault()
          this.openSub(current, true)
        }
        return
      }
      case 'ArrowLeft':
        if (level === 'sub') {
          event.preventDefault()
          this.closeSub(true)
        }
        return
      case 'Escape':
        // One level: the submenu closes before the menu does.
        if (level === 'sub' && !event.defaultPrevented) {
          answerEscape(event)
          event.stopPropagation()
          this.closeSub(true)
        }
        return
    }
    answerMenuKey(event, {
      rows: this.rowElements(level),
      trigger: this.trigger,
      around: this,
      close: () => this.#menu.hide(false),
    })
  }

  /** The submenu beside the menu asks to close: Escape with the focus on the menu, a press or
   * the focus elsewhere. Only the submenu closes; the menu decides for itself. */
  private onSubClose(event: CustomEvent<{ reason: string }>): void {
    event.stopPropagation()
    this.closeSub(false)
  }

  /** A click, a tap, Enter or space on a row with a submenu. */
  private onParentClick(index: number, event: MouseEvent): void {
    const item = this.rows[index]
    if (!item || item.disabled) return
    const keyboard = event.detail === 0
    // A mouse click never closes it: hover opened it already, and the row would blink.
    if (this.sub === index && this.touchPress && !keyboard) this.closeSub(false)
    else this.openSub(index, keyboard || this.mobile.matches)
  }

  private onRowPointerDown(event: PointerEvent): void {
    this.touchPress = event.pointerType !== 'mouse'
  }

  /** Hover opens a submenu after a moment, and closes it after a longer one on another row. */
  private onRowPointerEnter(index: number, event: PointerEvent): void {
    if (event.pointerType !== 'mouse' || this.mobile.matches) return
    clearTimeout(this.hoverTimer)
    const item = this.rows[index]
    // The keyboard's place in a submenu outweighs where the pointer passes.
    const free = (): boolean => {
      const sub = this.renderRoot.querySelector('.lintje-menu-button__sub')
      return !sub || !holdsFocus(sub)
    }
    if (item && opensMenu(item) && !item.disabled) {
      if (this.sub !== index) {
        this.hoverTimer = setTimeout(() => {
          if (free()) this.openSub(index, false)
        }, HOVER_OPEN_MS)
      }
    } else if (this.sub !== null) {
      this.hoverTimer = setTimeout(() => {
        if (free()) this.closeSub(false)
      }, HOVER_CLOSE_MS)
    }
  }

  private choose(item: MenuItem, event: MouseEvent): void {
    if (item.disabled) {
      event.preventDefault()
      return
    }
    if (item.href) {
      if (!isPlainClick(event)) return
      this.#menu.hide(true)
      this.emit('lintje-action', { value: item.value })
      this.followLink(item.href, event)
      return
    }
    this.#menu.hide(true)
    this.emit('lintje-action', { value: item.value })
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed)
    if (
      (changed.has('disabled') || changed.has('busy') || changed.has('busyLabel')) &&
      this.unavailable &&
      this.open
    ) {
      // The trigger is only `aria-disabled`, so it still takes the focus the menu or its
      // submenu held; the submenu is a popover of its own.
      for (const popover of this.renderRoot.querySelectorAll('lintje-popover'))
        if (passFocus(popover, [this.trigger])) break
      this.open = false
    }
    if (!this.open) {
      clearTimeout(this.hoverTimer)
      this.sub = null
    }
    this.heldRow = changed.has('items') && this.hasUpdated && this.open ? this.rowWithFocus() : null
    // An open submenu goes with its own row; without that row or its submenu it closes, or below
    // 768 px another row's submenu, or "Terug" alone, would stand there.
    if (changed.has('items') && this.sub !== null) {
      const owner = changed.get('items')?.filter(isItem)[this.sub]
      const own = (row: MenuItem | undefined): boolean =>
        row !== undefined &&
        row.value === owner?.value &&
        // A blank value names no row, so there the label does.
        (row.value !== '' || row.label === owner?.label) &&
        opensMenu(row)
      const at = own(this.rows[this.sub]) ? this.sub : this.rows.findIndex(own)
      if (at < 0 && this.heldRow?.level === 'sub') this.heldRow = { level: 'root', index: this.sub }
      this.sub = at < 0 ? null : at
    }
    // Across 768 px an open submenu stays open and changes its view; the focus in it follows.
    const mobile = this.mobile.matches
    if (this.sub !== null && mobile !== this.wasMobile && this.matches(':focus-within'))
      this.pendingFocus = { level: 'sub', index: 0 }
    this.wasMobile = mobile
  }

  /** Where the popover placed the submenu, known only once it stands. */
  private readSubSide(popover: LintjePopover): void {
    const panel = popover.shadowRoot?.querySelector('.lintje-popover')
    const row = popover.anchor
    if (!panel || !row) return
    const left = panel.getBoundingClientRect().left < row.getBoundingClientRect().left
    if (left === this.subOnLeft) return
    this.subOnLeft = left
    this.requestUpdate()
  }

  override disconnectedCallback(): void {
    clearTimeout(this.hoverTimer)
    super.disconnectedCallback()
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed)
    const subPopover = this.renderRoot.querySelector<LintjePopover>('.lintje-menu-button__sub')
    if (subPopover) void subPopover.updateComplete.then(() => this.readSubSide(subPopover))
    if (this.heldRow && this.open && !this.pendingFocus && !this.shadowRoot?.activeElement)
      this.focusNear(this.heldRow)
    this.heldRow = null
    if (this.open && this.pendingFocus !== null) {
      const { level, index } = this.pendingFocus
      // The rows are the popover's slotted content: they exist once the popover has drawn.
      const popover = this.renderRoot.querySelector(
        level === 'sub' && !this.drilled ? '.lintje-menu-button__sub' : 'lintje-popover',
      ) as { updateComplete: Promise<unknown> } | null
      // A submenu that waits a render for its row takes the focus then.
      if (!popover && level === 'sub') return
      this.pendingFocus = null
      void (popover?.updateComplete ?? Promise.resolve()).then(() =>
        this.panel
          ? (this.firstElementChild as HTMLElement | null)?.focus()
          : this.focusRow(index, level),
      )
    }
  }

  /** The usual action on the label, the arrow beside it for the rest: one group. */
  private renderSplit(): TemplateResult {
    // Busy, both halves are `aria-disabled` but keep their colours; only `disabled` greys them.
    const disabled = this.unavailable ? 'true' : nothing
    const actionOff = this.unavailable || this.actionDisabled
    const busy = this.working
    const variant = this.look
    const arrowVariant = this.actionDisabled && variant === 'primary' ? 'secondary' : variant
    // Without its own icon the own half keeps its label: a square would be empty.
    const square = this.square && Boolean(this.leadingIcon)
    const main = html`<button
        type="button"
        class=${classMap({
          'lintje-button': true,
          [`lintje-button--${variant}`]: true,
          'lintje-button--compact': this.compact,
          'lintje-menu-button__main': true,
          'lintje-menu-button__main--square': square,
          'is-disabled': this.disabled || this.actionDisabled,
          'is-working': busy,
        })}
        aria-label=${square ? this.label : nothing}
        aria-disabled=${actionOff ? 'true' : nothing}
        aria-describedby=${this.reasoned ? REASON_ID : nothing}
        aria-busy=${busy ? 'true' : nothing}
        @click=${() => {
          if (!actionOff) this.emit('lintje-action', { value: this.action })
        }}
      >
        ${
          busy
            ? html`<span class="lintje-button__busy lintje-menu-button__busy" aria-hidden="true"></span>`
            : this.leadingIcon
              ? renderIcon(this.leadingIcon, {
                  size: BUTTON_ICON_SIZE,
                  className: 'lintje-button__icon',
                })
              : nothing
        }
        ${
          square
            ? nothing
            : html`<span class="lintje-button__label" @pointerenter=${titleWhenCut}>${this.label}</span>`
        }
      </button>`
    // Only the square half is wrapped: a tip around a label would let it no longer shrink.
    return html`<span class="lintje-menu-button__split">
      ${square ? nameTip(this.label, main) : main}
      <button
        type="button"
        class=${classMap({
          'lintje-button': true,
          [`lintje-button--${arrowVariant}`]: true,
          'lintje-button--compact': this.compact,
          'lintje-menu-button__trigger': true,
          'lintje-menu-button__trigger--split': true,
          'is-open': this.open,
          'is-disabled': this.disabled,
          'is-working': busy,
        })}
        aria-label=${this.spokenName || `Meer bij ${this.label}`}
        aria-haspopup=${this.popup}
        aria-expanded=${String(this.open)}
        aria-controls=${this.menuId}
        aria-disabled=${disabled}
        aria-describedby=${this.reasoned ? REASON_ID : nothing}
        @click=${this.onTriggerClick}
        @keydown=${this.onTriggerKeydown}
      >
        ${renderIcon('functioneel-delta-omlaag', {
          size: BUTTON_ICON_SIZE,
          rotate: this.open ? 180 : undefined,
          className: 'lintje-button__icon',
        })}
      </button>
    </span>`
  }

  private renderTrigger(): TemplateResult {
    if (this.split) return this.renderSplit()
    const common = {
      'lintje-menu-button__trigger': true,
      'is-open': this.open,
      'is-disabled': this.unavailable,
    }
    const disabled = this.unavailable ? 'true' : nothing
    // Busy keeps the variant's colours, as the button does; only `disabled` greys it.
    const working = this.working && !this.disabled
    if (this.variant === 'ellipsis') {
      return html`<button
        type="button"
        class=${classMap({ ...common, 'lintje-menu-button__trigger--ellipsis': true })}
        aria-label=${this.label}
        aria-haspopup=${this.popup}
        aria-expanded=${String(this.open)}
        aria-controls=${this.menuId}
        aria-disabled=${disabled}
        aria-describedby=${this.reasoned ? REASON_ID : nothing}
        @click=${this.onTriggerClick}
        @keydown=${this.onTriggerKeydown}
      >
        …
      </button>`
    }
    // Only an icon: a square of the button's height, named by its label.
    const square = this.square
    const name = this.spokenName || this.label
    const trigger = html`<button
      type="button"
      class=${classMap({
        ...common,
        'is-disabled': this.disabled,
        'is-working': working,
        'lintje-button': true,
        [`lintje-button--${this.look}`]: true,
        'lintje-button--compact': this.compact,
        'lintje-menu-button__trigger--square': square,
      })}
      aria-label=${(square ? name : this.spokenName) || nothing}
      aria-haspopup=${this.popup}
      aria-expanded=${String(this.open)}
      aria-controls=${this.menuId}
      aria-disabled=${disabled}
      aria-busy=${working ? 'true' : nothing}
      aria-describedby=${this.reasoned ? REASON_ID : nothing}
      @click=${this.onTriggerClick}
      @keydown=${this.onTriggerKeydown}
    >
      ${
        this.leadingIcon || square
          ? renderIcon(this.leadingIcon || 'functioneel-meer', {
              size: BUTTON_ICON_SIZE,
              className: 'lintje-button__icon',
            })
          : nothing
      }
      ${
        square
          ? nothing
          : html`<span class="lintje-button__label" @pointerenter=${titleWhenCut}>${this.label}</span>
              ${renderIcon('functioneel-delta-omlaag', {
                size: BUTTON_ICON_SIZE,
                rotate: this.open ? 180 : undefined,
                className: 'lintje-button__icon',
              })}`
      }
    </button>`
    // The tip steps aside while the menu is open: an Escape then closes the menu at once.
    return square ? nameTip(this.open ? '' : this.label || name, trigger) : trigger
  }

  /** A row of the menu that opens a submenu: never an action itself. */
  private renderParentRow(item: MenuItem, index: number): TemplateResult {
    const expanded = this.sub === index
    const row = html`<button
      type="button"
      id=${`${this.menuId}-row-${index}`}
      class=${classMap({
        'lintje-menu__row': true,
        'focus-inset': true,
        'is-open': expanded,
        'is-disabled': Boolean(item.disabled),
      })}
      role="menuitem"
      tabindex="-1"
      aria-haspopup="menu"
      aria-expanded=${String(expanded)}
      aria-controls=${expanded ? `${this.menuId}-sub` : nothing}
      aria-disabled=${item.disabled ? 'true' : nothing}
      @pointerdown=${(event: PointerEvent) => this.onRowPointerDown(event)}
      @pointerenter=${(event: PointerEvent) => this.onRowPointerEnter(index, event)}
      @click=${(event: MouseEvent) => this.onParentClick(index, event)}
    >
      ${renderMenuMark(item)}<span class="lintje-menu__label" @pointerenter=${titleWhenCut}
        >${item.label}</span
      >${renderIcon('functioneel-delta-rechts', {
        size: 16,
        className: 'lintje-menu__icon',
        flip: this.subOnLeft && !this.mobile.matches ? 'horizontal' : undefined,
      })}
    </button>`
    if (item.disabled && item.reason) {
      return html`<lintje-tooltip class="lintje-menu__tip" text=${item.reason}>${row}</lintje-tooltip>`
    }
    return row
  }

  /** A row of the menu itself; in a submenu, `items` are not drawn. */
  private renderRootRow(item: MenuItem): TemplateResult {
    const index = this.rows.indexOf(item)
    return opensMenu(item) ? this.renderParentRow(item, index) : this.renderRow(item, index)
  }

  /** `index` in `rows` for a row of the menu itself, whose hover closes an open submenu. */
  private renderRow(item: MenuItem, index?: number): TemplateResult {
    const enter =
      index === undefined ? nothing : (event: PointerEvent) => this.onRowPointerEnter(index, event)
    const classes = classMap({
      'lintje-menu__row': true,
      'focus-inset': true,
      'is-danger': Boolean(item.danger),
      'is-disabled': Boolean(item.disabled),
    })
    const switched = item.checked !== undefined
    const role = switched ? (item.radio ? 'menuitemradio' : 'menuitemcheckbox') : 'menuitem'
    const content = html`${renderMenuMark(item)}<span class="lintje-menu__label" @pointerenter=${titleWhenCut}>${item.label}</span>${
      item.hint ? html`<span class="lintje-menu__hint">${item.hint}</span>` : nothing
    }${renderMenuKeys(item)}${renderMenuChosen(item)}`
    const row =
      item.href && !item.disabled
        ? html`<a
            class=${classes}
            role="menuitem"
            tabindex="-1"
            href=${item.href}
            aria-current=${item.checked ? 'page' : nothing}
            @pointerenter=${enter}
            @click=${(event: MouseEvent) => this.choose(item, event)}
            >${content}</a
          >`
        : html`<button
            type="button"
            class=${classes}
            role=${role}
            tabindex="-1"
            aria-checked=${switched ? String(item.checked) : nothing}
            aria-disabled=${item.disabled ? 'true' : nothing}
            @pointerenter=${enter}
            @click=${(event: MouseEvent) => this.choose(item, event)}
          >
            ${content}
          </button>`
    if (item.disabled && item.reason) {
      return html`<lintje-tooltip class="lintje-menu__tip" text=${item.reason}>${row}</lintje-tooltip>`
    }
    return row
  }

  /** The menu's rows, or below 768 px the open submenu in their place, under "Terug". */
  private renderLevel(): TemplateResult | TemplateResult[] {
    const parent = this.parent
    if (!parent || !this.mobile.matches) {
      return renderMenuEntries(this.items, this.menuId, (item) => this.renderRootRow(item))
    }
    return html`<button
        type="button"
        class="lintje-menu__row lintje-menu__back focus-inset"
        role="menuitem"
        tabindex="-1"
        @click=${() => this.closeSub(true)}
      >
        ${renderIcon('functioneel-terug', { size: 16, className: 'lintje-menu__icon' })}<span
          class="lintje-menu__label"
          >${BACK.label}</span
        >
      </button>
      <div class="lintje-menu__separator" role="separator"></div>
      ${renderMenuEntries([{ heading: parent.label }, ...(parent.items ?? [])], `${this.menuId}-sub`, (item) => this.renderRow(item))}`
  }

  /** From 768 px the open submenu stands beside its row, in a popover of its own. */
  private renderSub(): TemplateResult | typeof nothing {
    const parent = this.parent
    if (!this.open || !parent || this.mobile.matches) return nothing
    const anchor = this.renderRoot.querySelector(`#${this.menuId}-row-${this.sub}`)
    // Coming from the drill-in, its row stands only after this render.
    if (!anchor) {
      void this.updateComplete.then(() => this.requestUpdate())
      return nothing
    }
    // A popover per row: another row's submenu opens fresh, at its own row.
    return html`${keyed(
      this.sub,
      html`<lintje-popover
        id=${`${this.menuId}-sub`}
        class="lintje-menu-button__sub"
        panel-role="menu"
        label=${parent.label}
        placement="right-start"
        gap="0"
        open
        .anchor=${anchor}
        @lintje-close=${this.onSubClose}
      >
        <div
          class="lintje-menu lintje-menu--sub"
          @keydown=${this.onMenuKeydown}
          @pointerenter=${() => clearTimeout(this.hoverTimer)}
        >
          ${renderMenuEntries(parent.items ?? [], `${this.menuId}-sub`, (item) => this.renderRow(item))}
        </div>
      </lintje-popover>`,
    )}`
  }

  protected override render(): TemplateResult {
    const busy = this.working
    // The popover stands right after the trigger: its previous sibling is what it is placed by.
    return html`${this.renderTrigger()}<lintje-popover
        id=${this.menuId}
        panel-role=${this.popup}
        label=${ifDefined(this.spokenName || this.label || undefined)}
        placement=${this.placement}
        ?open=${this.open}
        @lintje-close=${this.#menu.onPopoverClose}
      >
        ${
          this.panel
            ? html`<slot></slot>`
            : html`<div class="lintje-menu lintje-menu--root" @keydown=${this.onMenuKeydown}>${this.renderLevel()}</div>`
        }
      </lintje-popover
      >${this.renderSub()}<div
        class=${classMap({
          'lintje-menu-button__status': true,
          'is-busy': busy && !this.split,
          'visually-hidden': busy && this.split,
        })}
        role="status"
      >${
        busy
          ? html`<lintje-spinner></lintje-spinner>${this.busyLabel ? html`<span>${this.busyLabel}</span>` : nothing}`
          : nothing
      }</div>${
        this.reasoned
          ? html`<span id=${REASON_ID} class="visually-hidden">${this.reason}</span>`
          : nothing
      }`
  }
}

define('lintje-menu-button', LintjeMenuButton)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-menu-button': LintjeMenuButton
  }
}
