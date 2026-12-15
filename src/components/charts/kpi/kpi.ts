/**
 * `<lintje-kpi>` — the KPI tile: one figure, or several of the same variable (`items`).
 *
 * The value counts up from zero and the sparkline draws in once 35 % of the tile is in view; under
 * `prefers-reduced-motion` both stand at once.
 */
import {
  html,
  nothing,
  svg,
  type PropertyDeclarations,
  type PropertyValues,
  type SVGTemplateResult,
  type TemplateResult,
} from 'lit'
import { classMap } from 'lit/directives/class-map.js'
import { ref } from 'lit/directives/ref.js'
import { styleProps } from '../../../core/style-props'
import { define } from '../../../core/element'
import { durationMs, prefersReducedMotion } from '../../../core/motion'
import { onBeforePrint } from '../../../core/print'
import { shadowCss } from '../../../core/styles'
import { LintjeGridItemElement, spanStyles } from '../../shared/grid-item-element'
import { LiveMessage } from '../../shared/live-message'
import { iconStyles, renderIcon, renderLeadingIcon } from '../../../icons/render'
import { TONE_ICON } from '../../shared/tone'
import { EMPTY_TEXT, ERROR_TEXT, LOADING_TEXT } from '../../layout/tile/tile'
import '../../feedback/skeleton/skeleton'
import skeletonCss from '../../feedback/skeleton/skeleton.css?inline'
import kpiCss from './kpi.css?inline'
import { fitsArc, renderGauge } from './gauge'
import { renderHeading, type HeadingLevel } from '../../shared/heading'
import { DATA_COLORS, chartToken, type DataColor } from '../../../tokens/colors'
import type {
  KpiGauge,
  KpiItem,
  KpiSparkline,
  ContentStateKind,
  KpiTrend,
  KpiVariable,
  TrendDirection,
} from '../../../types'

// A single-`value` KPI has no `KpiItem` and its value may be missing, so a figure is looser.
type Figure = Partial<KpiItem>

// A variable's accent is its own chart token; `coverage` is a role, not a variable, and gray.
const ACCENT: Record<KpiVariable, string> = {
  ...(Object.fromEntries(DATA_COLORS.map((color) => [color, chartToken(color)])) as Record<
    DataColor,
    string
  >),
  coverage: 'var(--color-text-muted)',
}

// The sparkline's box before it is measured (no ResizeObserver), in px.
const SPARKLINE_FALLBACK = { width: 200, height: 32 }
// Room inside the box for the stroke and the end point.
const SPARKLINE_PAD = 4
const SPARKLINE_END_RADIUS = 3.5

type Point = [number, number]

/** The points of each unbroken run of values: a `null` ends a run (rule 15). */
export function sparklineRuns(values: (number | null)[], width: number, height: number): Point[][] {
  const known = values.filter((value): value is number => value != null)
  if (known.length < 2) return []
  const min = Math.min(...known)
  const span = Math.max(...known) - min || 1
  const step = (width - 2 * SPARKLINE_PAD) / (values.length - 1)
  const runs: Point[][] = []
  let run: Point[] = []
  values.forEach((value, i) => {
    if (value == null) {
      if (run.length) runs.push(run)
      run = []
      return
    }
    const x = SPARKLINE_PAD + i * step
    const y = SPARKLINE_PAD + (1 - (value - min) / span) * (height - 2 * SPARKLINE_PAD)
    run.push([x, y])
  })
  if (run.length) runs.push(run)
  return runs
}

const points = (run: Point[]): string =>
  run.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')

const GLYPH: Record<TrendDirection, string> = { up: '▲', down: '▼', flat: '●' }

// Share of the tile, or of the viewport for a taller tile, that must show.
const VISIBLE_SHARE = 0.35
const STEPS = Array.from({ length: 21 }, (_, i) => i / 20)

interface Counted {
  before: string
  after: string
  target: number
  decimals: number
  grouped: boolean
}

function parseCount(value: string | number | null | undefined): Counted | null {
  const text = value == null ? null : String(value)
  const match = text?.match(/\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:,\d+)?/)
  if (text == null || !match || match.index == null) return null
  const raw = match[0]
  return {
    before: text.slice(0, match.index),
    after: text.slice(match.index + raw.length),
    target: Number(raw.replace(/\./g, '').replace(',', '.')),
    decimals: raw.split(',')[1]?.length ?? 0,
    grouped: raw.includes('.'),
  }
}

// Not `formatNumber`: the grouping and the decimals are those of the text the host gave.
function formatCount(count: Counted, n: number): string {
  return (
    count.before +
    n.toLocaleString('nl-NL', {
      minimumFractionDigits: count.decimals,
      maximumFractionDigits: count.decimals,
      useGrouping: count.grouped,
    }) +
    count.after
  )
}

export class LintjeKpi extends LintjeGridItemElement {
  static override styles = [spanStyles, iconStyles, shadowCss(skeletonCss), shadowCss(kpiCss)]

  static override properties: PropertyDeclarations = {
    label: { type: String },
    level: { type: Number },
    icon: { type: String },
    value: { type: String },
    suffix: { type: String },
    items: { attribute: false },
    layout: { type: String },
    emphasis: { type: String },
    dividers: { type: Boolean },
    noDividers: { type: Boolean, attribute: 'no-dividers' },
    trend: { attribute: false },
    sparkline: { attribute: false },
    gauge: { attribute: false },
    note: { type: String },
    detail: { type: String },
    variable: { type: String, reflect: true },
    state: { type: String, reflect: true },
    message: { type: String },
    lastKnown: { type: String, attribute: 'last-known' },
    index: { type: Number },
    quiet: { type: Boolean },
    counting: { state: true },
    drawn: { state: true },
    sparklineBox: { state: true },
    figureAbove: { state: true },
  }

  /** Heading of the KPI. */
  label: string = ''
  /** The label's heading level, 2 to 6; `h3` when unset, as a tile's title. */
  declare level?: HeadingLevel
  /** An icon file name, drawn before the label. Decorative; it stays in every state. */
  declare icon?: string
  /**
   * A string or number with one number in it counts up when the tile comes into view. Without a
   * value a ready KPI shows a dash, never a zero, and says "geen gegevens".
   */
  declare value?: string | number | null
  /** Unit or other text after a single figure. */
  declare suffix?: string
  /** One to three figures of the same variable, the current one first. Wins over `value`. */
  declare items?: KpiItem[]
  /** `row`: side by side, stacked below 360 px. `column`: stacked, period beside the value. */
  layout: 'row' | 'column' = 'row'
  /** `primary`: the first figure at full size, the others smaller below a line. */
  emphasis: 'equal' | 'primary' = 'equal'
  /** @deprecated Use `no-dividers`; until 1.0.0, `.dividers=${false}` still turns the lines off. */
  dividers: boolean = true
  /** No lines between the figures. */
  noDividers: boolean = false
  /** The trend's direction and sentence, with optional inverted meaning. */
  declare trend?: KpiTrend
  /** The figure's recent values as a line with its area, under the figure. */
  declare sparkline?: KpiSparkline
  /**
   * The single figure on its scale, as a half circle (`arc`) or a bar (`linear`), the target
   * dashed; not with `items`. The trend or note says in words how the figure stands to the target.
   */
  declare gauge?: KpiGauge
  /** A line without an arrow, for when there is no direction. */
  declare note?: string
  /** Supporting text below the value or trend when ready, or below the empty message. */
  declare detail?: string
  /** A data colour's name (`DataColor`); `coverage` is the gray one. */
  variable: KpiVariable = 'sky-blue'
  /** Content state: `ready` by default, `loading`, `empty` or `error`. */
  state: ContentStateKind = 'ready'
  /** Explains an empty or failed result instead of the default message. */
  declare message?: string
  /** The last known value and its date, shown below a failed result. */
  declare lastKnown?: string
  /** Zero-based position used to stagger animation; defaults to `0`. */
  index: number = 0
  /** Says no state of its own: a `lintje-kpi-row` speaks once for all its KPIs. */
  quiet: boolean = false

  counting: (string | null)[] = []
  /** The sparkline draws in once the tile is in view, like the count. */
  drawn = false
  /** The measured box of the sparkline, so the drawing is never stretched. */
  sparklineBox = SPARKLINE_FALLBACK
  /** The figure does not fit in the arc's mouth, so it stands above the arc. */
  figureAbove = false

  readonly #live = new LiveMessage(this)
  #counts: (Counted | null)[] = []
  #resize: ResizeObserver | null = null
  #figureResize: ResizeObserver | null = null
  #figureParts: Element[] = []
  #signature = ''
  #observer: IntersectionObserver | null = null
  #emptyBox: ResizeObserver | null = null
  #frame = 0
  #played = false
  #inView = false
  #offPrint: (() => void) | null = null

  private get figures(): KpiItem[] | null {
    return this.items?.length ? this.items : null
  }

  private get reduced(): boolean {
    return prefersReducedMotion()
  }

  override connectedCallback(): void {
    super.connectedCallback()
    // A tile moved in the DOM draws nothing new, so it measures its figure again here.
    if (this.hasUpdated) this.observeFigure()
    this.#offPrint = onBeforePrint(() => this.finishCount())
    if (typeof IntersectionObserver === 'undefined') {
      this.#inView = true
      this.drawn = true
      return
    }
    this.#observer = new IntersectionObserver(
      ([entry]) => {
        // A box of no area counts as wholly inside: a KPI in it would count unseen.
        const { width, height } = entry.boundingClientRect
        if (width === 0 || height === 0) {
          this.watchEmptyBox()
          return
        }
        const viewport = entry.rootBounds?.height ?? window.innerHeight
        if (
          entry.intersectionRatio >= VISIBLE_SHARE ||
          entry.intersectionRect.height >= viewport * VISIBLE_SHARE
        ) {
          this.#inView = true
          this.drawn = true
          this.#observer?.disconnect()
          this.startCount()
        }
      },
      { threshold: STEPS },
    )
    this.#observer.observe(this)
  }

  /** A box that gets its size in view crosses no threshold: observed again, it is reported anew. */
  private watchEmptyBox(): void {
    if (this.#emptyBox || typeof ResizeObserver === 'undefined') return
    this.#emptyBox = new ResizeObserver(() => {
      const { width, height } = this.getBoundingClientRect()
      if (width === 0 || height === 0) return
      this.#emptyBox?.disconnect()
      this.#emptyBox = null
      if (this.#inView) return
      this.#observer?.unobserve(this)
      this.#observer?.observe(this)
    })
    this.#emptyBox.observe(this)
  }

  override disconnectedCallback(): void {
    this.#observer?.disconnect()
    this.#emptyBox?.disconnect()
    this.#emptyBox = null
    this.#offPrint?.()
    this.#resize?.disconnect()
    this.#resize = null
    this.#figureResize?.disconnect()
    this.#figureResize = null
    this.#figureParts = []
    cancelAnimationFrame(this.#frame)
    super.disconnectedCallback()
  }

  /** Paper shows the value, never a figure halfway or the zero it counts up from. */
  private finishCount(): void {
    this.#observer?.disconnect()
    cancelAnimationFrame(this.#frame)
    this.#inView = true
    this.#played = true
    if (this.counting.every((text) => text === null)) return
    this.counting = this.#counts.map(() => null)
    this.performUpdate()
  }

  /** Measures the sparkline's box; the svg takes that size instead of stretching into it. */
  private observeSparkline = (element?: Element): void => {
    this.#resize?.disconnect()
    this.#resize = null
    if (!element || typeof ResizeObserver === 'undefined') return
    this.#resize = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      if (!width || !height) return
      const box = { width: Math.round(width), height: Math.round(height) }
      if (box.width !== this.sparklineBox.width || box.height !== this.sparklineBox.height) {
        this.sparklineBox = box
      }
    })
    this.#resize.observe(element)
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed)
    this.observeFigure()
  }

  /**
   * Measures the arc and the figure in its mouth: the reader's text size and spacing can make a
   * figure too wide or tall for the mouth, and then it stands above the arc.
   */
  private observeFigure(): void {
    const frame = this.renderRoot.querySelector('.lintje-gauge__frame')
    const value = frame?.querySelector(':scope > .lintje-kpi__value')
    const arc = frame?.querySelector(':scope > .lintje-gauge--arc')
    const parts = frame && value && arc ? [arc, value] : []
    const same = parts.length === this.#figureParts.length
    if (same && parts.every((part, i) => part === this.#figureParts[i])) return
    this.#figureResize?.disconnect()
    this.#figureParts = parts
    if (!parts.length || typeof ResizeObserver === 'undefined') return
    this.#figureResize ??= new ResizeObserver(() => this.placeFigure())
    for (const part of parts) this.#figureResize.observe(part)
  }

  private placeFigure(): void {
    const [arc, value] = this.#figureParts
    if (!arc || !value) return
    const arcWidth = arc.getBoundingClientRect().width
    const { width, height } = value.getBoundingClientRect()
    if (!arcWidth || !width) return
    // A reader's paragraph spacing lifts the figure off the arc's base line.
    const margin = (element: Element) => parseFloat(getComputedStyle(element).marginBottom) || 0
    const lift = Math.max(0, margin(value) - margin(arc))
    // Above, the figure keeps the size it has in the mouth unless it breaks over a line, which
    // only a figure that does not fit does: it never jumps back and forth.
    const above = !fitsArc(arcWidth, width, height + lift)
    if (above !== this.figureAbove) this.figureAbove = above
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed)
    // Loading, empty or failed is seen only as blocks or a line: it is said, though not on the
    // first drawing.
    if (changed.has('state') && changed.get('state') !== undefined && !this.quiet) {
      const words = kpiStateWords(this.state, this.message)
      if (words) this.#live.say(words)
    }
    const values =
      this.state !== 'ready'
        ? []
        : this.figures
          ? this.figures.map((item) => item.value)
          : [this.value]
    const signature = JSON.stringify(values)
    if (signature === this.#signature) return
    this.#signature = signature
    this.#counts = values.map(parseCount)
    cancelAnimationFrame(this.#frame)
    this.#played = false
    this.counting = this.reduced
      ? this.#counts.map(() => null)
      : this.#counts.map((count) => (count ? formatCount(count, 0) : null))
    if (this.#inView) this.startCount()
  }

  private startCount(): void {
    if (this.#played || this.reduced || !this.#counts.some(Boolean)) return
    this.#played = true
    const duration = durationMs(this, '--dur-draw')
    const start = performance.now() + this.index * 40
    const tick = (now: number) => {
      const t = duration > 0 ? Math.min(1, Math.max(0, (now - start) / duration)) : 1
      if (t === 1) {
        this.counting = this.#counts.map(() => null)
        return
      }
      const eased = 1 - Math.pow(1 - t, 3)
      this.counting = this.#counts.map((count) =>
        count ? formatCount(count, count.target * eased) : null,
      )
      this.#frame = requestAnimationFrame(tick)
    }
    this.#frame = requestAnimationFrame(tick)
  }

  protected override render(): TemplateResult {
    const figures = this.figures
    const primary = figures != null && this.emphasis === 'primary'
    return html`<div
      class=${classMap({
        'lintje-kpi': true,
        'lintje-kpi--primary': primary,
        'has-icon': Boolean(this.icon),
      })}
      ${styleProps({
        borderTopColor: ACCENT[this.variable],
        animationDelay: `${this.index * 40}ms`,
        '--kpi-index': this.index,
      })}
    >
      ${renderLeadingIcon(this.icon, 'lintje-kpi__icon')}
      ${renderHeading(this.level, 'lintje-kpi__label', this.label)}
      ${this.body(figures, primary)}
      ${
        this.quiet
          ? nothing
          : html`<p class="visually-hidden" role="status" aria-atomic="false">${this.#live.text}</p>`
      }
    </div>`
  }

  private body(figures: KpiItem[] | null, primary: boolean): TemplateResult {
    const loading = this.state === 'loading'
    const ready = this.state === 'ready'
    if (!figures && this.gauge) return this.gauged(this.gauge)
    if (!figures) {
      return loading
        ? html`<div class="lintje-kpi__skeleton">
            <lintje-skeleton height="34" width="70%"></lintje-skeleton>
            ${this.renderSparkline()}
            <lintje-skeleton height="13" width="90%"></lintje-skeleton>
            <lintje-skeleton height="12" width="55%"></lintje-skeleton>
          </div>`
        : html`${this.figure(0, { value: this.value, suffix: this.suffix })}${this.renderSparkline()}${this.lines(true)}`
    }
    if (primary) {
      const [first, ...rest] = figures
      const standaloneDetail = this.detail && (ready || this.state === 'empty')
      return html`
        ${
          loading
            ? html`<lintje-skeleton height="34" width="70%"></lintje-skeleton>`
            : this.figure(0, first)
        }
        ${this.renderSparkline()}
        ${
          loading
            ? html`<lintje-skeleton height="13" width="90%"></lintje-skeleton>`
            : this.lines(false)
        }
        ${
          rest.length > 0 && this.dividers && !this.noDividers
            ? html`<span class="lintje-kpi__divider" aria-hidden="true"></span>`
            : nothing
        }
        ${rest.length > 0 ? this.itemList(rest, true, false, 1) : nothing}
        ${
          loading
            ? html`<lintje-skeleton height="12" width="55%"></lintje-skeleton>`
            : standaloneDetail
              ? html`<p class="lintje-kpi__detail">${this.detail}</p>`
              : nothing
        }
      `
    }
    return html`
      ${this.itemList(figures, false, this.dividers && !this.noDividers && figures.length > 1, 0)}
      ${this.renderSparkline()}
      ${
        loading
          ? html`<div class="lintje-kpi__skeleton">
            <lintje-skeleton height="13" width="90%"></lintje-skeleton>
            <lintje-skeleton height="12" width="55%"></lintje-skeleton>
          </div>`
          : this.lines(true)
      }
    `
  }

  /** The sparkline while `ready`, its skeleton while `loading`, nothing otherwise. */
  private renderSparkline(): TemplateResult | typeof nothing {
    if (!this.sparkline) return nothing
    if (this.state === 'loading') {
      return html`<div class="lintje-kpi__sparkline lintje-kpi__sparkline--loading">
        <lintje-skeleton height="100%"></lintje-skeleton>
      </div>`
    }
    if (this.state !== 'ready') return nothing
    const { width, height } = this.sparklineBox
    const runs = sparklineRuns(this.sparkline.values, width, height)
    // The end point says "this is the figure": only when the last value is known.
    const last = this.sparkline.values.at(-1) == null ? undefined : runs.at(-1)?.at(-1)
    return html`<div
      class=${classMap({ 'lintje-kpi__sparkline': true, 'is-drawn': this.drawn })}
      ${ref(this.observeSparkline)}
      ${styleProps({ color: ACCENT[this.variable] })}
    >
      <svg
        class="lintje-kpi__sparkline-svg"
        viewBox="0 0 ${width} ${height}"
        width=${width}
        height=${height}
        role="img"
        aria-label=${this.sparkline.description}
      >
        <desc>${this.sparkline.description}</desc>
        <g class="lintje-kpi__sparkline-plot">
          ${runs.map((run): SVGTemplateResult => this.run(run, height))}
          ${
            last
              ? svg`<circle class="lintje-kpi__sparkline-end" cx=${last[0].toFixed(1)} cy=${last[1].toFixed(1)} r=${SPARKLINE_END_RADIUS} />`
              : nothing
          }
        </g>
      </svg>
    </div>`
  }

  /** One unbroken run: its area down to the box's bottom and its line; a lone value is a point. */
  private run(run: Point[], height: number): SVGTemplateResult {
    if (run.length === 1) {
      const [[x, y]] = run
      return svg`<circle class="lintje-kpi__sparkline-point" cx=${x.toFixed(1)} cy=${y.toFixed(1)} r="2" />`
    }
    const [first] = run
    const end = run[run.length - 1]
    return svg`
      <polygon
        class="lintje-kpi__sparkline-area"
        points=${`${first[0].toFixed(1)},${height} ${points(run)} ${end[0].toFixed(1)},${height}`}
      />
      <polyline class="lintje-kpi__sparkline-line" points=${points(run)} />
    `
  }

  /** The single figure on its scale; while loading the track stands and the text is a skeleton. */
  private gauged(gauge: KpiGauge): TemplateResult {
    const loading = this.state === 'loading'
    const value = gauge.value !== undefined ? gauge.value : (parseCount(this.value)?.target ?? null)
    const figure = loading
      ? html`<lintje-skeleton class="lintje-gauge__skeleton" height="34" width="40%"></lintje-skeleton>`
      : this.figure(0, { value: this.value, suffix: this.suffix })
    return html`
      ${renderGauge(
        {
          gauge,
          value,
          ready: this.state === 'ready',
          loading,
          drawn: this.drawn || this.reduced,
          color: ACCENT[this.variable],
          figureAbove: this.figureAbove,
        },
        figure,
      )}
      ${this.renderSparkline()}
      ${
        loading
          ? html`<div class="lintje-kpi__skeleton">
            <lintje-skeleton height="13" width="90%"></lintje-skeleton>
            <lintje-skeleton height="12" width="55%"></lintje-skeleton>
          </div>`
          : this.lines(true)
      }
    `
  }

  /** Trend, note or state message, then the detail line; with `primary` the detail stands apart. */
  private lines(withDetail: boolean): TemplateResult {
    const ready = this.state === 'ready'
    return html`
      ${ready && this.trend ? this.trendLine(withDetail) : nothing}
      ${ready && !this.trend && this.note ? html`<p class="lintje-kpi__note">${this.note}</p>` : nothing}
      ${this.state === 'empty' ? html`<p class="lintje-kpi__note">${this.message ?? EMPTY_TEXT}</p>` : nothing}
      ${
        this.state === 'error'
          ? html`<p class="lintje-kpi__note lintje-kpi__note--error">
              <span class="lintje-kpi__error-icon" aria-hidden="true"
                >${renderIcon(TONE_ICON.error!, { size: 16 })}</span
              ><span>${this.message ?? ERROR_TEXT}</span>
            </p>${this.lastKnown ? html`<p class="lintje-kpi__last-known">${this.lastKnown}</p>` : nothing}`
          : nothing
      }
      ${
        withDetail && this.detail && ((ready && !this.trend) || this.state === 'empty')
          ? html`<p class="lintje-kpi__detail">${this.detail}</p>`
          : nothing
      }
    `
  }

  private trendLine(withDetail: boolean): TemplateResult {
    const { direction, sentence, inverted = false } = this.trend!
    let tone: 'good' | 'bad' | 'neutral' = 'neutral'
    if (direction !== 'flat') {
      const good = inverted ? direction === 'down' : direction === 'up'
      tone = good ? 'good' : 'bad'
    }
    return html`
      <p class="lintje-trend"><span
          class="lintje-trend__glyph lintje-trend__glyph--${tone}"
          aria-hidden="true"
          >${GLYPH[direction]}</span
        ><span class="lintje-trend__text">${
          // The glyph shows the direction; whether that is good is a word, the colour confirms it.
          tone === 'neutral'
            ? nothing
            : html`<span class="lintje-trend__verdict"
                  >${tone === 'good' ? 'Gunstig' : 'Ongunstig'}</span
                ><span class="visually-hidden">: </span>`
        }${sentence}</span></p>
      ${
        withDetail && this.detail
          ? html`<p class="lintje-trend__detail">${this.detail}</p>`
          : nothing
      }
    `
  }

  /** The comparison figures of `primary` always form a row. */
  private itemList(
    list: KpiItem[],
    secondary: boolean,
    divided: boolean,
    offset: number,
  ): TemplateResult {
    const loading = this.state === 'loading'
    return html`<div class="lintje-kpi__figures">
      <div
        class=${classMap({
          'lintje-kpi__items': true,
          [`lintje-kpi__items--${secondary ? 'row' : this.layout}`]: true,
          'lintje-kpi__items--divided': divided,
        })}
      >
        ${list.map(
          (item, i) => html`
            ${
              i > 0 && divided
                ? html`<span class="lintje-kpi__divider" aria-hidden="true"></span>`
                : nothing
            }
            <div
              class=${classMap({
                'lintje-kpi__item': true,
                'lintje-kpi__item--comparison': !secondary && i > 0,
              })}
            >
              ${
                loading
                  ? html`<lintje-skeleton
                    height=${secondary ? 20 : 34}
                    width="70%"
                  ></lintje-skeleton>`
                  : this.figure(offset + i, item, secondary)
              }
              ${item.period ? html`<p class="lintje-kpi__period">${item.period}</p>` : nothing}
            </div>
          `,
        )}
      </div>
    </div>`
  }

  private figure(index: number, item: Figure, secondary = false): TemplateResult {
    const ready = this.state === 'ready'
    const counting = this.counting[index] ?? null
    const primaryPeriod = this.emphasis === 'primary' && index === 0 ? item.period : undefined
    // Never a zero, nor a unit without its figure (rule 15).
    const missing = item.value == null || item.value === ''
    const tail = [ready && !missing ? item.suffix : undefined, primaryPeriod]
      .filter(Boolean)
      .join(' · ')
    return html`<p class=${secondary ? 'lintje-kpi__secondary-value' : 'lintje-kpi__value'}>
      ${
        !ready
          ? '—'
          : missing
            ? html`<span aria-hidden="true">—</span><span class="visually-hidden">geen gegevens</span>`
            : counting == null
              ? item.value
              : // The final value stays readable for screen readers; the counting copy lies over it.
                html`<span class="lintje-kpi__count">
              <span class="lintje-kpi__count-final">${item.value}</span>
              <span class="lintje-kpi__count-live" aria-hidden="true">${counting}</span>
            </span>`
      }${tail ? html`<span class="lintje-kpi__suffix">${tail}</span>` : nothing}
    </p>`
  }
}

/** What a state says, as its line shows it: `null` for a ready KPI. */
export function kpiStateWords(state: ContentStateKind, message?: string): string | null {
  if (state === 'loading') return LOADING_TEXT
  if (state === 'empty') return message ?? EMPTY_TEXT
  if (state === 'error') return message ?? ERROR_TEXT
  return null
}

define('lintje-kpi', LintjeKpi)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-kpi': LintjeKpi
  }
}
