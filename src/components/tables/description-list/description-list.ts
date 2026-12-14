/**
 * `<lintje-description-list>` — label-value pairs for a detail or a review screen, a real `<dl>`.
 *
 * A missing value (`null`, `undefined` or `''`) is a muted dash, never 0. A plain click on a link
 * is cancelled and sent as `lintje-navigate`. The facts of one thing side by side are
 * `<lintje-cells>`.
 *
 * Events: `lintje-navigate` `{ href }`.
 */
import { html, nothing, type PropertyDeclarations, type TemplateResult } from 'lit'
import { classMap } from 'lit/directives/class-map.js'
import { define } from '../../../core/element'
import { LintjeGridItemElement, spanStyles } from '../../shared/grid-item-element'
import { shadowCss } from '../../../core/styles'
import tagCss from '../shared/tag.css?inline'
import descriptionListCss from './description-list.css?inline'
import { isPlainClick } from '../../../core/links'
import { TONE_WORD, type Tone } from '../../shared/tone'
import { iconStyles } from '../../../icons/render'
import { toneMark } from '../shared/tone-mark'
import { badgeStyles, renderBadge } from '../../feedback/badge/badge'
import { statusDotStyles } from '../../feedback/status-dot/status-dot'
import '../../content/key/key'

/** A link on the right of the value, for changing it ("Locatie wijzigen" as accessible name). */
export interface DescriptionAction {
  href: string
  /** The link's word; "Wijzigen" without it. */
  label?: string
}

export interface DescriptionItem {
  label: string
  /** Text the host formatted. Missing is a dash, never 0. */
  value?: string | number | null
  /** Makes the value a link. */
  href?: string
  action?: DescriptionAction
  /** The value as separate tags (word lists, people); `value` is then left out. */
  tags?: string[]
  /** The value as keyboard keys, one `lintje-key` each (`keyLabels()`); `value` is then left out. */
  keys?: string[]
  /**
   * `changed`: differs from the default, and says "Aangepast". A shared tone draws its glyph, or
   * the status dot where it has none (busy, live, neutral, subtle), with its word read before the
   * value; the rest of the words are the host's (in the value or its slot).
   */
  tone?: DescriptionTone
  /**
   * The name of a slot drawn under the value, for what a string cannot say (a person). Without a
   * value it stands where the value would.
   */
  slot?: string
}

export type DescriptionTone = 'changed' | Tone
export type DescriptionListLayout = 'row' | 'column'

export class LintjeDescriptionList extends LintjeGridItemElement {
  static override styles = [
    iconStyles,
    badgeStyles,
    statusDotStyles,
    spanStyles,
    shadowCss(tagCss),
    shadowCss(descriptionListCss),
  ]

  static override properties: PropertyDeclarations = {
    items: { attribute: false },
    layout: { type: String, reflect: true },
  }

  /** Term and description items, in display order. */
  items: DescriptionItem[] = []
  /** `column` keeps the label above the value at every width; `row` only below 768 px. */
  layout: DescriptionListLayout = 'row'

  private follow(event: MouseEvent, href: string): void {
    if (isPlainClick(event)) this.followLink(href, event)
  }

  private slotOnly(item: DescriptionItem): boolean {
    const missing = item.value === null || item.value === undefined || item.value === ''
    return Boolean(item.slot) && missing && !item.tags && !item.keys && !item.tone
  }

  private value(item: DescriptionItem): TemplateResult {
    if (item.keys) {
      return item.keys.length
        ? // The space keeps "Ctrl S" two words for a screen reader; the flex gap draws it.
          html`<span class="lintje-description-list__keys"
            >${item.keys.map((key, i) => html`${i ? ' ' : ''}<lintje-key key=${key}></lintje-key>`)}</span
          >`
        : html`<span class="lintje-description-list__missing">Geen</span>`
    }
    if (item.tags) {
      return item.tags.length
        ? html`<ul class="lintje-tags" role="list">
            ${item.tags.map((tag) => html`<li class="lintje-tags__tag">${tag}</li>`)}
          </ul>`
        : html`<span class="lintje-description-list__missing">Geen</span>`
    }
    const missing = item.value === null || item.value === undefined || item.value === ''
    if (missing) {
      return html`<span class="lintje-description-list__missing"
        ><span aria-hidden="true">—</span><span class="visually-hidden">geen waarde</span></span
      >`
    }
    if (item.href) {
      const href = item.href
      return html`<a
        class="lintje-description-list__link"
        href=${href}
        @click=${(event: MouseEvent) => this.follow(event, href)}
        >${item.value}</a
      >`
    }
    return html`<span>${item.value}</span>`
  }

  private action(item: DescriptionItem): TemplateResult | typeof nothing {
    if (!item.action) return nothing
    const { href } = item.action
    const word = item.action.label ?? 'Wijzigen'
    return html`<a
      class="lintje-description-list__action"
      href=${href}
      aria-label=${`${item.label} ${word.toLowerCase()}`}
      @click=${(event: MouseEvent) => this.follow(event, href)}
      >${word}</a
    >`
  }

  private renderItem(item: DescriptionItem): TemplateResult {
    const tone = item.tone
    // The glyph is hidden; its word is read before the value, once, also while the icon loads.
    const shared = tone && tone !== 'changed' ? tone : undefined
    return html`<div
      class=${classMap({
        'lintje-description-list__row': true,
        [`lintje-description-list__row--${tone}`]: Boolean(tone),
      })}
    >
      <dt class="lintje-description-list__label">${item.label}</dt>
      <dd class="lintje-description-list__value">
        ${
          // A slot that says it all stands where the value would, not after an empty one.
          this.slotOnly(item)
            ? nothing
            : html`<span class="lintje-description-list__main">
                ${
                  shared
                    ? html`${toneMark(shared)}<span class="visually-hidden"
                        >${TONE_WORD[shared]}</span
                      >`
                    : nothing
                }
                ${this.value(item)}
                ${
                  tone === 'changed'
                    ? renderBadge({
                        value: 'Aangepast',
                        tone: 'neutral',
                        className: 'lintje-description-list__changed',
                      })
                    : nothing
                }
              </span>`
        }
        ${item.slot ? html`<slot name=${item.slot}></slot>` : nothing}
        ${this.action(item)}
      </dd>
    </div>`
  }

  protected override render(): TemplateResult {
    const classes = classMap({
      'lintje-description-list': true,
      'lintje-description-list--column': this.layout === 'column',
    })
    return html`<dl class=${classes}>${this.items.map((item) => this.renderItem(item))}</dl>`
  }
}

define('lintje-description-list', LintjeDescriptionList)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-description-list': LintjeDescriptionList
  }
}
