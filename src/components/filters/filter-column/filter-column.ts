/**
 * `<lintje-filter-column>` — the filters of a list as a column beside it, under the word
 * "Filters", with one line above the results: a chip per choice, "Filters wissen" and the host's
 * count. Each group's name opens and closes it; a filter with `collapsed` starts closed, and a
 * closed group names how many of its choices stand.
 *
 * A choice commits at once (below 768 px in the sheet, on "Toepassen"); the host answers with the
 * next `data`, keeps the values in the URL and does all counting. A long list shows five rows,
 * every choice past them and "Nog n tonen", which opens the rest in place. No choice changes the
 * column's height, only opening or closing a group or a long list: the "+n" list and a date
 * field's calendar float over the page.
 *
 * Events: `lintje-values-change` `{ [key]: value }` (every filter that is not `hidden`; sent only
 * when one changes).
 */
import {
  html,
  nothing,
  type PropertyDeclarations,
  type PropertyValues,
  type TemplateResult,
} from 'lit'
import { repeat } from 'lit/directives/repeat.js'
import { classMap } from 'lit/directives/class-map.js'
import { LintjeElement, define, type FrameSettings } from '../../../core/element'
import { shadowCss } from '../../../core/styles'
import { deepActiveElement, holdsFocus } from '../../../core/focus'
import { lengthPx } from '../../../core/length'
import { MOBILE, MediaController } from '../../../core/media'
import { scrollRoot } from '../../../core/host-config'
import { watchRoom } from '../../../core/scroll-room'
import { iconStyles, renderIcon } from '../../../icons/render'
import { badgeStyles, renderBadge } from '../../feedback/badge/badge'
import '../../actions/button/button'
import '../../overlays/popover/popover'
import '../../inputs/checkbox-group/checkbox-group'
import '../../inputs/radio-group/radio-group'
import '../../inputs/segmented/segmented'
import '../../inputs/toggle/toggle'
import '../../inputs/text-input/text-input'
import '../../inputs/number-input/number-input'
import '../../inputs/range/range'
import '../../inputs/date-input/date-input'
import '../filter-sheet/filter-sheet'
import { LiveMessage } from '../../shared/live-message'
import { FrameResizeObserver } from '../../shared/frame-resize-observer'
import { overflowCount, type OverflowItem } from '../../shared/overflow'
import { noResultsText } from '../../shared/search-text'
import { DisclosureSettle, disclosureBody } from '../../shared/disclosure'
import { clearedValues, filterChips, type FilterChip } from '../shared/chips'
import {
  LONG_LIST_FROM,
  LONG_LIST_ROWS,
  foldedList,
  gapsBefore,
  longListOptions,
} from '../shared/long-list'
import { periodChoice, type Period } from '../shared/period'
import { chosenValues, leaves, sameValue, sameValues } from '../shared/values'
import type { FilterColumnData, FilterDefinition, FilterOption, FilterValue } from '../../../types'
import chipCss from '../../shared/chip.css?inline'
import disclosureCss from '../../shared/disclosure.css?inline'
import columnCss from './filter-column.css?inline'

type Values = Record<string, FilterValue>
/** The column and the sheet each draw the forms: their half-typed state stays apart. */
type Scope = 'column' | 'sheet'

/** In the column the group's button carries the filter's name, so a control hides its own. */
const nameAbove = (scope: Scope): boolean => scope === 'column'

/** A record without the entries whose key `drop` names. */
const without = <T>(
  entries: Record<string, T>,
  drop: (key: string) => boolean,
): Record<string, T> => Object.fromEntries(Object.entries(entries).filter(([key]) => !drop(key)))

/** The chosen values in the order of the filter's options, so the URL does not depend on a search. */
function ordered(filter: FilterDefinition, chosen: string[]): string[] {
  const order = leaves(filter).map((option) => option.value)
  return [
    ...order.filter((value) => chosen.includes(value)),
    ...chosen.filter((value) => !order.includes(value)),
  ]
}

/**
 * How many chips go behind "+n", with `items` led by the chip that goes first. Unlike the page
 * header's menu, "+1" exists here: only what does not fit goes.
 */
export function chipsBehind(
  items: OverflowItem[],
  moreWidth: number,
  gap: number,
  room: number,
): number {
  const hidden = overflowCount(items, moreWidth, gap, room)
  const all = items.reduce((sum, item) => sum + item.width, 0) + gap * Math.max(0, items.length - 1)
  // The helper turns one into two; "+1" in place of the first chip keeps as many gaps.
  if (hidden === 2 && all - items[0].width + moreWidth <= room + 0.5) return 1
  // One chip wider than the room goes behind "+1" rather than wrap the line.
  if (hidden === 0 && all > room + 0.5) return items.filter((item) => !item.fixed).length
  return hidden
}

const nextFrame = (): Promise<void> =>
  new Promise((resolve) => requestAnimationFrame(() => resolve()))

export class LintjeFilterColumn extends LintjeElement {
  static override styles = [
    iconStyles,
    badgeStyles,
    shadowCss(chipCss),
    shadowCss(disclosureCss),
    shadowCss(columnCss),
  ]

  static override properties: PropertyDeclarations = {
    data: { attribute: false },
    values: { state: true },
    draft: { state: true },
    sheetOpen: { state: true },
    moreOpen: { state: true },
    overflow: { state: true },
    queries: { state: true },
    unfolded: { state: true },
    periods: { state: true },
    closed: { state: true },
  }

  /** Filter definitions, result count and heading visibility (`FilterColumnData`). */
  declare data?: FilterColumnData | null

  protected override get dataSettings(): FrameSettings | undefined {
    return this.data ?? undefined
  }

  values: Values = {}
  /** The sheet's draft: nothing applies before "Toepassen". */
  draft: Values = {}
  sheetOpen: boolean = false
  /** The "+n" list is open. */
  moreOpen: boolean = false
  /** How many chips, from the end, stand behind "+n": measured, never chosen by a render. */
  overflow: number = 0
  /** A long list's search text, per scope and key. */
  queries: Record<string, string> = {}
  /** The long lists shown whole, per scope and key. */
  unfolded: Record<string, true> = {}
  /**
   * The rows past the first five that a folded long list shows, per scope and key: the choices. A
   * row unchecked there stays until the list folds again, so no choice changes the height.
   */
  readonly #kept = new Map<string, Set<string>>()
  /** "Eigen periode" chosen, its two dates not yet both typed, per scope and key. */
  periods: Record<string, NonNullable<Period>> = {}
  /** The keys of the closed groups: the reader's view, which changes no count and stays out of the URL. */
  closed: ReadonlySet<string> = new Set()
  /** One per group, made when its `collapsed` is read: new data never reopens what the reader set. */
  readonly #settles = new Map<string, DisclosureSettle>()

  private readonly mobile = new MediaController(this, MOBILE)
  readonly #live = new LiveMessage(this)
  #committed = ''
  #count: string | null = null
  #wasMobile: boolean | null = null
  #sheetWasOpen = false
  /** The sheet closes because the screen grew past 768 px: the column takes the focus. */
  #toColumn = false
  readonly #lineSize = new FrameResizeObserver(() => this.#measure())
  #observed: Element[] = []
  readonly #columnSize = new FrameResizeObserver(() => this.#fitColumn())
  #observedColumn: Element | null = null
  #unwatchRoom: (() => void) | null = null

  private get filters(): FilterDefinition[] {
    return this.data?.filters ?? []
  }

  /** A `hidden` filter has its control elsewhere: the column does not draw, chip or clear it. */
  private get visible(): FilterDefinition[] {
    return this.filters.filter((filter) => !filter.hidden)
  }

  private get defaults(): Values {
    return clearedValues(this.visible)
  }

  /** The chips of what is committed, including a change the host has not answered yet. */
  private get chips(): FilterChip[] {
    return filterChips(
      this.visible.map((filter) => ({
        ...filter,
        value: filter.key in this.values ? this.values[filter.key] : filter.value,
      })),
    )
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed)
    if (changed.has('data')) this.#placeGroups()
    if (changed.has('data') && this.data) {
      const committed: Values = Object.fromEntries(
        this.visible.map((filter) => [filter.key, filter.value]),
      )
      // Compared by value, so a rerun with the same filters does not undo a change the column
      // has just made and is still waiting to hear back about.
      const signature = JSON.stringify(committed)
      if (signature !== this.#committed) {
        this.#committed = signature
        // A period half typed belongs to the value it was typed over: a value from elsewhere
        // (Back, a link) drops it; the column's own commit, heard back, keeps it.
        const moved = Object.keys(committed).filter(
          (key) => !sameValue(committed[key], this.values[key]),
        )
        this.#forgetPeriods(moved)
        this.values = committed
      }
      // The results change out of the focus's sight: their count says by how much. The first
      // count is no news.
      const count = this.data.count ?? ''
      if (this.#count !== null && count !== this.#count && count) this.#live.say(count)
      this.#count = count
    }
    // From 768 px up there is no sheet: it closes for good and the column takes the focus.
    const wasMobile = this.#wasMobile
    this.#wasMobile = this.mobile.matches
    if (wasMobile && !this.mobile.matches && this.sheetOpen) {
      this.#toColumn = true
      this.sheetOpen = false
    }
    if (this.mobile.matches) this.moreOpen = false
    if (this.sheetOpen && !this.#sheetWasOpen) {
      this.draft = { ...this.values }
      this.queries = this.#withoutScope(this.queries, 'sheet')
      this.#foldSheet()
      this.periods = this.#withoutScope(this.periods, 'sheet')
    }
    this.#sheetWasOpen = this.sheetOpen
  }

  #withoutScope<T>(entries: Record<string, T>, scope: Scope): Record<string, T> {
    return without(entries, (id) => id.startsWith(`${scope}:`))
  }

  /** Drops the column's half-typed periods of these filters. */
  #forgetPeriods(keys: string[]): void {
    const ids = keys.map((key) => `column:${key}`)
    if (!ids.some((id) => id in this.periods)) return
    this.periods = without(this.periods, (id) => ids.includes(id))
  }

  /** The first filter's control in the column, below 768 px the "Filters" button. */
  override focus(options?: FocusOptions): void {
    if (this.mobile.matches) {
      this.renderRoot.querySelector<HTMLElement>('.lintje-filter-column__open')?.focus(options)
      return
    }
    const first = this.visible[0]
    if (first) this.#focusGroup(first.key, options)
  }

  override connectedCallback(): void {
    super.connectedCallback()
    // The observers went with the disconnect; the next update sets them again.
    if (this.hasUpdated) this.requestUpdate()
    window.addEventListener('resize', this.#onResize)
    // The shell's line (`--lintje-shell-top`) moves without a resize of this element.
    this.#unwatchRoom = watchRoom(scrollRoot() ?? document.documentElement, this.#onResize)
  }

  override disconnectedCallback(): void {
    window.removeEventListener('resize', this.#onResize)
    this.#unwatchRoom?.()
    this.#unwatchRoom = null
    this.#lineSize.disconnect()
    this.#observed = []
    this.#columnSize.disconnect()
    this.#observedColumn = null
    super.disconnectedCallback()
  }

  readonly #onResize = (): void => this.#fitColumn()

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed)
    for (const [key, settle] of this.#settles) {
      settle.observe(
        !this.closed.has(key),
        this.renderRoot.querySelector(
          `.lintje-filter-column__group[data-key="${CSS.escape(key)}"] .lintje-disclosure__body`,
        ),
      )
    }
    this.#observeLine()
    const column = this.renderRoot.querySelector('.lintje-filter-column__filters')
    if (column !== this.#observedColumn) {
      this.#columnSize.disconnect()
      if (column) this.#columnSize.observe(column)
      this.#observedColumn = column
    }
    if (this.#toColumn) {
      this.#toColumn = false
      void this.#focusColumn()
    }
  }

  async #focusColumn(): Promise<void> {
    await nextFrame()
    await this.updateComplete
    const first = this.visible[0]
    if (first && !this.mobile.matches) this.#focusGroup(first.key)
  }

  /**
   * A column that fits the window sticks under the page's own sticky head; a taller one scrolls
   * with the page, or its end could only be reached at the end of the results. Written straight
   * onto the column: it changes no template.
   */
  #fitColumn(): void {
    const column = this.renderRoot.querySelector<HTMLElement>('.lintje-filter-column__filters')
    if (!column) return
    const top = lengthPx(column, '--lintje-shell-top', 0) + lengthPx(column, '--space-6', 24)
    // The height of what scrolls: the window, or the element the host named.
    const root = scrollRoot()
    const room = root && root !== document.scrollingElement ? root.clientHeight : window.innerHeight
    column.classList.toggle('is-tall', column.offsetHeight > room - top)
  }

  /** Every box whose width decides the line: a new or lost one is measured as it comes. */
  #observeLine(): void {
    const line = this.renderRoot.querySelector('.lintje-filter-column__line')
    const boxes = line ? [line, ...line.children] : []
    if (
      boxes.length === this.#observed.length &&
      boxes.every((box, i) => box === this.#observed[i])
    )
      return
    this.#lineSize.disconnect()
    for (const box of boxes) this.#lineSize.observe(box)
    this.#observed = boxes
  }

  /**
   * How many chips go behind "+n" so the line stays one line. Every width read is independent of
   * the outcome (a chip behind "+n" and a spare "+n" stay laid out, invisible), so the choice
   * cannot flip. A frame after the observer: what follows resizes the line.
   */
  #measure(): void {
    const line = this.renderRoot.querySelector<HTMLElement>('.lintje-filter-column__line')
    if (!line || this.mobile.matches) return
    const width = (box: Element): number => box.getBoundingClientRect().width
    const chips = [...line.querySelectorAll(':scope > .lintje-filter-column__chip')]
    const more = line.querySelector(':scope > .lintje-filter-column__more')
    const fixed = [
      ...line.querySelectorAll(
        ':scope > .lintje-filter-column__clear, :scope > .lintje-filter-column__count',
      ),
    ]
    // The last chips go first: the helper takes from the front.
    const items = [
      ...chips.reverse().map((chip) => ({ width: width(chip), fixed: false })),
      ...fixed.map((box) => ({ width: width(box), fixed: true })),
    ]
    const gap = parseFloat(getComputedStyle(line).columnGap) || 0
    const hidden = chipsBehind(items, more ? width(more) : 0, gap, line.clientWidth)
    if (hidden === this.overflow) return
    // What holds the focus may go inert or leave the list: drawn at once, the focus moves on in
    // the same task, before the browser could drop it to the page.
    const held = this.#lineFocus()
    this.overflow = hidden
    if (!hidden) this.moreOpen = false
    if (!held) return
    this.performUpdate()
    this.#refocus(held)
  }

  /** The chip (by id) or "+n" that holds the focus in the line or its list. */
  #lineFocus(): string | null {
    const active = deepActiveElement()
    if (!active || !this.renderRoot.contains(active)) return null
    if (active.classList.contains('lintje-filter-column__more')) return 'more'
    return active.dataset.chip ?? null
  }

  /** The focus that `held` had, where it stands now: the chip in the line, else "+n". */
  #refocus(held: string): void {
    const root = this.renderRoot
    const more = root.querySelector<HTMLElement>('.lintje-filter-column__more:not(.is-spare)')
    const inLine = [
      ...root.querySelectorAll<HTMLElement>(
        '.lintje-filter-column__line > .lintje-filter-column__chip:not(.is-overflow) .lintje-filter-column__chip-clear',
      ),
    ]
    const listed = this.moreOpen
      ? [...root.querySelectorAll<HTMLElement>('.lintje-filter-column__more-list [data-chip]')]
      : []
    const target =
      held === 'more'
        ? (more ?? inLine.at(-1))
        : (inLine.find((clear) => clear.dataset.chip === held) ??
          listed.find((clear) => clear.dataset.chip === held) ??
          more)
    if (target && deepActiveElement() !== target) target.focus()
  }

  private commit(next: Values): void {
    // A choice that changes nothing sends nothing: the host would write a history entry for it.
    if (sameValues(next, this.values)) return
    this.values = next
    this.emit('lintje-values-change', next)
  }

  /** A filter seen for the first time starts as its `collapsed` says. */
  #placeGroups(): void {
    const fresh = this.visible.filter((filter) => !this.#settles.has(filter.key))
    if (!fresh.length) return
    for (const filter of fresh) this.#settles.set(filter.key, new DisclosureSettle(this))
    const closing = fresh.filter((filter) => filter.collapsed)
    if (closing.length)
      this.closed = new Set([...this.closed, ...closing.map((filter) => filter.key)])
  }

  #toggleGroup(key: string): void {
    const closed = new Set(this.closed)
    if (!closed.delete(key)) closed.add(key)
    this.closed = closed
    this.#kept.delete(`column:${key}`)
  }

  /** The sheet starts over with every long list folded. */
  #foldSheet(): void {
    this.unfolded = this.#withoutScope(this.unfolded, 'sheet')
    for (const id of this.#kept.keys()) if (id.startsWith('sheet:')) this.#kept.delete(id)
  }

  #fold(id: string): void {
    this.unfolded = without(this.unfolded, (at) => at === id)
    this.#kept.delete(id)
  }

  /**
   * Shows a long list whole, or folds it. Opened, the focus goes to the first row that came;
   * folded, "Nog n tonen" moves up with the list and stays in view.
   */
  async #toggleRest(id: string, firstHidden: number, button: HTMLElement): Promise<void> {
    const opening = firstHidden >= 0
    if (opening) this.unfolded = { ...this.unfolded, [id]: true }
    else this.#fold(id)
    this.requestUpdate()
    await this.updateComplete
    const rows = button
      .closest('.lintje-filter-column__long')
      ?.querySelector<LintjeElement>('lintje-checkbox-group')
    await rows?.updateComplete
    if (opening) {
      rows?.shadowRoot?.querySelectorAll<HTMLElement>('lintje-checkbox')[firstHidden]?.focus()
    } else {
      button.scrollIntoView({ block: 'nearest' })
    }
  }

  /** Focuses the first control of a filter's group in the column, or its name while it is closed. */
  #focusGroup(key: string, options?: FocusOptions): void {
    const group = this.renderRoot.querySelector(
      `.lintje-filter-column__group[data-key="${CSS.escape(key)}"]`,
    )
    if (this.closed.has(key)) {
      group?.querySelector<HTMLElement>('.lintje-filter-column__toggle')?.focus(options)
      return
    }
    const control = group?.querySelector<HTMLElement>(
      'lintje-text-input, lintje-checkbox-group, lintje-radio-group, lintje-segmented, lintje-toggle, lintje-number-input, lintje-range, lintje-date-input',
    )
    control?.focus(options)
  }

  /**
   * As in the data table, the focus goes to the chip that took the removed one's place, else the
   * one before it, else the control the filter came from.
   */
  async #removeChip(chip: FilterChip, index: number): Promise<void> {
    const had = holdsFocus(this)
    this.#forgetPeriods([chip.key])
    this.commit({ ...this.values, [chip.key]: chip.without })
    if (!had) return
    // Measured now, not when the observer comes a frame later: the target follows the new line.
    await this.updateComplete
    this.#measure()
    await this.updateComplete
    const count = this.chips.length
    const at = index < count ? index : index - 1
    if (at < 0) {
      this.#focusGroup(chip.key)
      return
    }
    const shown = count - this.overflow
    const root = this.renderRoot
    if (at < shown) {
      const inLine = root.querySelectorAll<HTMLElement>(
        '.lintje-filter-column__line > .lintje-filter-column__chip .lintje-filter-column__chip-clear',
      )
      inLine[at]?.focus()
      return
    }
    const listed = root.querySelectorAll<HTMLElement>(
      '.lintje-filter-column__more-list .lintje-filter-column__chip-clear',
    )
    const target = this.moreOpen ? listed[at - shown] : undefined
    ;(target ?? root.querySelector<HTMLElement>('.lintje-filter-column__more'))?.focus()
  }

  /** "Filters wissen": the chips and the button are gone; the first filter takes the focus. */
  async #clearAll(): Promise<void> {
    const had = holdsFocus(this)
    this.#forgetPeriods(this.visible.map((filter) => filter.key))
    // Wiped, a folded long list shows its first rows alone again.
    for (const { key } of this.visible) this.#kept.delete(`column:${key}`)
    this.commit({ ...this.values, ...this.defaults })
    if (!had) return
    await this.updateComplete
    const first = this.visible[0]
    if (first) this.#focusGroup(first.key)
  }

  /**
   * The popover hears the focus leave on the document, which never hears a move between two
   * controls of this one root: Tab from the list's last cross to "Filters wissen" closes it here.
   */
  #onLineFocus(event: FocusEvent): void {
    if (!this.moreOpen) return
    const path = event.composedPath()
    const own = this.renderRoot.querySelectorAll(
      '.lintje-filter-column__more, .lintje-filter-column__line > lintje-popover',
    )
    if ([...own].some((part) => path.includes(part))) return
    this.moreOpen = false
  }

  // A slotted control's own close bubbles through the sheet too.
  #onSheetClose(event: Event): void {
    if (event.target === event.currentTarget) this.sheetOpen = false
  }

  #onMoreClose(event: CustomEvent<{ reason: string }>): void {
    event.stopPropagation()
    this.moreOpen = false
    if (event.detail?.reason === 'escape') {
      this.renderRoot.querySelector<HTMLElement>('.lintje-filter-column__more')?.focus()
    }
  }

  /* The forms ------------------------------------------------------------- */

  private control(
    filter: FilterDefinition,
    value: FilterValue | undefined,
    scope: Scope,
    onChange: (value: FilterValue) => void,
  ): TemplateResult | typeof nothing {
    const options = filter.options ?? []
    const steps = filter.steps ?? []
    const hide = nameAbove(scope)
    switch (filter.kind) {
      case 'multiselect':
        if (!options.length) return nothing
        if (options.length >= LONG_LIST_FROM) return this.longList(filter, value, scope, onChange)
        return this.checkboxes(filter, value, hide, onChange)
      case 'tree':
      case 'tags':
        return options.length ? this.checkboxes(filter, value, hide, onChange) : nothing
      case 'select':
        if (!options.length) return nothing
        return html`<lintje-radio-group
          label=${filter.label}
          ?hide-label=${hide}
          value=${typeof value === 'string' ? value : ''}
          .options=${options}
          @lintje-change=${(event: CustomEvent<{ value: string }>) => onChange(event.detail.value)}
        ></lintje-radio-group>`
      case 'segmented':
        if (!options.length) return nothing
        return html`<lintje-segmented
          stacked
          label=${filter.label}
          ?hide-label=${hide}
          value=${typeof value === 'string' ? value : ''}
          .options=${options}
          @lintje-change=${(event: CustomEvent<{ value: string }>) => onChange(event.detail.value)}
        ></lintje-segmented>`
      case 'toggle':
        return this.toggle(filter, value, scope, onChange)
      case 'text':
        return html`<lintje-text-input
          stacked
          type="search"
          clearable
          commit="input"
          label=${filter.label}
          ?hide-label=${hide}
          placeholder=${filter.placeholder ?? nothing}
          .value=${typeof value === 'string' ? value : ''}
          @lintje-change=${(event: CustomEvent<{ value: string }>) => onChange(event.detail.value)}
        ></lintje-text-input>`
      case 'number':
        return html`<lintje-number-input
          stacked
          label=${filter.label}
          ?hide-label=${hide}
          .value=${typeof value === 'number' ? value : null}
          .min=${filter.min}
          .max=${typeof filter.max === 'number' ? filter.max : undefined}
          .step=${filter.step ?? 1}
          unit=${filter.unit ?? nothing}
          ?no-stepper=${filter.unit !== undefined}
          @lintje-change=${(event: CustomEvent<{ value: number | null }>) => onChange(event.detail.value)}
        ></lintje-number-input>`
      case 'slider':
        if (steps.length < 2) return nothing
        return html`<lintje-range
          single
          stacked
          label=${filter.label}
          ?hide-label=${hide}
          unit=${filter.unit ?? nothing}
          .steps=${steps}
          .value=${typeof value === 'number' ? value : (steps[0] ?? null)}
          @lintje-change=${(event: CustomEvent<{ value: number }>) => onChange(event.detail.value)}
        ></lintje-range>`
      case 'range': {
        if (steps.length < 2) return nothing
        const [from, to] = Array.isArray(value)
          ? (value as [number, number])
          : [0, steps.length - 1]
        return html`<lintje-range
          stacked
          label=${filter.label}
          ?hide-label=${hide}
          .steps=${steps}
          .from=${from}
          .to=${to}
          .distribution=${filter.distribution}
          @lintje-change=${(event: CustomEvent<{ value: [number, number] }>) => onChange(event.detail.value)}
        ></lintje-range>`
      }
      case 'date-range':
        return this.period(filter, value, scope, onChange)
    }
  }

  private checkboxes(
    filter: FilterDefinition,
    value: FilterValue | undefined,
    hide: boolean,
    onChange: (value: FilterValue) => void,
  ): TemplateResult {
    return html`<lintje-checkbox-group
      label=${filter.label}
      ?hide-label=${hide}
      variant=${filter.kind === 'tags' ? 'tags' : 'lines'}
      .options=${filter.options ?? []}
      .value=${chosenValues(value)}
      @lintje-change=${(event: CustomEvent<{ value: string[] }>) =>
        onChange(ordered(filter, event.detail.value))}
    ></lintje-checkbox-group>`
  }

  /**
   * Five rows under a search field, the room kept when fewer match, every choice past them with
   * dots where rows are left out, and "Nog n tonen" for the rest. The name above stands for both
   * controls, which each carry it: the field as "Zoek in …", the rows as the group.
   */
  private longList(
    filter: FilterDefinition,
    value: FilterValue | undefined,
    scope: Scope,
    onChange: (value: FilterValue) => void,
  ): TemplateResult {
    const id = `${scope}:${filter.key}`
    const query = this.queries[id] ?? ''
    const selected = chosenValues(value)
    const matches = longListOptions(filter.options ?? [], query)
    const later = matches.slice(LONG_LIST_ROWS)
    const kept = this.#kept.get(id) ?? new Set<string>()
    for (const { value: at } of later) if (selected.includes(at)) kept.add(at)
    if (!(id in this.unfolded)) this.#kept.set(id, kept)
    const shown = id in this.unfolded ? matches : foldedList(matches, kept)
    const search = (text: string): void => {
      if (text === (this.queries[id] ?? '')) return
      this.queries = { ...this.queries, [id]: text }
      // Typing folds the list, so a search never makes it higher.
      this.#fold(id)
    }
    return html`<div class="lintje-filter-column__long">
      ${
        nameAbove(scope)
          ? nothing
          : html`<span class="lintje-filter-column__name" aria-hidden="true">${filter.label}</span>`
      }
      <lintje-text-input
        stacked
        hide-label
        type="search"
        clearable
        label=${`Zoek in ${filter.label.toLocaleLowerCase('nl')}`}
        placeholder=${`Zoek in ${filter.label.toLocaleLowerCase('nl')}`}
        .value=${query}
        @input=${(event: Event) => search((event.composedPath()[0] as HTMLInputElement).value ?? '')}
        @lintje-change=${(event: CustomEvent<{ value: string }>) => search(event.detail.value)}
      ></lintje-text-input>
      <div class="lintje-filter-column__rows">
        ${
          shown.length
            ? html`<lintje-checkbox-group
                hide-label
                label=${filter.label}
                ?truncate=${nameAbove(scope)}
                .options=${shown}
                .gaps=${gapsBefore(matches, shown)}
                .value=${selected}
                @lintje-change=${(event: CustomEvent<{ value: string[] }>) =>
                  // The group keeps a checked value its rows lack (a search, the rest behind the button).
                  onChange(ordered(filter, [...new Set(event.detail.value)]))}
              ></lintje-checkbox-group>`
            : html`<p class="lintje-filter-column__none">${noResultsText(query)}</p>`
        }
      </div>
      ${this.rest(
        filter,
        id,
        matches.length - shown.length,
        matches.findIndex((option) => !shown.includes(option)),
        later.some((option) => !selected.includes(option.value)),
      )}
    </div>`
  }

  /**
   * The line under a long list's rows: "Nog n tonen", or "Minder tonen" when no row is hidden. It
   * stays, empty, when folding would hide nothing.
   */
  private rest(
    filter: FilterDefinition,
    id: string,
    hidden: number,
    firstHidden: number,
    folds: boolean,
  ): TemplateResult {
    const words = hidden ? `Nog ${hidden} tonen` : 'Minder tonen'
    return html`<div class="lintje-filter-column__rest">
      ${
        folds
          ? html`<button
              type="button"
              class="lintje-filter-column__rest-button"
              aria-expanded=${hidden ? 'false' : 'true'}
              aria-label=${`${words}, ${filter.label}`}
              @click=${(event: Event) =>
                void this.#toggleRest(id, firstHidden, event.currentTarget as HTMLElement)}
            >
              ${words}
              ${renderIcon('functioneel-delta-omlaag', { size: 16, className: 'lintje-filter-column__rest-chevron' })}
            </button>`
          : nothing
      }
    </div>`
  }

  /** The switch's words and count come from `options[0]`; the filter's label names the group. */
  private toggle(
    filter: FilterDefinition,
    value: FilterValue | undefined,
    scope: Scope,
    onChange: (value: FilterValue) => void,
  ): TemplateResult {
    const option: FilterOption | undefined = filter.options?.[0]
    const words = option?.label ?? filter.label
    const alone = words === filter.label
    const control = html`<lintje-toggle
      label=${words}
      ?hide-label=${alone && nameAbove(scope)}
      ?checked=${value === true}
      .count=${option?.count}
      @lintje-change=${(event: CustomEvent<{ value: boolean }>) => onChange(event.detail.value)}
    ></lintje-toggle>`
    // Without words of its own the switch carries the label, hidden under the group's button.
    if (alone) return control
    if (nameAbove(scope)) {
      return html`<div class="lintje-filter-column__set" role="group" aria-label=${filter.label}>
        ${control}
      </div>`
    }
    const nameId = `${scope}-${filter.key}-name`
    return html`<div class="lintje-filter-column__set" role="group" aria-labelledby=${nameId}>
      <span class="lintje-filter-column__name" id=${nameId}>${filter.label}</span>
      ${control}
    </div>`
  }

  /**
   * The periods as a list to choose one from, then the two date fields of a period of the
   * reader's own, always there so the form never grows. Two dates commit; a period equal to a
   * preset checks that preset.
   */
  private period(
    filter: FilterDefinition,
    value: FilterValue | undefined,
    scope: Scope,
    onChange: (value: FilterValue) => void,
  ): TemplateResult {
    const id = `${scope}:${filter.key}`
    const presets = filter.presets ?? []
    const committed = (value ?? null) as Period
    const typed = this.periods[id]
    const choice = typed ? 'own' : periodChoice(filter, committed)
    const dates = typed ?? (choice === 'own' ? committed : null) ?? { from: null, to: null }
    const rows: FilterOption[] = [
      { value: 'all', label: 'Alle datums' },
      ...presets.map((preset, index) => ({
        value: String(index),
        label: preset.label,
        count: preset.count,
      })),
      { value: 'own', label: 'Eigen periode' },
    ]
    const forget = (): void => {
      this.periods = without(this.periods, (at) => at === id)
    }
    const choose = (row: string): void => {
      if (row === 'own') {
        // The fields start from the period that filters now, a preset's too: nothing changes yet.
        this.periods = {
          ...this.periods,
          [id]: { from: committed?.from ?? null, to: committed?.to ?? null },
        }
        return
      }
      forget()
      const preset = presets[Number(row)]
      onChange(row === 'all' || !preset ? filter.default : { from: preset.from, to: preset.to })
    }
    const type = (side: 'from' | 'to', iso: string | null): void => {
      const next = { ...dates, [side]: iso }
      if (next.from && next.to && next.from <= next.to) {
        forget()
        onChange(next)
        return
      }
      if (!next.from && !next.to) forget()
      else this.periods = { ...this.periods, [id]: next }
      // An emptied date stops the old period filtering: until both stand, no period does.
      onChange(filter.default)
    }
    const max = typeof filter.max === 'string' ? filter.max : undefined
    const fromMax = dates.to && (!max || dates.to < max) ? dates.to : max
    return html`<div class="lintje-filter-column__period">
      <lintje-radio-group
        label=${filter.label}
        ?hide-label=${nameAbove(scope)}
        value=${String(choice)}
        .options=${rows}
        @lintje-change=${(event: CustomEvent<{ value: string }>) => choose(event.detail.value)}
      ></lintje-radio-group>
      <div
        class="lintje-filter-column__dates"
        role="group"
        aria-label=${`${filter.label}, eigen periode`}
      >
        <lintje-date-input
          stacked
          label="Van"
          max=${fromMax ?? nothing}
          .value=${dates.from}
          @lintje-change=${(event: CustomEvent<{ value: string | null }>) => type('from', event.detail.value)}
        ></lintje-date-input>
        <lintje-date-input
          stacked
          label="Tot en met"
          min=${dates.from ?? nothing}
          max=${max ?? nothing}
          .value=${dates.to}
          @lintje-change=${(event: CustomEvent<{ value: string | null }>) => type('to', event.detail.value)}
        ></lintje-date-input>
      </div>
    </div>`
  }

  private fields(source: Values, scope: Scope, onChange: (next: Values) => void): TemplateResult {
    const chips = scope === 'column' ? this.chips : []
    return html`${this.visible.map((filter, index) => {
      // Read when the change comes, not when drawn: two changes before a redraw both stand.
      const control = this.control(filter, source[filter.key], scope, (value) =>
        onChange({ ...(scope === 'sheet' ? this.draft : this.values), [filter.key]: value }),
      )
      if (control === nothing) return nothing
      if (scope === 'sheet') {
        return html`<div class="lintje-filter-column__group" data-key=${filter.key}>${control}</div>`
      }
      const open = !this.closed.has(filter.key)
      const bodyId = `group-${index}`
      const chosen = open ? 0 : chips.filter((chip) => chip.key === filter.key).length
      // Closed, the control stays drawn: a long list keeps its search text, a period its dates.
      return html`<div
        class=${classMap({
          'lintje-filter-column__group': true,
          'lintje-disclosure': true,
          'is-open': open,
          'is-settled': this.#settles.get(filter.key)?.settled ?? true,
        })}
        data-key=${filter.key}
      >
        <button
          type="button"
          class="lintje-filter-column__toggle"
          aria-expanded=${open ? 'true' : 'false'}
          aria-controls=${bodyId}
          @click=${() => this.#toggleGroup(filter.key)}
        >
          ${renderIcon('functioneel-delta-omlaag', { size: 16, className: 'lintje-filter-column__chevron' })}
          <span class="lintje-filter-column__toggle-name">${filter.label}</span>
          ${chosen ? html`<span class="lintje-filter-column__chosen">${chosen} gekozen</span>` : nothing}
        </button>
        ${disclosureBody(bodyId, control, 'lintje-filter-column__content')}
      </div>`
    })}`
  }

  /* The line ---------------------------------------------------------------- */

  private renderChip(chip: FilterChip, index: number, behind: boolean): TemplateResult {
    return html`<span
      class="lintje-chip lintje-filter-column__chip ${behind ? 'is-overflow' : ''}"
      ?inert=${behind}
      ><span class="lintje-chip__text lintje-filter-column__chip-text">${chip.text}</span
      ><button
        type="button"
        class="lintje-chip__clear lintje-filter-column__chip-clear"
        data-chip=${chip.id}
        aria-label=${`${chip.text} wissen`}
        @click=${() => void this.#removeChip(chip, index)}
      >
        ${renderIcon('functioneel-kruis', { size: 12 })}
      </button></span
    >`
  }

  private renderLine(chips: FilterChip[]): TemplateResult {
    const overflow = Math.min(this.overflow, chips.length)
    const shown = chips.length - overflow
    const count = this.data?.count
    // While spare, "+n" stays laid out with a stand-in figure, so its width can be read.
    const more = overflow || 2
    // The name starts with what "+n" shows (WCAG 2.5.3).
    const word = more === 1 ? 'filter' : 'filters'
    return html`<div class="lintje-filter-column__line" @focusin=${this.#onLineFocus}>
      ${repeat(
        chips,
        (chip) => chip.id,
        (chip, index) => this.renderChip(chip, index, index >= shown),
      )}
      <button
        type="button"
        class="lintje-chip lintje-chip--button lintje-filter-column__more ${overflow ? '' : 'is-spare'}"
        aria-label=${`+${more}, nog ${more} ${word}`}
        aria-expanded=${this.moreOpen ? 'true' : 'false'}
        ?inert=${!overflow}
        @click=${() => (this.moreOpen = !this.moreOpen)}
      >
        +${more}
      </button>
      <lintje-popover
        placement="bottom-start"
        ?open=${this.moreOpen && overflow > 0}
        @lintje-close=${this.#onMoreClose}
      >
        <ul
          class="lintje-filter-column__more-list"
          role="list"
          aria-label=${`Nog ${more} ${word}`}
        >
          ${repeat(
            chips.slice(shown),
            (chip) => chip.id,
            (chip, index) =>
              html`<li class="lintje-filter-column__more-item">
                ${this.renderChip(chip, shown + index, false)}
              </li>`,
          )}
        </ul>
      </lintje-popover>
      ${
        chips.length > 1
          ? html`<lintje-button
              class="lintje-filter-column__clear"
              variant="tertiary"
              size="compact"
              @click=${() => void this.#clearAll()}
              >Filters wissen</lintje-button
            >`
          : nothing
      }
      ${count ? html`<span class="lintje-filter-column__count">${count}</span>` : nothing}
    </div>`
  }

  /** Below 768 px: one button that opens the sheet, and the count. */
  private renderPhoneLine(chips: FilterChip[]): TemplateResult {
    const chosen = chips.length
    const count = this.data?.count
    return html`<div class="lintje-filter-column__line">
      <lintje-button
        class="lintje-filter-column__open"
        variant="secondary"
        size="compact"
        icon="functioneel-filters"
        haspopup="dialog"
        accessible-name=${
          chosen ? `Filters, ${chosen} ${chosen === 1 ? 'keuze' : 'keuzes'}` : nothing
        }
        .expanded=${this.sheetOpen}
        @click=${() => (this.sheetOpen = true)}
        ><span class="lintje-filter-column__open-label"
          >Filters ${
            chosen
              ? renderBadge({
                  value: chosen,
                  variant: 'count',
                  className: 'lintje-filter-column__open-count',
                })
              : nothing
          }</span
        ></lintje-button
      >
      ${count ? html`<span class="lintje-filter-column__count">${count}</span>` : nothing}
    </div>`
  }

  protected override render(): TemplateResult {
    const mobile = this.mobile.matches
    const chips = this.chips
    const heading = this.data?.heading !== false
    return html`
      <div class="lintje-filter-column">
        ${
          mobile
            ? nothing
            : html`<div
                class="lintje-filter-column__filters"
                role="group"
                aria-label=${heading ? nothing : 'Filters'}
                aria-labelledby=${heading ? 'column-head' : nothing}
              >
                <div class="lintje-filter-column__head" id="column-head">
                  ${heading ? 'Filters' : nothing}
                </div>
                <div class="lintje-filter-column__groups">
                  ${this.fields(this.values, 'column', (next) => this.commit(next))}
                </div>
              </div>`
        }
        <div class="lintje-filter-column__results">
          ${mobile ? this.renderPhoneLine(chips) : this.renderLine(chips)}
          <slot></slot>
        </div>
      </div>
      <lintje-filter-sheet
        ?open=${this.sheetOpen && mobile}
        hint=""
        reset-label="Wissen"
        .restoreFocus=${!this.#toColumn}
        ?reset-disabled=${this.visible.every((filter) => sameValue(this.draft[filter.key], filter.default))}
        @lintje-close=${this.#onSheetClose}
        @lintje-filters-reset=${() => {
          this.draft = this.defaults
          this.queries = this.#withoutScope(this.queries, 'sheet')
          this.#foldSheet()
          this.periods = this.#withoutScope(this.periods, 'sheet')
        }}
        @lintje-filters-apply=${() => {
          this.commit(this.draft)
          this.sheetOpen = false
        }}
      >
        ${
          mobile
            ? this.fields(this.draft, 'sheet', (next) => {
                this.draft = next
              })
            : nothing
        }
      </lintje-filter-sheet>
      <p class="visually-hidden" role="status">${this.#live.text}</p>
    `
  }
}

define('lintje-filter-column', LintjeFilterColumn)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-filter-column': LintjeFilterColumn
  }
}
