/**
 * `<lintje-tooltip>` — one short sentence about the element it wraps.
 *
 * It shows 300 ms after the pointer rests and at once on keyboard focus; Escape anywhere hides it.
 * Never the only place for something the reader must know. The text becomes the wrapped element's
 * description.
 */
import {
  html,
  nothing,
  type PropertyDeclarations,
  type PropertyValues,
  type TemplateResult,
} from 'lit'
import { LintjeElement, define } from '../../../core/element'
import { shadowCss } from '../../../core/styles'
import { place, samePlace, stand, viewport, type Place } from '../../shared/place'
import tooltipCss from './tooltip.css?inline'
import bubbleCss from '../../shared/tooltip-bubble.css?inline'
import { answerEscape, isFreshEscape } from '../../../core/escape'

export const TOOLTIP_DELAY = 300
/** How long the bubble waits after the pointer leaves: time to cross the gap onto it. */
export const TOOLTIP_LINGER = 150

export class LintjeTooltip extends LintjeElement {
  static override styles = [shadowCss(tooltipCss), shadowCss(bubbleCss)]

  static override properties: PropertyDeclarations = {
    text: { type: String },
    noDescribe: { type: Boolean, attribute: 'no-describe' },
    placement: { type: String },
    open: { state: true },
  }

  /** Tooltip text; an empty string keeps the tip from opening. */
  text: string = ''
  /** The text is already the element's accessible name: it is not given as its description too. */
  noDescribe: boolean = false
  /** Above the element, or `left` of it, level with it: for a column of buttons along an edge. */
  placement: 'top' | 'left' = 'top'
  open: boolean = false
  /** Where the bubble stands, written onto it; `null` for a bubble not yet placed. */
  #spot: Place | null = null
  /** The control the bubble stands under instead of over its element; see `showUnder`. */
  #under: Element | null = null

  private timer: ReturnType<typeof setTimeout> | undefined
  private reflowFrame: number = 0
  /** The description this tooltip gave a `description` property, so it takes back only its own. */
  #described = ''

  private get target(): Element | null {
    return this.firstElementChild
  }

  // For Lintje's own elements, so without JSDoc: the reference would offer it to a host. Opens at
  // once under `control`, the field that has the keyboard's focus for an element inside it: over
  // that element the bubble would cover the field's label.
  showUnder(control: Element): void {
    clearTimeout(this.timer)
    if (!this.text) return
    this.#under = control
    this.open = true
    this.measure()
  }

  private show(delay: number): void {
    clearTimeout(this.timer)
    if (!this.text) return
    if (!delay) {
      this.open = true
      return
    }
    this.timer = setTimeout(() => (this.open = true), delay)
  }

  hide(): void {
    clearTimeout(this.timer)
    this.open = false
  }

  /** The bubble stands in the shadow root, so the pointer on it is still inside the host. */
  private readonly onPointerEnter = (): void => {
    if (this.open) clearTimeout(this.timer)
    else this.show(TOOLTIP_DELAY)
  }
  private readonly onPointerLeave = (): void => {
    clearTimeout(this.timer)
    if (this.open) this.timer = setTimeout(() => (this.open = false), TOOLTIP_LINGER)
  }
  private readonly onFocusIn = (): void => this.show(0)
  private readonly onFocusOut = (): void => this.hide()
  /**
   * On the window, in capture: a tooltip opened by the pointer is dismissed wherever the focus is,
   * and it hears Escape before any other layer, which then sees it answered and stays open.
   */
  private readonly onKeydown = (event: KeyboardEvent): void => {
    if (!isFreshEscape(event) || !this.open) return
    // A name tip (`nameTip`) stands where a `title` stood, which never took an Escape: the
    // layer its control stands in closes on the same press.
    if (!this.classList.contains('lintje-name-tip')) answerEscape(event)
    this.hide()
  }
  /** Fixed to the viewport, so it is placed again when what holds its element scrolls. */
  private readonly onReflow = (): void => {
    if (!this.open || this.reflowFrame) return
    this.reflowFrame = requestAnimationFrame(() => {
      this.reflowFrame = 0
      this.measure()
    })
  }

  override connectedCallback(): void {
    super.connectedCallback()
    this.addEventListener('mouseenter', this.onPointerEnter)
    this.addEventListener('mouseleave', this.onPointerLeave)
    this.addEventListener('focusin', this.onFocusIn)
    this.addEventListener('focusout', this.onFocusOut)
    window.addEventListener('keydown', this.onKeydown, true)
    window.addEventListener('scroll', this.onReflow, { capture: true, passive: true })
    window.addEventListener('resize', this.onReflow)
    // Its slot exists at once: until then the wrapped control is not drawn, and a host that
    // focuses it in the same update would lose the focus to `body`.
    if (!this.hasUpdated) this.performUpdate()
  }

  override disconnectedCallback(): void {
    this.removeEventListener('mouseenter', this.onPointerEnter)
    this.removeEventListener('mouseleave', this.onPointerLeave)
    this.removeEventListener('focusin', this.onFocusIn)
    this.removeEventListener('focusout', this.onFocusOut)
    window.removeEventListener('keydown', this.onKeydown, true)
    window.removeEventListener('scroll', this.onReflow, { capture: true })
    window.removeEventListener('resize', this.onReflow)
    if (this.reflowFrame) cancelAnimationFrame(this.reflowFrame)
    this.reflowFrame = 0
    // Firefox sends no `focusout` for a control that leaves the page: moved, the bubble would stay.
    this.hide()
    super.disconnectedCallback()
  }

  private measure(): void {
    const target = this.#under ?? this.target
    const bubble = this.renderRoot.querySelector<HTMLElement>('.lintje-tooltip')
    if (!target || !bubble) return
    const rect = target.getBoundingClientRect()
    const over = this.placement === 'left' ? 'left-center' : 'top-center'
    const side = this.#under ? 'bottom-start' : over
    // A new bubble first stands at its element, so it takes the size it will have there.
    if (!this.#spot) stand(bubble, place(rect, { width: 0, height: 0 }, viewport(), side, 8))
    const box = { width: bubble.offsetWidth, height: bubble.offsetHeight }
    const next = place(rect, box, viewport(), side, 8)
    if (samePlace(this.#spot, next)) return
    stand(bubble, next)
    this.#spot = next
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed)
    if (changed.has('text') || changed.has('noDescribe')) this.describe()
    // An open bubble never stands empty: a text taken away shuts it.
    if (changed.has('text') && !this.text) this.hide()
  }

  // Placed after the render, before the paint: the bubble exists only now. A closed one leaves
  // the DOM, so the next opens unplaced.
  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed)
    if (this.open) this.measure()
    else this.#spot = this.#under = null
  }

  /**
   * An id cannot cross a shadow root, so the description goes on the element as text. An element
   * with a `description` property (`lintje-button`, `lintje-icon-button`) is a host around its
   * control: the property carries it to that control, where a screen reader reads it.
   */
  private describe(): void {
    const target = this.target
    if (!target) return
    const name = target.localName
    if (name.includes('-') && !customElements.get(name)) {
      void customElements.whenDefined(name).then(() => this.describe())
    }
    const text = this.noDescribe ? '' : this.text
    if ('description' in target) {
      target.removeAttribute('aria-description')
      const host = target as Element & { description?: string }
      if (text) host.description = text
      else if (host.description === this.#described) host.description = undefined
    } else if (text) target.setAttribute('aria-description', text)
    // Takes back only its own: a control can carry a description of its own (`no-describe`).
    else if (this.#described && target.getAttribute('aria-description') === this.#described) {
      target.removeAttribute('aria-description')
    }
    this.#described = text
  }

  protected override render(): TemplateResult {
    // With `no-describe` the control says the text itself: the bubble is for the eye, and adds no
    // role to a list that allows only its own, as a tablist does.
    const bubble = html`<span
      class="lintje-tooltip"
      role=${this.noDescribe ? nothing : 'tooltip'}
      aria-hidden=${this.noDescribe ? 'true' : nothing}
      >${this.text}</span
    >`
    return html`<slot @slotchange=${this.describe}></slot>${this.open ? bubble : nothing}`
  }
}

define('lintje-tooltip', LintjeTooltip)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-tooltip': LintjeTooltip
  }
}
