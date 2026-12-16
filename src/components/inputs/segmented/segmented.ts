/**
 * `<lintje-segmented>` — one row of options, the chosen one marked; a row wider than its room
 * stands as a column.
 *
 * An option can carry an icon before its label and a second line under it (`sub`, with a status
 * dot from `tone`). Where every option has an icon, a row that does not fit first drops its
 * labels, each then the tooltip of its icon; `icon-only` draws it so at every width.
 *
 * In a filter bar it is `hide-label`, `single-line` and nameless: the bar decides what to commit.
 *
 * Events: `lintje-change` `{ value: string }`, `lintje-values-change` `{ [name]: value }` (with a
 * `name`), `lintje-reset` (the reset link was pressed).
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
import { shadowCss } from '../../../core/styles'
import { iconStyles, renderIcon } from '../../../icons/render'
import '../../feedback/badge/badge'
import { renderStatusDot, statusDotStyles } from '../../feedback/status-dot/status-dot'
import { FrameResizeObserver } from '../../shared/frame-resize-observer'
import { MISSING_CHOICE, LintjeInputElement } from '../shared/input'
import { LiveMessage } from '../../shared/live-message'
import { nameTip } from '../../shared/name-tip'
import type { LintjeTooltip } from '../../overlays/tooltip/tooltip'
import inputCss from '../shared/input.css?inline'
import segmentedCss from './segmented.css?inline'
import type { FilterOption } from '../../../types'

/** The chosen option's `description`, in a box under the options: what that choice does. */
const DESCRIPTION_ID = 'lintje-segmented-description'

export class LintjeSegmented extends LintjeInputElement {
  protected override get missingText(): string {
    return MISSING_CHOICE
  }

  static override styles = [
    iconStyles,
    statusDotStyles,
    shadowCss(inputCss),
    shadowCss(segmentedCss),
  ]

  static override properties: PropertyDeclarations = {
    value: { type: String },
    bold: { type: Boolean },
    stacked: { type: Boolean, reflect: true },
    iconOnly: { type: Boolean, attribute: 'icon-only' },
    singleLine: { type: Boolean, attribute: 'single-line' },
    options: { attribute: false },
  }

  /** Value of the selected segment. */
  value: string = ''
  /**
   * @deprecated Draws nothing: a value off its default carries the label's accent and the dot.
   * Accepted until 1.0.0.
   */
  bold: boolean = false
  /** Spreads the options evenly across the full width and uses touch height. */
  stacked: boolean = false
  /** Only the icon of every option, its label as the tooltip; an option without an icon keeps its label. */
  iconOnly: boolean = false
  /** No second line under the options, where the control stands in a row of one height. */
  singleLine: boolean = false
  /** Segments in display order, each with a value and label. */
  declare options?: FilterOption[]
  /** How the options stand, set by the measurement: `is-icons` or `is-column` on the frame. */
  #form: 'row' | 'icons' | 'column' = 'row'
  /** The row's own width, measured while it is a row: the other forms turn back once that fits. */
  #rowWidth = 0
  /** Every option draws an icon and no second line: a row that does not fit can drop its labels. */
  #shrinks = false
  #observer = new FrameResizeObserver(() => this.#fit())
  readonly #live = new LiveMessage(this)

  override connectedCallback(): void {
    super.connectedCallback()
    this.#observer.observe(this)
  }

  override disconnectedCallback(): void {
    this.#observer.disconnect()
    super.disconnectedCallback()
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed)
    // Other options make another row: it is measured again as a row.
    if (changed.has('options') || changed.has('iconOnly') || changed.has('singleLine')) {
      this.#setForm('row')
    }
    this.#nameIcons()
    this.#fit()
  }

  // The frame is clamped to its room (the host, or a settings row's control cell), so the
  // room is its own width and the row's width is what it holds. WebKit rounds `scrollWidth`
  // up where it rounds `clientWidth` off, so zoomed, a row that fits measures a pixel wider
  // than its frame; without the pixel of slack it turns column, fits, turns row, and so on
  // without end, until Safari kills the page.
  #fit(): void {
    const frame = this.renderRoot.querySelector<HTMLElement>('.lintje-segmented')
    if (!frame || !frame.clientWidth) return
    // Without its labels it is measured as the row it would be, with them.
    if (this.#form === 'icons') frame.classList.remove('is-icons')
    if (this.#form !== 'column') this.#rowWidth = frame.scrollWidth
    if (this.#rowWidth <= frame.clientWidth + 1) return this.#setForm('row')
    if (!this.#shrinks) return this.#setForm('column')
    frame.classList.remove('is-column')
    frame.classList.add('is-icons')
    this.#setForm(frame.scrollWidth <= frame.clientWidth + 1 ? 'icons' : 'column')
  }

  // Straight onto the frame: a reactive property set after a render would draw it twice.
  #setForm(form: 'row' | 'icons' | 'column'): void {
    this.#form = form
    const frame = this.renderRoot.querySelector('.lintje-segmented')
    frame?.classList.toggle('is-column', form === 'column')
    frame?.classList.toggle('is-icons', form === 'icons')
    this.#nameIcons()
  }

  get #bare(): boolean {
    return this.iconOnly || this.#form === 'icons'
  }

  // An option that shows only its icon says its label in Lintje's tooltip, as an icon button does.
  // The form is set by the measurement, after the render: the tips follow it straight away.
  #nameIcons(): void {
    for (const tip of this.renderRoot.querySelectorAll<LintjeTooltip>('.lintje-segmented__tip')) {
      const option = tip.querySelector<HTMLElement>('.lintje-segmented__option.has-icon')
      tip.text = this.#bare && option ? (option.dataset.label ?? '') : ''
    }
  }

  // The description changes under the options, away from the focus: a reader's own choice says
  // it, a value the host sets does not.
  private choose(value: string): void {
    this.value = value
    this.commit(value)
    const description = this.options?.find((option) => option.value === value)?.description
    if (description) this.#live.say(description)
    else this.#live.clear()
  }

  // The second line: its words, after a status dot where the option has a tone.
  private renderSub(option: FilterOption): TemplateResult | typeof nothing {
    if (!option.sub) return nothing
    return html`<span class="lintje-segmented__sub"
      >${option.tone ? renderStatusDot({ tone: option.tone, label: option.sub, size: 8 }) : option.sub}</span
    >`
  }

  protected override render(): TemplateResult {
    const chosen = (this.options ?? []).find((option) => option.value === this.value)
    const description = chosen?.description
    const options = this.options ?? []
    const bare = this.#bare
    const lines = !this.singleLine && !this.iconOnly && options.some((option) => option.sub)
    const glyphs = options.map((option) => renderIcon(option.icon, { size: 20 }))
    this.#shrinks = !lines && !this.iconOnly && glyphs.length > 0 && !glyphs.includes(nothing)
    const describedBy = [
      description ? DESCRIPTION_ID : '',
      this.describedBy === nothing ? '' : this.describedBy,
    ]
      .filter(Boolean)
      .join(' ')
    return html`<div class="lintje-field">
      ${this.renderLabel()}
      ${this.renderMessages()}
      <div
        class=${classMap({
          'lintje-segmented': true,
          'lintje-segmented--lines': lines,
          'lintje-segmented--icons': this.iconOnly,
          'is-error': Boolean(this.error),
        })}
        role="group"
        aria-labelledby=${this.labelId}
        aria-describedby=${describedBy || nothing}
        aria-invalid=${this.error ? 'true' : nothing}
      >
        ${options.map((option, index) => {
          const main = html`${glyphs[index]}<span
              class="lintje-segmented__label bold-room"
              data-text=${option.label}
              >${option.label}</span
            >${
              option.count === undefined
                ? nothing
                : html`<lintje-badge variant="count">${option.count ?? ''}</lintje-badge>`
            }`
          const icon = glyphs[index] !== nothing
          return nameTip(
            bare && icon ? option.label : '',
            html`<button
            type="button"
            class=${classMap({
              'lintje-segmented__option': true,
              'has-icon': icon,
              'is-pressed': option.value === this.value,
            })}
            data-label=${option.label}
            aria-pressed=${option.value === this.value}
            ?disabled=${this.isDisabled}
            @click=${() => this.choose(option.value)}
          >
            ${
              lines
                ? html`<span class="lintje-segmented__lines"
                    ><span class="lintje-segmented__main">${main}</span>${this.renderSub(option)}</span
                  >`
                : main
            }
          </button>`,
            { className: 'lintje-segmented__tip' },
          )
        })}
      </div>
      ${
        description
          ? html`<p class="lintje-segmented__description" id=${DESCRIPTION_ID}>${description}</p>`
          : nothing
      }
      ${this.renderFoot()}
      <span class="visually-hidden" role="status">${this.#live.text}</span>
    </div>`
  }
}

define('lintje-segmented', LintjeSegmented)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-segmented': LintjeSegmented
  }
}
