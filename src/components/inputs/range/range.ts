/**
 * `<lintje-range>` — one track, one or two handles, over labeled steps.
 *
 * With two handles `from` and `to` are indexes into `steps`, and a change is `[from, to]`; with
 * `single`, `value` is the step itself, and a change is that step. A drag or a press on the track
 * commits when the pointer is let go, a key press at once. With `distribution` a small bar chart
 * above the track shows where the items lie: the chosen stretches in the fill's colour, the others
 * in the comparison grey, each with its figure; `null` draws nothing, 0 only its figure.
 *
 * Events: `lintje-change` `{ value: [number, number] | number | string }`, `lintje-values-change`
 * `{ [name]: value }` (with a `name`), `lintje-reset` (the reset link was pressed).
 */
import {
  html,
  nothing,
  svg,
  type SVGTemplateResult,
  type PropertyDeclarations,
  type PropertyValues,
  type TemplateResult,
} from 'lit'
import { classMap } from 'lit/directives/class-map.js'
import { styleProps } from '../../../core/style-props'
import { define } from '../../../core/element'
import { formatNumber } from '../../../core/format'
import { lengthPx } from '../../../core/length'
import { shadowCss } from '../../../core/styles'
import { LintjeInputElement } from '../shared/input'
import { planTicks } from './range-ticks'
import inputCss from '../shared/input.css?inline'
import rangeCss from './range.css?inline'

/** One character of `--text-axis` (~6.5 px), rounded up. */
const AXIS_CHARACTER = 7

/** A figure above 0 never rounds down to nothing. */
const BAR_MIN = 2

const pageStep = (count: number): number => Math.max(1, Math.round((count - 1) / 10))

export class LintjeRange extends LintjeInputElement {
  static override styles = [shadowCss(inputCss), shadowCss(rangeCss)]

  static override properties: PropertyDeclarations = {
    from: { type: Number },
    to: { type: Number },
    value: { type: Number },
    single: { type: Boolean, reflect: true },
    unit: { type: String },
    stacked: { type: Boolean, reflect: true },
    steps: { attribute: false },
    distribution: { attribute: false },
    distributionLabel: { type: String, attribute: 'distribution-label' },
    draft: { state: true },
    draftPair: { state: true },
    trackWidth: { state: true },
  }

  /** Index of the lower handle in `steps` in two-handle mode; defaults to `0`. */
  from: number = 0
  /** Index of the upper handle in `steps` in two-handle mode; defaults to `0`. */
  to: number = 0
  /**
   * `single`: the chosen STEP, not its index; `null` before there is one, when the handle stands
   * on the first step and a form posts that step.
   */
  value: number | string | null = null
  /** One handle instead of two. */
  single: boolean = false
  /** The unit behind the value, e.g. "min". */
  declare unit?: string
  /** Gives the slider the full width of its container. */
  stacked: boolean = false
  /** Ordered steps along the track; their values also act as labels. */
  declare steps?: (number | string)[]
  /**
   * How many items lie in each stretch between two neighbouring steps: `steps.length - 1`
   * figures, drawn as bars above the track. `null` is a stretch without a figure: no bar, never a
   * nought. Of another length, or without `steps`, it draws nothing.
   */
  declare distribution?: (number | null)[]
  /**
   * What the figures count: the chart's accessible name, e.g. "Aantal producten". Its
   * description says the stretches with their figures ("0 – 50: 2; 50 – 100: 2; …").
   * Default "Verdeling".
   */
  declare distributionLabel?: string
  draft: number | null = null
  draftPair: [number, number] | null = null
  /** The step both handles stood on at a press: the way it goes says which of the two moves. */
  #shared: number | null = null
  trackWidth: number = 0

  private observer?: ResizeObserver
  /** The step a press on the track landed on, until its click. */
  #pressed: number | null = null

  override connectedCallback(): void {
    super.connectedCallback()
    if (typeof ResizeObserver === 'undefined') return
    this.observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? 0
      if (Math.round(width) !== Math.round(this.trackWidth)) this.trackWidth = width
    })
    this.observer.observe(this)
  }

  override disconnectedCallback(): void {
    this.observer?.disconnect()
    this.observer = undefined
    super.disconnectedCallback()
  }

  // A handle always stands on a step, so `required` never holds a form back.
  protected override get missing(): boolean {
    return false
  }

  // A reset puts back the value the form found, and the handle with it: what it was dragged to
  // goes, so a first touch chooses again.
  override formResetCallback(): void {
    this.draft = null
    this.draftPair = null
    super.formResetCallback()
  }

  /** Nothing chosen and nothing moved: a touch that leaves the handle where it is still chooses. */
  private get untouched(): boolean {
    return this.single && this.value === null && this.draft === null
  }

  // A value from outside ends the drag's draft.
  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed)
    if (changed.has('value')) this.draft = null
    if (changed.has('from') || changed.has('to')) {
      this.draftPair = null
      this.#shared = null
    }
    // Fallback for when the observer never fires: an element hidden when connected (the filter
    // sheet's controls) does not always get an entry when it appears. The width is the
    // container's, so it is read before the render, not after it.
    const width = this.offsetWidth
    if (width && Math.round(width) !== Math.round(this.trackWidth)) this.trackWidth = width
  }

  private get lastIndex(): number {
    return (this.steps?.length ?? 0) - 1
  }

  private get index(): number {
    if (this.draft !== null) return this.draft
    const found = (this.steps ?? []).findIndex((step) => step === this.value)
    return found < 0 ? 0 : found
  }

  private get pair(): [number, number] {
    return this.draftPair ?? [this.from, this.to]
  }

  // The handle stops at the other one: the native input is put back where it may stand.
  private moveHandle(handle: 'from' | 'to', event: Event): [number, number] {
    const input = event.target as HTMLInputElement
    const [from, to] = this.pair
    const index = Number(input.value)
    const shared = this.#shared
    let next: [number, number]
    // The upper handle lies on top: to the left it takes the lower one along from under it.
    if (shared !== null) next = index < shared ? [index, shared] : [shared, index]
    else if (handle === 'from') next = [Math.min(index, to), to]
    else next = [from, Math.max(index, from)]
    input.value = String(handle === 'from' ? next[0] : next[1])
    this.draftPair = next
    return next
  }

  private endDrag(handle: 'from' | 'to', event: Event): void {
    const next = this.moveHandle(handle, event)
    this.#shared = null
    this.commitRange(...next)
  }

  /**
   * The upper handle was written back while the lower one moved, so its input may say that nothing
   * changed: the release commits then, and the focus goes to the handle that did move.
   */
  private endShared(): void {
    const next = this.draftPair
    if (this.#shared === null || !next || next[0] === this.#shared) return
    this.#shared = null
    this.commitRange(...next)
    this.renderRoot.querySelector<HTMLInputElement>('.lintje-range__input')?.focus()
  }

  /**
   * Back on the shared step the written-back input tells no change. So every move with the lower
   * handle out assumes it is back; anywhere else the input event that follows says where it is.
   */
  private stepBack(): void {
    const shared = this.#shared
    if (shared !== null && this.pair[0] < shared) this.draftPair = [shared, shared]
  }

  private commitRange(from: number, to: number): void {
    if (this.isDisabled) return
    this.from = from
    this.to = to
    this.announce([from, to])
  }

  private commitStep(index: number): void {
    const step = (this.steps ?? [])[index]
    if (step === undefined || this.isDisabled) return
    this.draft = index
    this.value = typeof step === 'string' ? step : Number(step)
    this.commit(this.value)
  }

  private clamp(index: number): number {
    return Math.min(this.lastIndex, Math.max(0, index))
  }

  // Arrows move one step, PageUp/PageDown a tenth of the scale, Home/End the ends.
  private key(event: KeyboardEvent): void {
    if (this.isDisabled) return
    const page = pageStep(this.steps?.length ?? 0)
    const move: Partial<Record<string, number>> = {
      ArrowRight: 1,
      ArrowUp: 1,
      ArrowLeft: -1,
      ArrowDown: -1,
      PageUp: page,
      PageDown: -page,
    }
    let next: number | undefined
    if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = this.lastIndex
    else if (move[event.key] !== undefined)
      next = this.clamp(this.index + (move[event.key] as number))
    if (next === undefined) return
    event.preventDefault()
    if (next !== this.index || this.untouched) this.commitStep(next)
  }

  private percent(index: number): number {
    return this.lastIndex > 0 ? (index / this.lastIndex) * 100 : 0
  }

  private get valueText(): string {
    const steps = this.steps ?? []
    if (!this.single) return `${steps[this.pair[0]] ?? ''} – ${steps[this.pair[1]] ?? ''}`
    return this.stepText(this.index)
  }

  /** A step as a screen reader hears it: the step itself and the unit, not its index. */
  private stepText(index: number): string {
    const step = (this.steps ?? [])[index]
    return step === undefined ? '' : `${step}${this.unit ? ` ${this.unit}` : ''}`
  }

  /** Whether the lower handle is the nearer one to `index`; between them, the closer one. */
  private lowerNearer(index: number): boolean {
    const [from, to] = this.pair
    return index <= from || (index < to && index - from <= to - index)
  }

  // A press only remembers its step and focuses the nearer handle: a release beside the track or
  // a finger that scrolls brings no click, and changes nothing.
  private onTrackPress(event: PointerEvent): void {
    this.#pressed = null
    if (this.single || this.isDisabled || event.target instanceof HTMLInputElement) return
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
    if (!box.width || this.lastIndex < 1) return
    const ratio = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width))
    const index = Math.round(ratio * this.lastIndex)
    event.preventDefault()
    const inputs = this.renderRoot.querySelectorAll<HTMLInputElement>('.lintje-range__input')
    inputs[this.lowerNearer(index) ? 0 : 1]?.focus()
    this.#pressed = index
  }

  private onTrackClick(): void {
    const index = this.#pressed
    this.#pressed = null
    if (index === null || this.isDisabled) return
    const [from, to] = this.pair
    const next: [number, number] = this.lowerNearer(index) ? [index, to] : [from, index]
    if (next[0] === from && next[1] === to) return
    this.draftPair = next
    this.commitRange(...next)
  }

  /** The figures when they match the steps, else nothing to draw. */
  private get figures(): (number | null)[] | null {
    const steps = this.steps ?? []
    const figures = this.distribution
    if (!figures || steps.length < 2 || figures.length !== steps.length - 1) return null
    return figures
  }

  /** The figures in words, built from the steps; a stretch without a figure reads "onbekend". */
  private distributionText(figures: (number | null)[]): string {
    const steps = this.steps ?? []
    const unit = this.unit ? ` ${this.unit}` : ''
    const parts = figures.map(
      (figure, index) =>
        `${steps[index]} – ${steps[index + 1]}${unit}: ${figure === null ? 'onbekend' : formatNumber(figure)}`,
    )
    return parts.join('; ')
  }

  // Percent across, as the marks and the fill, so the bars stand on the same steps at any width.
  private renderDistribution(low: number, high: number): TemplateResult | typeof nothing {
    const figures = this.figures
    if (!figures) return nothing
    const largest = Math.max(0, ...figures.map((figure) => figure ?? 0))
    // A short name and the figures as the description (`<desc>`): the same text in both would
    // be read twice.
    const text = this.distributionText(figures)
    // From the space scale: the tallest bar, the room above it for its figure, and the gap that
    // is both the figure's baseline above its bar and the air between two figures.
    const barHeight = lengthPx(this, '--space-6', 24)
    const figureRoom = lengthPx(this, '--space-4', 16)
    const gap = lengthPx(this, '--space-1', 4)
    const pitch = this.trackWidth / figures.length
    // Figures that do not fit their stretch would run into each other: then none is drawn, and
    // the description still says them.
    const labelled =
      !this.trackWidth ||
      figures.every(
        (figure) => figure === null || formatNumber(figure).length * AXIS_CHARACTER <= pitch - gap,
      )
    const height = figureRoom + barHeight
    const bars = figures.map((figure, index): SVGTemplateResult | typeof nothing => {
      if (figure === null) return nothing
      const bar =
        figure > 0 && largest > 0
          ? Math.max(BAR_MIN, Math.round((figure / largest) * barHeight))
          : 0
      const left = this.percent(index)
      const width = this.percent(index + 1) - left
      const chosen = index >= low && index < high
      return svg`${
        bar
          ? svg`<rect class=${classMap({ 'lintje-range__bar': true, 'is-selected': chosen })}
              x="${left}%" y=${height - bar} width="${width}%" height=${bar}></rect>`
          : nothing
      }${
        labelled
          ? // Hidden: Chrome still exposes the text of a role="img" svg, and the description says it.
            svg`<text class="lintje-range__figure" aria-hidden="true" x="${left + width / 2}%"
              y=${height - bar - gap} text-anchor="middle">${formatNumber(figure)}</text>`
          : nothing
      }`
    })
    return html`<svg
      class="lintje-range__distribution"
      width="100%"
      height=${height}
      role="img"
      aria-label=${this.distributionLabel || 'Verdeling'}
    >
      <desc>${text}</desc>
      ${bars}
    </svg>`
  }

  private handles(): TemplateResult {
    const last = this.lastIndex
    if (this.single) {
      // Named from the label's words: the visible label also holds the value, said by valuetext.
      return html`<input
        type="range"
        class="lintje-range__input"
        min="0"
        max=${last}
        .value=${String(this.index)}
        ?disabled=${this.isDisabled}
        aria-label=${this.labelText || nothing}
        aria-describedby=${this.describedBy}
        aria-valuetext=${this.valueText}
        aria-invalid=${this.error ? 'true' : nothing}
        @keydown=${this.key}
        @input=${(event: Event) => {
          this.draft = Number((event.target as HTMLInputElement).value)
        }}
        @change=${(event: Event) => this.commitStep(Number((event.target as HTMLInputElement).value))}
        @pointerup=${() => {
          // A release on the handle where it stood brings no change event.
          if (this.untouched && !this.isDisabled) this.commitStep(this.index)
        }}
      />`
    }
    const [from, to] = this.pair
    // Stacked at the end, the upper handle could not move: the lower one comes on top.
    const raised = from === to && to === last
    return html`<input
        type="range"
        class=${classMap({ 'lintje-range__input': true, 'is-raised': raised })}
        min="0"
        max=${last}
        .value=${String(from)}
        ?disabled=${this.isDisabled}
        aria-label="${this.label} van${this.labelSuffixText}"
        aria-valuetext=${this.stepText(from)}
        aria-describedby=${this.describedBy}
        aria-invalid=${this.error ? 'true' : nothing}
        @input=${(event: Event) => this.moveHandle('from', event)}
        @change=${(event: Event) => this.endDrag('from', event)}
      />
      <input
        type="range"
        class="lintje-range__input"
        min="0"
        max=${last}
        .value=${String(to)}
        ?disabled=${this.isDisabled}
        aria-label="${this.label} tot en met${this.labelSuffixText}"
        aria-valuetext=${this.stepText(to)}
        aria-describedby=${this.describedBy}
        aria-invalid=${this.error ? 'true' : nothing}
        @pointerdown=${() => {
          this.#shared = from === to && !raised ? from : null
        }}
        @pointermove=${this.stepBack}
        @pointerup=${this.endShared}
        @keydown=${() => {
          this.#shared = null
        }}
        @input=${(event: Event) => this.moveHandle('to', event)}
        @change=${(event: Event) => {
          // After a release that took the lower handle the upper one stands where it stood.
          if (Number((event.target as HTMLInputElement).value) !== this.to)
            this.endDrag('to', event)
        }}
      />`
  }

  protected override render(): TemplateResult {
    const steps = this.steps ?? []
    const lastKnown = this.lastIndex
    const widest = steps.reduce<number>((most, step) => Math.max(most, String(step).length), 1)
    const scale = planTicks({
      count: steps.length,
      width: this.trackWidth,
      labelWidth: widest * AXIS_CHARACTER,
    })
    const labelled = new Set(scale.labels)
    const place = (index: number) =>
      index === 0
        ? { left: '0', right: null, transform: 'none' }
        : index === lastKnown
          ? { left: null, right: '0', transform: 'none' }
          : { left: `${this.percent(index)}%`, right: null, transform: 'translateX(-50%)' }
    const low = this.single ? 0 : this.pair[0]
    const high = this.single ? this.index : this.pair[1]
    return html`<div class="lintje-field">
      ${this.renderLabel(undefined, html`<span class="lintje-field__value">${this.valueText}</span>`)}
      ${this.renderMessages()}
      ${
        this.hideLabel ? html`<span class="lintje-range__values">${this.valueText}</span>` : nothing
      }
      <div class="lintje-range__body">
        ${this.renderDistribution(low, high)}
        <div
          class=${classMap({ 'lintje-range': true, 'is-error': Boolean(this.error) })}
          @pointerdown=${this.onTrackPress}
          @pointercancel=${() => (this.#pressed = null)}
          @click=${this.onTrackClick}
        >
          <span class="lintje-range__track"></span>
          <span
            class="lintje-range__fill"
            ${styleProps({
              left: `${this.percent(low)}%`,
              right: `${100 - this.percent(high)}%`,
            })}
          ></span>
          ${this.handles()}
        </div>
      </div>
      <div class="lintje-range__scale" aria-hidden="true">
        ${scale.marks.map(
          (index) => html`<span
            class=${classMap({
              'lintje-range__mark': true,
              'is-labelled': labelled.has(index),
            })}
            ${styleProps({ left: `${this.percent(index)}%` })}
          ></span>`,
        )}
        ${scale.labels.map(
          (index) => html`<span
            class=${classMap({
              'lintje-range__step': true,
              'is-selected': this.single ? index === this.index : index >= low && index <= high,
            })}
            ${styleProps(place(index))}
            >${steps[index]}</span
          >`,
        )}
      </div>
      ${this.renderFoot()}
    </div>`
  }
}

define('lintje-range', LintjeRange)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-range': LintjeRange
  }
}
