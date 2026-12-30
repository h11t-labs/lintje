/**
 * `<lintje-list>` — rows for what needs no columns: title, a muted line, a fact or actions.
 *
 * It is also the work list: what someone made or had made, with its kind, state and progress, in
 * runs under a moment ("Vandaag"). It does not navigate: a plain click on a row is cancelled and
 * sent as `lintje-row-click`, and a link row in a menu also sends `lintje-navigate` after its
 * `lintje-row-action`. A row with `rename` turns its title into a field in place; the host keeps
 * that state, as for every row.
 *
 * Events: `lintje-row-click` `{ id, label, href? }`, `lintje-row-action` `{ id, label, action }` (a
 * chosen menu row or the row's own action), `lintje-row-rename` `{ id, value }`,
 * `lintje-row-rename-cancel` `{ id }`.
 */
import {
  html,
  nothing,
  type PropertyDeclarations,
  type PropertyValues,
  type ReactiveElement,
  type TemplateResult,
} from 'lit'
import { classMap } from 'lit/directives/class-map.js'
import { repeat } from 'lit/directives/repeat.js'
import { LintjeElement, define } from '../../../core/element'
import { styleProps } from '../../../core/style-props'
import { deepActiveElement, focusTarget, holdsFocus } from '../../../core/focus'
import { shadowCss } from '../../../core/styles'
import { iconDraws, iconStyles, renderKindIcon } from '../../../icons/render'
import { avatarStyles, renderAvatar } from '../../shared/avatar'
import type { HeadingLevel } from '../../shared/heading'
import type { SpeakerColour } from '../../shared/speaker-colour'
import '../../feedback/empty-state/empty-state'
import '../../actions/menu-button/menu-button'
import '../../inputs/text-input/text-input'
import type { LintjeTextInput } from '../../inputs/text-input/text-input'
import '../../feedback/badge/badge'
import '../../actions/button/button'
import '../../feedback/progress-bar/progress-bar'
import '../person/person'
import type { MenuEntry } from '../../actions/menu-button/menu-button'
import type { BadgeTone } from '../../feedback/badge/badge'
import listCss from './list.css?inline'
import { renderMiddleCut } from '../../shared/middle-cut'
import middleCutCss from '../../shared/middle-cut.css?inline'
import { isPlainClick, selectsText } from '../../../core/links'
import { MediaController } from '../../../core/media'
import type {
  IconColor,
  IconVariant,
  Person,
  RowActionDetail,
  RowClickDetail,
} from '../../../types'
import { answerEscape, isFreshEscape } from '../../../core/escape'

export interface ListItem {
  id: string
  title: string
  /** The language of the title when it is not the page's (`en`), as `lang` on it. */
  lang?: string
  /**
   * `middle`: the title is a file name, cut in its middle where it does not fit, so its last
   * letters and its extension stay. Without it a long title ends in the ellipsis.
   */
  truncate?: 'middle'
  /** Makes the title a link. */
  href?: string
  /** The muted line under the title: "47:12 · 3 sprekers". */
  sub?: string
  /** The fact on the right: "vandaag". */
  meta?: string
  /** The row's menu: the rows of a `lintje-menu-button`. */
  actions?: MenuEntry[]
  /**
   * The title as a field in place: `save` names the button ("Overal wijzigen (3)"), `error` stands
   * under the field.
   */
  rename?: { save: string; error?: string }
  /** One action in plain sight ("Annuleren"), sent as `lintje-row-action`; `href` makes it a link. */
  action?: { label: string; value: string; href?: string }
  /** The kind of work, as an icon file name, before the title. */
  icon?: string
  /**
   * A data colour (`sky-blue`) or `neutral`: the icon stands on a square surface in that colour,
   * one colour per kind. It then needs `iconLabel`.
   */
  iconColor?: IconColor
  /** `tint`: the quiet surface, for a long or dense list. */
  iconVariant?: IconVariant
  /** The name of the kind ("Aanvraag"): what a screen reader hears and the tooltip shows. */
  iconLabel?: string
  /**
   * The row is a person, a speaker: their circle before the title, as `lintje-person` draws it,
   * with the host's initials or photo, else the person icon. With `swatch` the circle takes that
   * colour instead of the bar along the row, where the people are the variable.
   */
  avatar?: Person
  /** A data colour as a bar along the row (`sky-blue`): a speaker, as in the player and transcript. */
  swatch?: string
  /**
   * Who handles or made it, before the status: never a link, since the row opens. `null` is
   * "Niet toegewezen"; without the field no person.
   */
  person?: Person | null
  /** The state as a word ("Bezig"), drawn as a badge in the badge's tone. */
  status?: { label: string; tone?: BadgeTone }
  /** 0–100 while the work runs: a bar under the muted line, held (muted) when the status warns. */
  progress?: number | null
  /** The heading that consecutive rows with the same value stand under ("Vandaag"). */
  group?: string
  /** `false`: the row opens nothing — no row click, no hover; work that is still running. */
  clickable?: boolean
  /**
   * The name of a slot that takes the place of the title, the muted line and the facts: the host's
   * own content. The title stays the row's name for a screen reader; the row opens nothing, as its
   * content answers for itself. Icon, avatar and actions stay.
   */
  slot?: string
}

/** Consecutive items with the same `group` as one run; items without one form a run without a heading. */
export function groupRuns(items: ListItem[]): { label: string; items: ListItem[] }[] {
  const runs: { label: string; items: ListItem[] }[] = []
  for (const item of items) {
    const label = item.group ?? ''
    const last = runs[runs.length - 1]
    if (last && last.label === label) last.items.push(item)
    else runs.push({ label, items: [item] })
  }
  return runs
}

/** The row and control that held the focus before an update. */
interface HeldFocus {
  items: ListItem[]
  index: number
  control: HTMLElement
  onTitle: boolean
  /** The focus was in a rename row, whose field and buttons go when the rename ends. */
  renaming?: boolean
}

export class LintjeList extends LintjeElement {
  static override styles = [iconStyles, avatarStyles, shadowCss(middleCutCss), shadowCss(listCss)]

  /** One list with icons on a surface gives every icon the surface's column. */
  private get listClass(): string {
    const marks = this.items.some((item) => item.iconColor && !item.avatar && iconDraws(item.icon))
    return marks ? 'lintje-list lintje-list--marks' : 'lintje-list'
  }

  /** Below 768 px the title wraps; read in script, as WebKit does not re-apply a shadow root's
      media query when the viewport narrows. */
  readonly #mobile = new MediaController(this)

  static override properties: PropertyDeclarations = {
    items: { attribute: false },
    selectedId: { type: String, attribute: 'selected-id' },
    emptyText: { type: String, attribute: 'empty-text' },
    label: { type: String },
    level: { type: Number },
    headingLevel: { type: Number, attribute: 'heading-level' },
  }

  /** Rows in display order, with optional group labels. */
  items: ListItem[] = []
  /** The row whose detail stands open beside the list. */
  declare selectedId?: string
  /** Message for an empty list; defaults to `Er is hier nog niets.`. */
  emptyText: string = 'Er is hier nog niets.'
  /** Accessible name of the list or of the group that contains its sections. */
  declare label?: string
  /** The level of a run's heading ("Vandaag"): one below the heading the list stands under. */
  level: HeadingLevel = 3
  /** @deprecated The old name of `level` (`heading-level`); it sets that until 1.0.0. */
  declare headingLevel?: HeadingLevel

  private held: HeldFocus | null = null

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed)
    if (changed.has('headingLevel') && this.headingLevel != null) this.level = this.headingLevel
    this.held = changed.has('items') ? this.heldFocus(changed.get('items') ?? []) : null
  }

  private rowElements(): HTMLElement[] {
    return [...this.renderRoot.querySelectorAll<HTMLElement>('.lintje-list__row')]
  }

  /** A row's controls: its title when it is one, and its action and menu. */
  private controls(row: Element, titleFirst = true): HTMLElement[] {
    const title = row.querySelector<HTMLElement>('a.lintje-list__title, button.lintje-list__title')
    const actions = [...row.querySelectorAll<HTMLElement>('[data-part="action"]')]
    return (titleFirst ? [title, ...actions] : [...actions, title]).filter(
      (control): control is HTMLElement => control !== null,
    )
  }

  private heldFocus(items: ListItem[]): HeldFocus | null {
    const rows = this.rowElements()
    const index = rows.findIndex((row) => holdsFocus(row))
    const row = rows[index]
    if (row?.classList.contains('is-renaming')) {
      return { items, index, control: row, onTitle: true, renaming: true }
    }
    const control = row && this.controls(row).find((candidate) => holdsFocus(candidate))
    if (!row || !control) return null
    return { items, index, control, onTitle: control.classList.contains('lintje-list__title') }
  }

  /** Where the focus goes when its control left: the same row, the next, the previous, the list. */
  private landing(held: HeldFocus): HTMLElement | null {
    const rows = this.rowElements()
    const rowOf = (id: string | undefined): HTMLElement | undefined =>
      rows[this.items.findIndex((item) => item.id === id)]
    // A row saved under a new id stands in the old one's place.
    const same = rowOf(held.items[held.index]?.id) ?? (held.renaming ? rows[held.index] : undefined)
    if (same) {
      const [first] = this.controls(same, held.onTitle)
      if (first) return first
    }
    const after = held.items.slice(held.index + 1)
    const before = held.items.slice(0, held.index).reverse()
    for (const item of [...after, ...before]) {
      const row = rowOf(item.id)
      const [first] = row ? this.controls(row) : []
      if (first) return first
    }
    const whole = this.renderRoot.querySelector<HTMLElement>(
      'lintje-empty-state, .lintje-list__group, ul.lintje-list',
    )
    if (whole) whole.tabIndex = -1
    return whole
  }

  private async refocus(held: HeldFocus): Promise<void> {
    const target = this.landing(held)
    if (!target) return
    // A control that has just been drawn has no shadow root to focus into yet.
    await (target as Partial<ReactiveElement>).updateComplete
    const active = deepActiveElement()
    if (active && active !== document.body && active.isConnected) return
    focusTarget(target).focus()
  }

  private renaming: string | null = null

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed)
    const held = this.held
    this.held = null
    if (held && !(held.control.isConnected && holdsFocus(held.control)) && !holdsFocus(this)) {
      void this.refocus(held)
    }
    // A row that just turned into a field takes the focus, with its name selected to type over.
    const id = this.items.find((item) => item.rename)?.id ?? null
    if (id === this.renaming) return
    this.renaming = id
    if (!id) return
    const field = this.renderRoot.querySelector<LintjeTextInput>(
      '.lintje-list__rename lintje-text-input',
    )
    void field?.updateComplete.then(() => {
      const input = field.shadowRoot?.querySelector('input')
      input?.focus()
      input?.select()
    })
  }

  private saveRename(item: ListItem): void {
    const field = this.renderRoot.querySelector<LintjeTextInput>(
      '.lintje-list__rename lintje-text-input',
    )
    this.emit('lintje-row-rename', { id: item.id, value: String(field?.value ?? '').trim() })
  }

  private renderRename(item: ListItem): TemplateResult {
    return html`<li
      class=${classMap({
        'lintje-list__row': true,
        'is-static': true,
        'is-renaming': true,
        'has-swatch': Boolean(item.swatch),
      })}
      ${styleProps({ '--lintje-swatch': item.swatch ? `var(--color-chart-${item.swatch})` : null })}
    >
      <div
        class="lintje-list__rename"
        @keydown=${(event: KeyboardEvent) => {
          // Enter on "Annuleren" is that button's click, not a save.
          const field = (event.currentTarget as HTMLElement).querySelector('lintje-text-input')
          if (!field || event.isComposing || !event.composedPath().includes(field)) return
          if (event.key === 'Enter') {
            event.preventDefault()
            this.saveRename(item)
          } else if (isFreshEscape(event)) {
            // The cancel is the Escape's answer: a dialog or drawer around the list stays open.
            answerEscape(event)
            event.stopPropagation()
            this.emit('lintje-row-rename-cancel', { id: item.id })
          }
        }}
      >
        <lintje-text-input
          label=${`Nieuwe naam voor ${item.title}`}
          hide-label
          value=${item.title}
          error=${item.rename?.error || nothing}
        ></lintje-text-input>
        <div class="lintje-list__rename-actions">
          <lintje-button variant="primary" size="compact" @click=${() => this.saveRename(item)}
            >${item.rename?.save}</lintje-button
          >
          <lintje-button
            variant="link"
            size="compact"
            @click=${() => this.emit('lintje-row-rename-cancel', { id: item.id })}
            >Annuleren</lintje-button
          >
        </div>
      </div>
    </li>`
  }

  private detail(item: ListItem): RowClickDetail {
    return item.href
      ? { id: item.id, label: item.title, href: item.href }
      : { id: item.id, label: item.title }
  }

  private onRowClick(event: MouseEvent, item: ListItem): void {
    const path = event.composedPath()
    if (path.some((node) => node instanceof HTMLElement && node.dataset.part === 'action')) return
    const onLink = item.href && path.some((node) => node instanceof HTMLAnchorElement)
    if (onLink && !isPlainClick(event)) return
    if (selectsText(event)) return event.preventDefault()
    // On the title link the browser follows the href unless the host cancels the event.
    if (!this.emit('lintje-row-click', this.detail(item)) || !onLink) event.preventDefault()
  }

  private onAction(event: CustomEvent<{ value: string }>, item: ListItem): void {
    event.stopPropagation()
    this.rowAction(item, event.detail.value)
  }

  private rowAction(item: ListItem, action: string): void {
    this.emit('lintje-row-action', {
      id: item.id,
      label: item.title,
      action,
    } satisfies RowActionDetail)
  }

  // Where the title is cut to one line, the whole of it stands in the tooltip. The chosen row is
  // said on its title: that is where the focus lands, not on the row.
  /** At 24 px, in the letter of the facts; passed without `href`, as the row opens. */
  private renderPerson(person: Person | null): TemplateResult {
    const shown = person && { ...person, href: undefined }
    return html`<lintje-person class="lintje-list__person" size="small" .person=${shown}></lintje-person>`
  }

  private renderTitle(item: ListItem): TemplateResult {
    const current = item.id === this.selectedId ? 'true' : nothing
    const lang = item.lang || nothing
    const middle = item.truncate === 'middle'
    const classes = classMap({ 'lintje-list__title': true, 'lintje-middle-cut': middle })
    // The halves are drawn only: the name is said whole, without a pause on the cut.
    const words = middle
      ? html`${renderMiddleCut(item.title)}<span class="visually-hidden">${item.title}</span>`
      : item.title
    if (item.href) {
      return html`<a
        class=${classes}
        href=${item.href}
        title=${item.title}
        lang=${lang}
        aria-current=${current}
        >${words}</a
      >`
    }
    if (item.clickable === false) {
      return html`<span class=${classes} title=${item.title} lang=${lang} aria-current=${current}
        >${words}</span
      >`
    }
    return html`<button
      type="button"
      class=${classes}
      title=${item.title}
      lang=${lang}
      aria-current=${current}
      >${words}</button
    >`
  }

  private renderAction(item: ListItem): TemplateResult | typeof nothing {
    const action = item.action
    if (!action) return nothing
    const name = html`${action.label}<span class="visually-hidden"> ${item.title}</span>`
    if (action.href) {
      return html`<a class="lintje-list__link" data-part="action" href=${action.href}>${name}</a>`
    }
    return html`<lintje-button
      variant="link"
      size="compact"
      data-part="action"
      @click=${() => this.rowAction(item, action.value)}
      >${name}</lintje-button
    >`
  }

  private renderMain(item: ListItem, measured: boolean): TemplateResult {
    return html`<div class="lintje-list__main">
      ${this.renderTitle(item)}
        ${item.sub ? html`<span class="lintje-list__sub">${item.sub}</span>` : nothing}
        ${
          measured
            ? html`<lintje-progress-bar
                class="lintje-list__progress"
                hide-label
                label=${`Voortgang ${item.title}`}
                .value=${item.progress}
                state=${item.status?.tone === 'warning' ? 'paused' : nothing}
              ></lintje-progress-bar>`
            : nothing
        }
    </div>`
  }

  private row(item: ListItem): TemplateResult {
    if (item.rename) return this.renderRename(item)
    const selected = item.id === this.selectedId
    const clickable = item.clickable !== false && !item.slot
    const actions = (item.actions?.length ?? 0) > 0
    const measured = typeof item.progress === 'number' && !Number.isNaN(item.progress)
    return html`<li
      class=${classMap({
        'lintje-list__row': true,
        'is-selected': selected,
        'is-static': !clickable,
        'has-icon': Boolean(item.avatar) || iconDraws(item.icon),
        'has-swatch': Boolean(item.swatch && !item.avatar),
        'has-slot': Boolean(item.slot),
        'is-narrow': this.#mobile.matches,
      })}
      ${styleProps({ '--lintje-swatch': item.swatch ? `var(--color-chart-${item.swatch})` : null })}
      @click=${clickable ? (event: MouseEvent) => this.onRowClick(event, item) : nothing}
    >
      ${
        item.avatar
          ? renderAvatar(item.avatar, {
              color: item.swatch as SpeakerColour | undefined,
              className: 'lintje-list__avatar',
            })
          : renderKindIcon(
              item,
              { size: 24, className: 'lintje-list__icon' },
              { size: 20, className: 'lintje-list__mark' },
            )
      }
      ${
        item.slot
          ? html`<div class="lintje-list__main">
              <span class="visually-hidden" lang=${item.lang || nothing}>${item.title}</span>
              <slot name=${item.slot}></slot>
            </div>`
          : this.renderMain(item, measured)
      }
      ${
        !item.slot && (item.status || item.meta || item.person !== undefined)
          ? html`<div class="lintje-list__facts">
              ${item.person !== undefined ? this.renderPerson(item.person) : nothing}
              ${
                item.status
                  ? html`<lintje-badge tone=${item.status.tone ?? 'neutral'}>${item.status.label}</lintje-badge>`
                  : nothing
              }
              ${item.meta ? html`<span class="lintje-list__meta">${item.meta}</span>` : nothing}
            </div>`
          : nothing
      }
      ${
        item.action || actions
          ? html`<div class="lintje-list__actions">
              ${this.renderAction(item)}
              ${
                actions
                  ? html`<lintje-menu-button
                      class="lintje-list__action"
                      data-part="action"
                      variant="tertiary"
                      icon-only
                      size="compact"
                      placement="bottom-end"
                      label=${`Acties voor ${item.title}`}
                      .items=${item.actions ?? []}
                      @lintje-action=${(event: CustomEvent<{ value: string }>) => this.onAction(event, item)}
                    ></lintje-menu-button>`
                  : nothing
              }
            </div>`
          : nothing
      }
    </li>`
  }

  private renderRun(
    run: { label: string; items: ListItem[] },
    index: number,
    label?: string,
  ): TemplateResult {
    // Keyed, so a row's focus stays with its own item when the host reorders or drops rows.
    const rows = repeat(
      run.items,
      (item) => item.id,
      (item) => this.row(item),
    )
    if (!run.label)
      return html`<ul class=${this.listClass} role="list" aria-label=${label ?? nothing}>${rows}</ul>`
    return html`<div
        class="lintje-list__group"
        id="lintje-list-group-${index}"
        role="heading"
        aria-level=${this.level}
        >${run.label}</div
      >
      <ul class=${this.listClass} role="list" aria-labelledby="lintje-list-group-${index}">${rows}</ul>`
  }

  protected override render(): TemplateResult {
    if (!this.items.length) {
      return html`<lintje-empty-state compact text=${this.emptyText}
        ><slot name="empty"></slot
      ></lintje-empty-state>`
    }
    const runs = groupRuns(this.items)
    const [only] = runs
    if (runs.length === 1 && only && !only.label) return this.renderRun(only, 0, this.label)
    // With headings the host's label names the whole, and each run is named by its heading.
    return html`<div role="group" aria-label=${this.label ?? nothing}>
      ${runs.map((run, index) => this.renderRun(run, index))}
    </div>`
  }
}

define('lintje-list', LintjeList)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-list': LintjeList
  }
}
