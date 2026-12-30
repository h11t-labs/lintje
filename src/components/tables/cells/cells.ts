/**
 * `<lintje-cells>` — the facts of one thing side by side, each a field with its label above its
 * value and a narrow seam between them: how a running recording is doing, the facts of a case
 * under its title, what is about to happen, a device in a list.
 *
 * With `columns` the cells stand in an aligned grid, two below 30 rem; without, each takes its
 * own width, the row wraps and each line fills out. A tone fills its field and sets a glyph
 * before the value. On a wash (`surface`) the fields take the surface and the wash is the seam.
 * A missing value is a muted dash, never 0. A cell marked `live` says a change of its value; the
 * rest change too often, or too little, to be said. A plain click on a link is cancelled and sent
 * as `lintje-navigate`.
 *
 * Events: `lintje-navigate` `{ href }`.
 */
import {
  html,
  nothing,
  type PropertyDeclarations,
  type PropertyValues,
  type TemplateResult,
} from 'lit'
import { classMap } from 'lit/directives/class-map.js'
import { define } from '../../../core/element'
import { LintjeGridItemElement, spanStyles } from '../../shared/grid-item-element'
import { shadowCss } from '../../../core/styles'
import { isPlainClick } from '../../../core/links'
import { styleProps } from '../../../core/style-props'
import { TONE_WORD, type Tone } from '../../shared/tone'
import { iconStyles, renderIcon } from '../../../icons/render'
import { toneMark } from '../shared/tone-mark'
import { badgeStyles, renderBadge } from '../../feedback/badge/badge'
import { levelWord, litSteps } from '../../feedback/level-meter/level-meter'
import { statusDotStyles } from '../../feedback/status-dot/status-dot'
import '../../feedback/level-meter/level-meter'
import '../../content/key/key'
import { LiveMessage } from '../../shared/live-message'
import tagCss from '../shared/tag.css?inline'
import cellsCss from './cells.css?inline'

/** A link beside the value, for changing it ("Behandelaar wijzigen" as accessible name). */
export interface CellAction {
  href: string
  /** The link's word; "Wijzigen" without it. */
  label?: string
}

/** A measure drawn before the value: the level meter, in steps when `steps` is given. */
export interface CellMeter {
  /** 0 to 1; `null` before it is measured. */
  level: number | null
  /** Rising steps instead of the voice shape; the level lights its share. */
  steps?: number
  /** The colour of what is lit; the accent without. */
  tone?: Tone
}

export type CellTone = 'changed' | Tone

/** How many columns a `fill` cell spans: the rest of its row, at the grid's columns and at two. */
interface Fill {
  wide: number
  narrow: number
}

/**
 * Walks the items as the grid places them, at `columns` and at the two of a narrow container,
 * so a `fill` cell knows how much of its row is left; a wide cell on a narrow grid is a row.
 */
export function fillSpans(items: CellItem[], columns: number): (Fill | undefined)[] {
  const place = (width: number): number[] => {
    let cursor = 0
    return items.map((item) => {
      const size = item.span === 2 ? Math.min(2, width) : 1
      if (item.span === 'fill') {
        const span = width - cursor
        cursor = 0
        return span
      }
      if (cursor + size > width) cursor = 0
      cursor = (cursor + size) % width
      return size
    })
  }
  const wide = place(columns)
  const narrow = place(2)
  return items.map((item, i) =>
    item.span === 'fill' ? { wide: wide[i]!, narrow: narrow[i]! } : undefined,
  )
}

/** Which one-column cells stand alone on their row of two: they take it whole, so no gap does. */
export function aloneOfTwo(items: CellItem[]): boolean[] {
  let half = false
  return items.map((item, i) => {
    if (item.span === 2 || item.span === 'fill') {
      half = false
      return false
    }
    half = !half
    if (!half) return false
    const next = items[i + 1]
    const alone = !next || next.span === 2
    if (alone) half = false
    return alone
  })
}

export interface CellItem {
  label: string
  /** An icon by the label, by file name. */
  icon?: string
  /** Text the host formatted; with a meter, its word. Missing is a dash, never 0. */
  value?: string | number | null
  /** A muted detail after the value ("3 seconden achter"). */
  detail?: string
  /** The one figure a reader looks at, as large as a key figure on a phone. */
  large?: boolean
  /** Makes the value a link. */
  href?: string
  action?: CellAction
  /** The value as separate tags (word lists, people); `value` is then left out. */
  tags?: string[]
  /** The value as keyboard keys, one `lintje-key` each (`keyLabels()`); `value` is then left out. */
  keys?: string[]
  /**
   * `changed`: differs from the default, and says "Aangepast". A shared tone draws its glyph, or
   * the status dot where it has none (busy, live, neutral, subtle), with its word read before the
   * value; the rest of the words are the host's.
   */
  tone?: CellTone
  meter?: CellMeter
  /** Two columns of the grid instead of one, or `fill`: the rest of its row. */
  span?: 1 | 2 | 'fill'
  /** The name of a slot drawn under the value, for what a string cannot say (a person, a button). */
  slot?: string
  /**
   * A change of the value between two values is said ("Verbinding: Zwak"), found by its label;
   * the first draw and a value that comes or goes stay silent.
   */
  live?: boolean
}

const isMissing = (value: CellItem['value']): boolean =>
  value === null || value === undefined || value === ''

export class LintjeCells extends LintjeGridItemElement {
  static override styles = [
    iconStyles,
    badgeStyles,
    statusDotStyles,
    spanStyles,
    shadowCss(tagCss),
    shadowCss(cellsCss),
  ]

  static override properties: PropertyDeclarations = {
    items: { attribute: false },
    columns: { type: Number, reflect: true },
    surface: { type: Boolean, reflect: true },
  }

  /** Cells in reading order, with their contents and layout options. */
  items: CellItem[] = []
  /** An aligned grid of this many cells side by side where there is room; without, a free row. */
  declare columns?: number
  /** The fields take the surface, for a wash such as the hero's. */
  surface: boolean = false
  readonly #live = new LiveMessage(this)

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed)
    const before = changed.get('items') as CellItem[] | undefined
    if (!before) return
    const said = this.items
      .filter((item) => {
        if (!item.live || isMissing(item.value)) return false
        const was = before.find((old) => old.label === item.label)?.value
        return !isMissing(was) && String(was) !== String(item.value)
      })
      .map((item) => `${item.label}: ${item.value}`)
    if (said.length) this.#live.say(said.join('. '))
  }

  private follow(event: MouseEvent, href: string): void {
    if (isPlainClick(event)) this.followLink(href, event)
  }

  private value(item: CellItem): TemplateResult | typeof nothing {
    if (item.keys) {
      return item.keys.length
        ? // The space keeps "Ctrl S" two words for a screen reader; the flex gap draws it.
          html`<span class="lintje-cells__keys"
            >${item.keys.map((key, i) => html`${i ? ' ' : ''}<lintje-key key=${key}></lintje-key>`)}</span
          >`
        : html`<span class="lintje-cells__missing">Geen</span>`
    }
    if (item.tags) {
      return item.tags.length
        ? html`<ul class="lintje-tags" role="list">
            ${item.tags.map((tag) => html`<li class="lintje-tags__tag">${tag}</li>`)}
          </ul>`
        : html`<span class="lintje-cells__missing">Geen</span>`
    }
    const missing = isMissing(item.value)
    // A cell whose slot or measured meter says it all has no value of its own, and no dash either.
    if (missing && (item.slot || item.meter?.level != null)) return nothing
    if (missing) {
      return html`<span class="lintje-cells__missing"
        ><span aria-hidden="true">—</span><span class="visually-hidden">geen waarde</span></span
      >`
    }
    if (item.href) {
      const href = item.href
      return html`<a
        class="lintje-cells__link"
        href=${href}
        @click=${(event: MouseEvent) => this.follow(event, href)}
        >${item.value}</a
      >`
    }
    return html`<span>${item.value}</span>`
  }

  // The meter is hidden from the screen reader: the cell's words carry it, with its count after.
  private meter(meter: CellMeter): TemplateResult {
    return html`<lintje-level-meter
      class="lintje-cells__meter"
      aria-hidden="true"
      .level=${meter.level}
      .steps=${meter.steps}
      .tone=${meter.tone}
      no-words
    ></lintje-level-meter>`
  }

  // A voice meter without the host's word still says one, so the cell is never just its label.
  private count(item: CellItem): TemplateResult | typeof nothing {
    const meter = item.meter
    if (!meter || meter.level == null) return nothing
    if (!meter.steps) {
      return isMissing(item.value)
        ? html`<span class="visually-hidden">${levelWord(meter.level)}</span>`
        : nothing
    }
    return html`<span class="visually-hidden"
      >, ${litSteps(meter.level, meter.steps)} van ${meter.steps}</span
    >`
  }

  private action(item: CellItem): TemplateResult | typeof nothing {
    if (!item.action) return nothing
    const { href } = item.action
    const word = item.action.label ?? 'Wijzigen'
    return html`<a
      class="lintje-cells__action"
      href=${href}
      aria-label=${`${item.label} ${word.toLowerCase()}`}
      @click=${(event: MouseEvent) => this.follow(event, href)}
      >${word}</a
    >`
  }

  private renderCell(item: CellItem, fill: Fill | undefined, alone = false): TemplateResult {
    const tone = item.tone
    // The glyph is hidden; its word is read before the value, once, also while the icon loads.
    const shared = tone && tone !== 'changed' ? tone : undefined
    return html`<div
      class=${classMap({
        'lintje-cells__cell': true,
        'is-wide': item.span === 2,
        'is-fill': Boolean(fill),
        'is-alone': alone,
        'is-large': Boolean(item.large),
        [`lintje-cells__cell--${tone}`]: Boolean(tone),
      })}
      ${styleProps(
        fill
          ? { '--lintje-fill': String(fill.wide), '--lintje-fill-narrow': String(fill.narrow) }
          : {},
      )}
    >
      <dt class="lintje-cells__label"
        >${item.icon ? renderIcon(item.icon, { size: 16 }) : nothing}${item.label}</dt
      >
      <dd class="lintje-cells__value">
        ${
          shared
            ? html`<span class="lintje-cells__main"
                >${toneMark(shared)}<span class="visually-hidden">${TONE_WORD[shared]}</span>
                ${item.meter ? this.meter(item.meter) : nothing}
                ${this.value(item)}${this.count(item)}</span
              >`
            : html`${item.meter ? this.meter(item.meter) : nothing}
              ${this.value(item)}${this.count(item)}`
        }
        ${item.detail ? html`<span class="lintje-cells__detail">${item.detail}</span>` : nothing}
        ${
          tone === 'changed'
            ? renderBadge({
                value: 'Aangepast',
                tone: 'neutral',
                className: 'lintje-cells__changed',
              })
            : nothing
        }
        ${this.action(item)}
        ${item.slot ? html`<div class="lintje-cells__extra"><slot name=${item.slot}></slot></div>` : nothing}
      </dd>
    </div>`
  }

  protected override render(): TemplateResult {
    const columns = this.columns && this.columns > 0 ? this.columns : 0
    const fills = columns ? fillSpans(this.items, columns) : []
    const alone = columns ? aloneOfTwo(this.items) : []
    return html`<dl
        class=${classMap({ 'lintje-cells': true, 'lintje-cells--grid': columns > 0 })}
        ${styleProps({ '--lintje-columns': columns ? String(columns) : null })}
      >
        ${this.items.map((item, i) => this.renderCell(item, fills[i], alone[i]))}
      </dl>
      <span class="visually-hidden" role="status">${this.#live.text}</span>`
  }
}

define('lintje-cells', LintjeCells)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-cells': LintjeCells
  }
}
