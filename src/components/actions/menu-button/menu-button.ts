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
import { LintjeElement, define } from '../../../core/element'
import { shadowCss } from '../../../core/styles'
import { iconStyles, renderIcon } from '../../../icons/render'
import '../../overlays/popover/popover'
import '../../feedback/spinner/spinner'
import '../../overlays/tooltip/tooltip'
import buttonCss from '../button/button.css?inline'
import menuCss from '../../shared/menu.css?inline'
import menuButtonCss from './menu-button.css?inline'
import screenOnlyCss from '../../shared/screen-only.css?inline'
import { isPlainClick } from '../../../core/links'
import { standsIn } from '../../../core/focus'
import { stopAfter } from '../../shared/focus-trap'
import { titleWhenCut } from '../../shared/cut-text'
import { BUTTON_ICON_SIZE } from '../shared/button-icon'
import { uniqueId } from '../../../core/id'

export interface MenuItem {
  /** What `lintje-action` carries as `value`. */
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
  /** Right-aligned mono text: a format, a size, a shortcut. */
  hint?: string
  /** A switch: the row is a `menuitemcheckbox` with a check while on. */
  checked?: boolean
  /** With `checked`: one choice of its group, a `menuitemradio`. */
  radio?: boolean
}

/** The name above a group of rows; the group runs to the next separator or heading. */
export interface MenuHeading {
  heading: string
}

/** A row, a group's heading, or the line between two groups. */
export type MenuEntry = MenuItem | MenuHeading | 'separator'

const isItem = (entry: MenuEntry): entry is MenuItem =>
  entry !== 'separator' && !('heading' in entry)

/**
 * How the trigger looks, in every form: `primary` filled, `secondary` outlined, `tertiary` without
 * a line; `ellipsis` is the breadcrumbs' "…". `flat` is deprecated: it works as `tertiary` with
 * `size="compact"` until 1.0.0.
 */
export type MenuButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'flat' | 'ellipsis'

/** The words of the button: `regular` is a button's height, `compact` for a row, list or toolbar. */
export type MenuButtonSize = 'regular' | 'compact'

/**
 * What stands before a row's label: a switch's check, one of a choice's circle, else its icon.
 * Shared with the user menu, which draws its own rows.
 */
export function renderMenuMark(item: MenuItem): TemplateResult | typeof nothing {
  if (item.checked !== undefined && item.radio) {
    // One of a choice is a radio's circle, as in a form; a switch is a check.
    return html`<span
      class=${classMap({ 'lintje-menu__icon': true, 'lintje-menu__radio': true, 'is-checked': Boolean(item.checked) })}
    ></span>`
  }
  if (item.checked !== undefined) {
    // An unchecked row keeps the empty slot, so the labels of a group stay in line.
    return item.checked
      ? renderIcon('functioneel-vinkje', {
          size: 16,
          className: 'lintje-menu__icon lintje-menu__check',
        })
      : html`<span class="lintje-menu__icon lintje-menu__slot"></span>`
  }
  return item.icon ? renderIcon(item.icon, { size: 16, className: 'lintje-menu__icon' }) : nothing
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

/**
 * The next row from `from` in `direction`, wrapping; `-1` when there is none. A disabled row is
 * reached too, so its reason can be read. `from = -1` with 1 is the first row.
 */
export function nextRow(rows: MenuItem[], from: number, direction: 1 | -1): number {
  const count = rows.length
  if (count === 0) return -1
  return (((from + direction) % count) + count) % count
}

/** The next row after `from` whose label starts with `letter`; `-1` when none does. */
export function rowByLetter(rows: MenuItem[], from: number, letter: string): number {
  const wanted = letter.toLocaleLowerCase('nl')
  const count = rows.length
  for (let step = 1; step <= count; step++) {
    const index = (from + step) % count
    const row = rows[index]
    if (row && row.label.toLocaleLowerCase('nl').startsWith(wanted)) return index
  }
  return -1
}

export class LintjeMenuButton extends LintjeElement {
  static override styles = [
    iconStyles,
    shadowCss(buttonCss),
    shadowCss(menuCss),
    shadowCss(menuButtonCss),
    shadowCss(screenOnlyCss),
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
    busyLabel: { type: String, attribute: 'busy-label' },
    placement: { type: String },
    items: { attribute: false },
    open: { type: Boolean, reflect: true },
    split: { type: Boolean, reflect: true },
    action: { type: String },
    actionDisabled: { type: Boolean, attribute: 'action-disabled', reflect: true },
    iconOnly: { type: Boolean, attribute: 'icon-only', reflect: true },
  }

  label: string = ''
  /**
   * The trigger's and the menu's name when `label` alone does not say what it chooses ("1×").
   * It contains the label, so speech input finds the button by what it shows.
   */
  accessibleName: string = ''
  /** @deprecated The old name of `accessibleName` (`accessible-name`); it works until 1.0.0. */
  declare accessibleLabel?: string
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
  disabled: boolean = false
  /**
   * An action is under way: the trigger is disabled and this sentence stands beside the spinner,
   * read out when it appears. A split button keeps its size and colours: only its icon turns into
   * the spinner, and the sentence is for the screen reader. Empty when none is.
   */
  busyLabel: string = ''
  placement: 'bottom-start' | 'bottom-end' | 'top-end' = 'bottom-start'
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
  private pendingFocus: number | null = null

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

  private get unavailable(): boolean {
    return this.disabled || Boolean(this.busyLabel)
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

  private rowElements(): HTMLElement[] {
    return [...this.renderRoot.querySelectorAll<HTMLElement>('.lintje-menu__row')]
  }

  private show(focus: 'first' | 'last'): void {
    const rows = this.rows
    this.pendingFocus = nextRow(
      rows,
      focus === 'first' ? -1 : rows.length,
      focus === 'first' ? 1 : -1,
    )
    this.open = true
  }

  private hide(returnFocus: boolean): void {
    this.open = false
    if (returnFocus) this.trigger?.focus()
  }

  // The focus leaving the element closes the menu. A press that takes no focus blurs to nothing,
  // or to a focusable box around the element: neither is leaving.
  private readonly onFocusOut = (event: FocusEvent): void => {
    const next = event.relatedTarget as Node | null
    if (!this.open || !next || standsIn(next, this) || standsIn(this, next)) return
    this.hide(false)
  }

  constructor() {
    super()
    this.addEventListener('focusout', this.onFocusOut)
  }

  private focusRow(index: number): void {
    if (index < 0) return
    this.rowElements()[index]?.focus()
  }

  private currentRow(): number {
    const active = this.shadowRoot?.activeElement
    return this.rowElements().findIndex((row) => row === active)
  }

  private readonly onTriggerKeydown = (event: KeyboardEvent): void => {
    if (this.unavailable || this.panel) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      this.show(event.key === 'ArrowDown' ? 'first' : 'last')
    }
  }

  private readonly onTriggerClick = (): void => {
    if (this.unavailable) return
    if (this.open) this.hide(false)
    else this.show('first')
  }

  private readonly onMenuKeydown = (event: KeyboardEvent): void => {
    const rows = this.rows
    const current = this.currentRow()
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        this.focusRow(nextRow(rows, current, 1))
        return
      case 'ArrowUp':
        event.preventDefault()
        this.focusRow(nextRow(rows, current < 0 ? rows.length : current, -1))
        return
      case 'Home':
        event.preventDefault()
        this.focusRow(nextRow(rows, -1, 1))
        return
      case 'End':
        event.preventDefault()
        this.focusRow(nextRow(rows, rows.length, -1))
        return
      case 'Tab': {
        // Tab goes on from the trigger, past the menu that stands after it. The menu moves the
        // focus itself: Firefox loses its place when the menu that holds it hides.
        const trigger = this.trigger
        const next = event.shiftKey ? trigger : trigger && stopAfter(trigger, this)
        if (next) {
          event.preventDefault()
          next.focus()
        } else trigger?.focus()
        this.hide(false)
        return
      }
      case ' ': {
        const row = this.rowElements()[current]
        if (row instanceof HTMLAnchorElement) {
          event.preventDefault()
          row.click()
        }
        return
      }
      default:
        if (event.key.length === 1 && event.key !== ' ' && !event.ctrlKey && !event.metaKey) {
          this.focusRow(rowByLetter(rows, current, event.key))
        }
    }
  }

  private onPopoverClose(event: CustomEvent<{ reason: string }>): void {
    event.stopPropagation()
    this.hide(event.detail?.reason === 'escape')
  }

  private choose(item: MenuItem, event: MouseEvent): void {
    if (item.disabled) {
      event.preventDefault()
      return
    }
    if (item.href) {
      if (!isPlainClick(event)) return
      this.hide(true)
      this.emit('lintje-action', { value: item.value })
      this.followLink(item.href, event)
      return
    }
    this.hide(true)
    this.emit('lintje-action', { value: item.value })
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed)
    if ((changed.has('disabled') || changed.has('busyLabel')) && this.unavailable) this.open = false
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed)
    if (this.open && this.pendingFocus !== null) {
      const index = this.pendingFocus
      this.pendingFocus = null
      // The rows are the popover's slotted content: they exist once the popover has drawn.
      const popover = this.renderRoot.querySelector('lintje-popover')
      void (popover?.updateComplete ?? Promise.resolve()).then(() =>
        this.panel ? (this.firstElementChild as HTMLElement | null)?.focus() : this.focusRow(index),
      )
    }
  }

  /** The usual action on the label, the arrow beside it for the rest: one group. */
  private renderSplit(): TemplateResult {
    // Busy, both halves are `aria-disabled` but keep their colours; only `disabled` greys them.
    const disabled = this.unavailable ? 'true' : nothing
    const actionOff = this.unavailable || this.actionDisabled
    const busy = Boolean(this.busyLabel)
    const variant = this.look
    const arrowVariant = this.actionDisabled && variant === 'primary' ? 'secondary' : variant
    // Without its own icon the own half keeps its label: a square would be empty.
    const square = this.square && Boolean(this.leadingIcon)
    return html`<span class="lintje-menu-button__split">
      <button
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
        title=${square ? this.label : nothing}
        aria-label=${square ? this.label : nothing}
        aria-disabled=${actionOff ? 'true' : nothing}
        aria-busy=${busy ? 'true' : nothing}
        @click=${() => {
          if (!actionOff) this.emit('lintje-action', { value: this.action })
        }}
      >
        ${
          busy
            ? html`<span class="lintje-menu-button__busy" aria-hidden="true"></span>`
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
      </button>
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
    if (this.variant === 'ellipsis') {
      return html`<button
        type="button"
        class=${classMap({ ...common, 'lintje-menu-button__trigger--ellipsis': true })}
        aria-label=${this.label}
        aria-haspopup=${this.popup}
        aria-expanded=${String(this.open)}
        aria-controls=${this.menuId}
        aria-disabled=${disabled}
        @click=${this.onTriggerClick}
        @keydown=${this.onTriggerKeydown}
      >
        …
      </button>`
    }
    // Only an icon: a square of the button's height, named by its label.
    const square = this.square
    const name = this.spokenName || this.label
    return html`<button
      type="button"
      class=${classMap({
        ...common,
        'lintje-button': true,
        [`lintje-button--${this.look}`]: true,
        'lintje-button--compact': this.compact,
        'lintje-menu-button__trigger--square': square,
      })}
      title=${square ? this.label || name : nothing}
      aria-label=${(square ? name : this.spokenName) || nothing}
      aria-haspopup=${this.popup}
      aria-expanded=${String(this.open)}
      aria-controls=${this.menuId}
      aria-disabled=${disabled}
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
  }

  private renderRow(item: MenuItem): TemplateResult {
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
    }`
    const row =
      item.href && !item.disabled
        ? html`<a
            class=${classes}
            role="menuitem"
            tabindex="-1"
            href=${item.href}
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
            @click=${(event: MouseEvent) => this.choose(item, event)}
          >
            ${content}
          </button>`
    if (item.disabled && item.reason) {
      return html`<lintje-tooltip class="lintje-menu__tip" text=${item.reason}>${row}</lintje-tooltip>`
    }
    return row
  }

  protected override render(): TemplateResult {
    const busy = Boolean(this.busyLabel)
    // The popover stands right after the trigger: its previous sibling is what it is placed by.
    return html`${this.renderTrigger()}<lintje-popover
        id=${this.menuId}
        panel-role=${this.popup}
        label=${ifDefined(this.spokenName || this.label || undefined)}
        placement=${this.placement}
        ?open=${this.open}
        @lintje-close=${this.onPopoverClose}
      >
        ${
          this.panel
            ? html`<slot></slot>`
            : html`<div class="lintje-menu" @keydown=${this.onMenuKeydown}>${renderMenuEntries(this.items, this.menuId, (item) => this.renderRow(item))}</div>`
        }
      </lintje-popover
      ><div
        class=${classMap({
          'lintje-menu-button__status': true,
          'is-busy': busy && !this.split,
          'visually-hidden': busy && this.split,
        })}
        role="status"
      >${
        busy ? html`<lintje-spinner></lintje-spinner><span>${this.busyLabel}</span>` : nothing
      }</div>`
  }
}

define('lintje-menu-button', LintjeMenuButton)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-menu-button': LintjeMenuButton
  }
}
