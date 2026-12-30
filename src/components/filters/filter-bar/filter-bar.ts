/**
 * `<lintje-filter-bar>` — the host's declared filters in the filter zone and, below 768 px, the
 * sheet that the zone's sentence opens.
 *
 * Values cross as the canonical strings the host writes to the URL. A change in the bar commits at
 * once, the sheet on "Toepassen"; the host confirms with the next `data`. Put one filter bar on a
 * page: two would both write the count and own the sheet.
 *
 * Events: `lintje-values-change` `{ [key]: value }` (the filters that commit),
 * `lintje-filters-open-change` `{ open: boolean }` (the reader shows or hides the controls).
 */
import {
  html,
  nothing,
  type PropertyDeclarations,
  type TemplateResult,
  type PropertyValues,
} from 'lit'
import { LintjeElement, define, type FrameSettings } from '../../../core/element'
import { shadowCss } from '../../../core/styles'
import '../../inputs/field/field'
import '../../inputs/segmented/segmented'
import '../../inputs/select/select'
import '../../inputs/multiselect/multiselect'
import '../../inputs/range/range'
import '../../inputs/date-range/date-range'
import '../../inputs/toggle/toggle'
import '../../inputs/text-input/text-input'
import '../../inputs/number-input/number-input'
import '../filter-zone/filter-zone'
import '../filter-sheet/filter-sheet'
import { MOBILE, MediaController } from '../../../core/media'
import {
  clearFilterZone,
  FrameStateController,
  setFrameState,
  setScrolled,
} from '../../../core/frame-state'
import { sentenceText, type SentencePart } from '../shared/sentence'
import { LiveMessage } from '../../shared/live-message'
import type { DateRange } from '../../inputs/date-range/date-range'
import type { Period } from '../shared/period'
import {
  chosenValues,
  followDraft,
  leaves,
  pickerToIso,
  sameValue,
  sameValues,
  valueText,
} from '../shared/values'
import type { FilterBarData, FilterDefinition, FilterValue } from '../../../types'
import layoutCss from '../shared/filter-layout.css?inline'

type Values = Record<string, FilterValue>

function sentence(filters: FilterDefinition[], values: Values): SentencePart[] {
  const parts: SentencePart[] = [{ text: 'Je ziet: ', emphasis: false }]
  filters.forEach((filter, index) => {
    if (index > 0) parts.push({ text: ' · ', emphasis: false })
    parts.push({ text: `${filter.label} `, emphasis: false })
    parts.push({ text: valueText(filter, values[filter.key]), emphasis: true })
  })
  parts.push({ text: '.', emphasis: false })
  return parts
}

/**
 * The height of each bar that sticks on the page, the latest told last. Usually one; the next
 * page's bar may already stand when the previous one goes.
 */
const rooms = new Map<object, number>()

/** What sticks further down the page (a table's selection bar) stands under this height. */
function showRoom(height: number): void {
  setFrameState({ sentenceHeight: height })
  document.documentElement.style.setProperty('--lintje-filter-bar-room', `${height}px`)
}

export class LintjeFilterBar extends LintjeElement {
  static override styles = shadowCss(layoutCss)

  static override properties: PropertyDeclarations = {
    data: { attribute: false },
    values: { state: true },
    draft: { state: true },
    open: { state: true },
    ownSheetOpen: { state: true },
  }

  /** Filter definitions, expanded state and standalone mode (`FilterBarData`). */
  declare data?: FilterBarData | null

  protected override get dataSettings(): FrameSettings | undefined {
    return this.data ?? undefined
  }

  values: Values = {}
  /** The sheet's draft: nothing applies before "Toepassen". */
  draft: Values = {}
  open: boolean = false
  /** A standalone bar's sheet: the shell's store holds the sheet of the page's one bar. */
  ownSheetOpen: boolean = false

  private readonly mobile = new MediaController(this, MOBILE)
  private readonly frame = new FrameStateController(this)
  private sheetWasOpen = false
  #wasMobile: boolean | null = null
  /** The sheet closes because the screen grew past 768 px: its focus goes to the zone's sentence. */
  #toZone = false
  private committed = ''
  private declaredOpen: boolean | undefined = undefined
  readonly #live = new LiveMessage(this)
  /** The bar committed a change: the host's answer is read out as the new sentence. */
  #asked = false

  private get filters(): FilterDefinition[] {
    return this.data?.filters ?? []
  }

  /**
   * A `hidden` filter has its control in a tile, which writes the same URL key: the bar does
   * not draw it, count it in "n van m afwijkend" or reset it with "Standaard herstellen".
   */
  private get visible(): FilterDefinition[] {
    return this.filters.filter((filter) => !filter.hidden)
  }

  private get sheetOpen(): boolean {
    return this.data?.standalone ? this.ownSheetOpen : this.frame.state.sheetOpen
  }

  private setSheetOpen(open: boolean): void {
    if (this.data?.standalone) this.ownSheetOpen = open
    else setFrameState({ sheetOpen: open })
  }

  private get defaults(): Values {
    return Object.fromEntries(this.visible.map((filter) => [filter.key, filter.default]))
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed)
    if (changed.has('data') && this.data) {
      const committed: Values = Object.fromEntries(
        this.visible.map((filter) => [filter.key, filter.value]),
      )
      // Compared by value, so a rerun with the same filters does not undo a change the bar has
      // just made and is still waiting to hear back about.
      const signature = JSON.stringify(committed)
      if (signature !== this.committed) {
        this.committed = signature
        if (this.sheetWasOpen) this.draft = followDraft(this.draft, this.values, committed)
        this.values = committed
      }
      // The figures under the bar change out of the focus's sight: the sentence says to what.
      if (this.#asked) {
        this.#asked = false
        this.#live.say(sentenceText(sentence(this.visible, this.values)))
      }
      // Watched on the value, so a rerun that repeats it does not re-expand a collapsed bar.
      const declaredOpen = this.data.open ?? false
      if (declaredOpen !== this.declaredOpen) {
        this.declaredOpen = declaredOpen
        this.open = declaredOpen
      }
    }
    // From 768 px up there is no sheet: it closes for good, as the notifications' does, and the
    // phone's sentence that opened it is gone with the phone's form of the zone.
    const wasMobile = this.#wasMobile
    this.#wasMobile = this.mobile.matches
    if (wasMobile && !this.mobile.matches && this.sheetOpen) {
      this.#toZone = true
      this.setSheetOpen(false)
    }
    const sheetOpen = this.sheetOpen
    if (sheetOpen && !this.sheetWasOpen) this.draft = { ...this.values }
    this.sheetWasOpen = sheetOpen
    // A standalone bar keeps its hands off the shell: two bars writing one store would
    // re-render each other without end.
    if (this.data?.standalone) return this.#leaveShell()
    // An update still planned when the bar went tells the shell nothing.
    if (!this.isConnected) return
    this.#inShell = true
    // Written while updating, not after: the store tells this element too, and a later write
    // would schedule a second update (lit.dev/msg/change-in-update).
    const parts = sentence(this.visible, this.values)
    setFrameState({
      hasFilters: true,
      modifiedCount: this.modifiedCount,
      summary: sentenceText(parts),
    })
  }

  override connectedCallback(): void {
    super.connectedCallback()
    // What the shell knew of the bar went when it left the page.
    if (this.hasUpdated) this.requestUpdate()
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback()
    this.#unwatchSentence()
    this.#leaveShell()
  }

  /** The bar told the shell about itself, and has that to take back. */
  #inShell = false

  /** When the bar goes, or turns standalone: what the shell knew of it goes too. */
  #leaveShell(): void {
    if (!this.#inShell) return
    this.#inShell = false
    this.#unwatchSentence()
    rooms.delete(this)
    const left = [...rooms.values()].at(-1)
    if (left !== undefined) return showRoom(left)
    clearFilterZone()
    document.documentElement.style.removeProperty('--lintje-filter-bar-room')
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed)
    this.#watchSentence()
    if (this.#toZone) {
      this.#toZone = false
      void this.#focusZone()
    }
  }

  /**
   * Once the sheet has let go and the zone drew its wide form, the zone takes the focus (its
   * sentence). The zone hears the breakpoint after this element, so the wait is a frame and its
   * render.
   */
  async #focusZone(): Promise<void> {
    await new Promise(requestAnimationFrame)
    const zone = this.renderRoot.querySelector('lintje-filter-zone')
    await zone?.updateComplete
    if (!this.mobile.matches) zone?.focus()
  }

  #sentenceSize: ResizeObserver | null = null
  /** The zone's closed bar from 768 px up, as it reports it. */
  #barHeight = 0

  // The shell keeps the sticking bar's height free above the focus: below 768 px the zone's, whose
  // sentence wraps; above, the closed bar's, whose reset wraps under the sentence on a narrow host.
  #reportHeight(): void {
    const zone = this.renderRoot.querySelector('lintje-filter-zone')
    if (this.data?.standalone || !zone || !this.isConnected) return
    const height = this.mobile.matches ? zone.getBoundingClientRect().height : this.#barHeight
    this.#inShell = true
    rooms.delete(this)
    rooms.set(this, height)
    showRoom(height)
  }

  #unwatchSentence(): void {
    this.#sentenceSize?.disconnect()
    this.#sentenceSize = null
  }

  #watchSentence(): void {
    if (this.data?.standalone || !this.isConnected) return
    const zone = this.renderRoot.querySelector('lintje-filter-zone')
    if (this.#sentenceSize || !zone || typeof ResizeObserver === 'undefined') return
    this.#sentenceSize = new ResizeObserver(() => this.#reportHeight())
    this.#sentenceSize.observe(zone)
  }

  private isModified(source: Values, filter: FilterDefinition): boolean {
    return !sameValue(source[filter.key], filter.default)
  }

  private get modifiedCount(): number {
    return this.visible.filter((filter) => this.isModified(this.values, filter)).length
  }

  private commit(next: Values): void {
    // A choice that changes nothing sends nothing: the host would write a history entry for it.
    if (sameValues(next, this.values)) return
    this.values = next
    this.#asked = true
    this.emit('lintje-values-change', next)
  }

  private control(
    filter: FilterDefinition,
    value: FilterValue | undefined,
    modified: boolean,
    stacked: boolean,
    onChange: (value: FilterValue) => void,
  ): TemplateResult {
    const options = filter.options ?? []
    switch (filter.kind) {
      // Every control is `hide-label`: the `lintje-field` around it draws the label.
      // `modified` on the segmented: the field draws the dot, the control only carries the state.
      case 'segmented':
        return html`<lintje-segmented
          ?stacked=${stacked}
          hide-label
          single-line
          label=${filter.label}
          value=${(value as string) ?? ''}
          .options=${options}
          ?modified=${modified}
          @lintje-change=${(event: CustomEvent<{ value: string }>) => onChange(event.detail.value)}
        ></lintje-segmented>`
      case 'select':
        return html`<lintje-select
          ?stacked=${stacked}
          hide-label
          label=${filter.label}
          value=${(value as string) ?? ''}
          .options=${options}
          @lintje-change=${(event: CustomEvent<{ value: string }>) => onChange(event.detail.value)}
        ></lintje-select>`
      case 'multiselect':
      case 'tree':
      case 'tags':
        return html`<lintje-multiselect
          ?stacked=${stacked}
          hide-label
          label=${filter.label}
          .options=${filter.kind === 'tree' ? leaves(filter) : options}
          .value=${chosenValues(value)}
          @lintje-change=${(event: CustomEvent<{ value: string[] }>) => onChange(event.detail.value)}
        ></lintje-multiselect>`
      case 'date-range': {
        const range = value as Period
        return html`<lintje-date-range
          ?stacked=${stacked}
          hide-label
          label=${filter.label}
          .value=${{ from: range?.from ?? null, to: range?.to ?? null }}
          max=${typeof filter.max === 'string' ? filter.max : nothing}
          @lintje-change=${({ detail: { value: picked } }: CustomEvent<{ value: DateRange }>) =>
            onChange({ from: pickerToIso(picked.from), to: pickerToIso(picked.to) })}
        ></lintje-date-range>`
      }
      case 'range': {
        const steps = filter.steps ?? []
        const [from, to] = (value as [number, number] | null) ?? [0, steps.length - 1]
        return html`<lintje-range
          ?stacked=${stacked}
          hide-label
          label=${filter.label}
          .steps=${steps}
          .from=${from}
          .to=${to}
          @lintje-change=${(event: CustomEvent<{ value: [number, number] }>) => onChange(event.detail.value)}
        ></lintje-range>`
      }
      case 'slider': {
        const steps = filter.steps ?? []
        return html`<lintje-range
          single
          ?stacked=${stacked}
          hide-label
          label=${filter.label}
          unit=${filter.unit ?? nothing}
          .steps=${steps}
          .value=${typeof value === 'number' ? value : (steps[0] ?? null)}
          @lintje-change=${(event: CustomEvent<{ value: number }>) => onChange(event.detail.value)}
        ></lintje-range>`
      }
      case 'toggle':
        return html`<lintje-toggle
          hide-label
          label=${filter.label}
          ?checked=${value === true}
          @lintje-change=${(event: CustomEvent<{ value: boolean }>) => onChange(event.detail.value)}
        ></lintje-toggle>`
      case 'text':
        return html`<lintje-text-input
          ?stacked=${stacked}
          hide-label
          clearable
          label=${filter.label}
          .value=${typeof value === 'string' ? value : ''}
          placeholder=${filter.placeholder ?? nothing}
          @lintje-change=${(event: CustomEvent<{ value: string }>) => onChange(event.detail.value)}
        ></lintje-text-input>`
      case 'number':
        return html`<lintje-number-input
          ?stacked=${stacked}
          hide-label
          label=${filter.label}
          .value=${typeof value === 'number' ? value : null}
          .min=${filter.min}
          .max=${typeof filter.max === 'number' ? filter.max : undefined}
          .step=${filter.step ?? 1}
          unit=${filter.unit ?? nothing}
          ?no-stepper=${filter.unit !== undefined}
          @lintje-change=${(event: CustomEvent<{ value: number | null }>) => onChange(event.detail.value)}
        ></lintje-number-input>`
    }
  }

  private fields(
    source: Values,
    stacked: boolean,
    onChange: (next: Values) => void,
  ): TemplateResult {
    return html`${this.visible.map((filter) => {
      const modified = this.isModified(source, filter)
      return html`<lintje-field label=${filter.label} ?modified=${modified} ?stacked=${stacked}>
        ${this.control(filter, source[filter.key], modified, stacked, (value) =>
          onChange({ ...source, [filter.key]: value }),
        )}
      </lintje-field>`
    })}`
  }

  protected override render(): TemplateResult {
    const parts = sentence(this.visible, this.values)
    const sheetOpen = this.sheetOpen && this.mobile.matches

    // `.open` is a property: `?open` would only add the attribute, never clear the zone's default.
    return html`
      <lintje-filter-zone
        stick="fixed"
        .total=${this.visible.length}
        .modified=${this.modifiedCount}
        .open=${this.open}
        ?scrolled=${this.frame.state.scrolled}
        .sheetOpen=${sheetOpen}
        .sentence=${parts}
        @lintje-filters-reset=${() => this.commit(this.defaults)}
        @lintje-zone-open-change=${(event: CustomEvent<{ open: boolean }>) => {
          this.open = event.detail.open
          this.emit('lintje-filters-open-change', { open: event.detail.open })
        }}
        @lintje-zone-scrolled-change=${(event: CustomEvent<{ scrolled: boolean }>) =>
          setScrolled(event.detail.scrolled)}
        @lintje-zone-sheet-open=${() => this.setSheetOpen(true)}
        @lintje-zone-bar-height=${(event: CustomEvent<{ height: number }>) => {
          this.#barHeight = event.detail.height
          this.#reportHeight()
        }}
      >
        ${this.fields(this.values, false, (next) => this.commit(next))}
      </lintje-filter-zone>

      <lintje-filter-sheet
        ?open=${sheetOpen}
        .restoreFocus=${!this.#toZone}
        .sentence=${sentence(this.visible, this.draft)}
        ?reset-disabled=${this.visible.every((filter) => !this.isModified(this.draft, filter))}
        @lintje-close=${(event: Event) => {
          // A slotted control's own close bubbles through the sheet too.
          if (event.target === event.currentTarget) this.setSheetOpen(false)
        }}
        @lintje-filters-reset=${() => {
          this.draft = this.defaults
        }}
        @lintje-filters-apply=${() => {
          this.commit(this.draft)
          this.setSheetOpen(false)
        }}
      >
        ${this.fields(this.draft, true, (next) => {
          this.draft = next
        })}
      </lintje-filter-sheet>
      <p class="visually-hidden" role="status" aria-atomic="false">${this.#live.text}</p>
    `
  }
}

define('lintje-filter-bar', LintjeFilterBar)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-filter-bar': LintjeFilterBar
  }
}
