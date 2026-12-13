/**
 * `<lintje-toggletip>` — a small "i" button that shows a short explanation on a click.
 *
 * Escape closes it and stops there, so a modal or sheet around it stays open. The explanation is
 * fixed to the viewport, so a scrolling tile cannot cut it off.
 *
 * Events: `lintje-toggle` `{ open }`.
 */
import {
  html,
  nothing,
  type PropertyDeclarations,
  type PropertyValues,
  type TemplateResult,
} from 'lit'
import { classMap } from 'lit/directives/class-map.js'
import { LintjeElement, define } from '../../../core/element'
import { shadowCss } from '../../../core/styles'
import { iconStyles, renderIcon } from '../../../icons/render'
import { EDGE, place, samePlace, stand, viewport, type Place } from '../../shared/place'
import { ownsEscape } from '../../shared/focus-trap'
import { nameTip } from '../../shared/name-tip'
import { answerEscape, isFreshEscape, isTopLayer, setLayerOpen } from '../../../core/escape'
import { standsIn } from '../../../core/focus'
import iconButtonCss from '../../actions/icon-button/icon-button.css?inline'
import toggletipCss from './toggletip.css?inline'
import bandResetCss from '../../shared/band-reset.css?inline'
import { uniqueId } from '../../../core/id'

export type ToggletipPlacement = 'bottom-start' | 'bottom-end'

const GAP = 4

export class LintjeToggletip extends LintjeElement {
  static override styles = [
    iconStyles,
    shadowCss(iconButtonCss),
    shadowCss(bandResetCss),
    shadowCss(toggletipCss),
  ]

  static override properties: PropertyDeclarations = {
    label: { type: String },
    placement: { type: String, reflect: true },
    open: { type: Boolean, reflect: true },
  }

  /** The trigger's accessible name and tooltip. */
  label: string = 'Toelichting'
  /** Preferred alignment below the trigger: `bottom-start` (default) or `bottom-end`. */
  placement: ToggletipPlacement = 'bottom-start'
  /** Whether the tip is open; the element updates it and sends `lintje-toggle`. */
  open: boolean = false
  /** Where the explanation stands, written onto it; `null` while closed. */
  #spot: Place | null = null

  private readonly popoverId = uniqueId('lintje-toggletip')
  private reflowFrame: number = 0

  private get trigger(): HTMLButtonElement | null {
    return this.renderRoot.querySelector<HTMLButtonElement>('.lintje-toggletip__trigger')
  }

  private setOpen(open: boolean): void {
    if (this.open === open) return
    this.open = open
    this.emit('lintje-toggle', { open })
  }

  private readonly onOutsideClick = (event: MouseEvent): void => {
    if (this.open && !event.composedPath().includes(this)) this.setOpen(false)
  }

  /** Escape works with the focus anywhere: a mouse click in Safari leaves the trigger unfocused. */
  private readonly onEscape = (event: KeyboardEvent): void => {
    if (!this.open || !isFreshEscape(event) || !ownsEscape(this) || !isTopLayer(this)) return
    answerEscape(event)
    event.stopPropagation()
    const inside = event.composedPath().includes(this)
    this.setOpen(false)
    if (inside) this.trigger?.focus()
  }

  // Only a focus that lands elsewhere closes. A press on the bubble's text blurs to nothing, or
  // to a focusable box around the element, such as the shell's main region: neither is
  // elsewhere. A press outside closes in `onOutsideClick`.
  private readonly onFocusout = (event: FocusEvent): void => {
    const next = event.relatedTarget as Node | null
    if (!this.open || !next) return
    if (standsIn(next, this) || standsIn(this, next)) return
    this.setOpen(false)
  }

  private readonly onReflow = (): void => {
    if (!this.open || this.reflowFrame) return
    this.reflowFrame = requestAnimationFrame(() => {
      this.reflowFrame = 0
      this.measure()
    })
  }

  constructor() {
    super()
    this.addEventListener('focusout', this.onFocusout)
  }

  override connectedCallback(): void {
    super.connectedCallback()
    if (this.open) setLayerOpen(this, true)
    document.addEventListener('mousedown', this.onOutsideClick)
    document.addEventListener('keydown', this.onEscape, true)
    window.addEventListener('scroll', this.onReflow, { capture: true, passive: true })
    window.addEventListener('resize', this.onReflow)
  }

  override disconnectedCallback(): void {
    document.removeEventListener('mousedown', this.onOutsideClick)
    document.removeEventListener('keydown', this.onEscape, true)
    window.removeEventListener('scroll', this.onReflow, { capture: true })
    window.removeEventListener('resize', this.onReflow)
    if (this.reflowFrame) cancelAnimationFrame(this.reflowFrame)
    this.reflowFrame = 0
    super.disconnectedCallback()
  }

  private get panel(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>('.lintje-toggletip__popover')
  }

  private measure(): void {
    const trigger = this.trigger
    const popover = this.panel
    if (!trigger || !popover) return
    const box = { width: popover.offsetWidth, height: popover.offsetHeight }
    const next = place(trigger.getBoundingClientRect(), box, viewport(), this.placement, GAP)
    if (samePlace(this.#spot, next)) return
    stand(popover, next)
    this.#spot = next
  }

  // The box stays in the DOM when closed, so its place is taken off. Before the first
  // measurement it stands at the left edge, to take its natural width.
  protected override updated(changed: PropertyValues<this>): void {
    if (changed.has('open')) setLayerOpen(this, this.open)
    if (!changed.has('open') && !changed.has('placement')) return
    const popover = this.panel
    if (!this.open) {
      for (const side of ['top', 'bottom', 'left']) popover?.style.removeProperty(side)
      this.#spot = null
      return
    }
    if (popover && !this.#spot) stand(popover, { top: null, bottom: null, left: EDGE, space: 0 })
    this.measure()
  }

  protected override render(): TemplateResult {
    // Without a file for the glyph the label becomes the button's text.
    const glyph = renderIcon('functioneel-info', { size: 16 })
    const asText = glyph === nothing
    // A `<button>` in this root, not a `<lintje-icon-button>`: `aria-controls` cannot cross a
    // shadow boundary. The status region is always there: filling one that exists is announced.
    // The name tip steps aside while the toggletip shows, so the two never stand on one spot.
    return html`${nameTip(
      asText || this.open ? '' : this.label,
      html`<button
        type="button"
        class=${classMap({
          'lintje-icon-button': true,
          'lintje-icon-button--flat': true,
          'lintje-icon-button--text': asText,
          'lintje-toggletip__trigger': true,
        })}
        aria-label=${this.label}
        aria-expanded=${String(this.open)}
        aria-controls=${this.popoverId}
        @click=${() => this.setOpen(!this.open)}
      >
        ${asText ? html`<span class="lintje-icon-button__label">${this.label}</span>` : glyph}
      </button>`,
    )}
      <div
        id=${this.popoverId}
        class=${classMap({
          'lintje-toggletip__popover': true,
          'is-open': this.open,
          'visually-hidden': !this.open,
        })}
        role="status"
      >
        ${this.open ? html`<slot></slot>` : nothing}
      </div>`
  }
}

define('lintje-toggletip', LintjeToggletip)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-toggletip': LintjeToggletip
  }
}
