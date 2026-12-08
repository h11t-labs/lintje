/**
 * `<lintje-split-pane>` — two panels side by side, or one above the other, with a split the reader
 * moves.
 *
 * It moves without dragging too: a click on the strip lifts the split and the next click places
 * it; Escape or a click outside puts it back, a double click returns to 50/50. Below 768 px there
 * are never two panels side by side: a segmented control chooses which one shows. One above the
 * other fits a phone, and stays split.
 *
 * Events: `lintje-split-change` `{ value: number }` (the percentage), `lintje-pane-change`
 * `{ pane: 'start' | 'end' }`.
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
import { MediaController, MOBILE } from '../../../core/media'
import { styleProps } from '../../../core/style-props'
import { shadowCss } from '../../../core/styles'
import '../../inputs/segmented/segmented'
import splitPaneCss from './split-pane.css?inline'
import { answerEscape, isFreshEscape } from '../../../core/escape'

export type SplitPaneSide = 'start' | 'end'
export type SplitPaneOrientation = 'horizontal' | 'vertical'

export const SPLIT_STEP = 5
export const SPLIT_RESET = 50
/** How far, in px, a press may move and still be a click that lifts the split. */
const CLICK_SLOP = 3

export function clampSplit(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

/** The split at a pointer along the block's axis: `start` and `size` are its left and width, or its top and height. */
export function splitFromPointer(
  position: number,
  start: number,
  size: number,
  min: number,
  max: number,
): number {
  if (size <= 0) return clampSplit(SPLIT_RESET, min, max)
  return clampSplit(Math.round(((position - start) / size) * 100), min, max)
}

export function splitFromKey(
  key: string,
  value: number,
  min: number,
  max: number,
  orientation: SplitPaneOrientation = 'horizontal',
): number | null {
  const [less, more] =
    orientation === 'vertical' ? ['ArrowUp', 'ArrowDown'] : ['ArrowLeft', 'ArrowRight']
  if (key === less) return clampSplit(value - SPLIT_STEP, min, max)
  if (key === more) return clampSplit(value + SPLIT_STEP, min, max)
  if (key === 'Home') return min
  if (key === 'End') return max
  if (key === 'Enter') return clampSplit(SPLIT_RESET, min, max)
  return null
}

function readStored(key: string): number | null {
  try {
    const raw = localStorage.getItem(key)
    if (raw === null) return null
    const value = Number(raw)
    return Number.isFinite(value) ? value : null
  } catch {
    return null
  }
}

function writeStored(key: string, value: number): void {
  try {
    localStorage.setItem(key, String(value))
  } catch {
    // Storage blocked or full: the split still works, it is only not remembered.
  }
}

export class LintjeSplitPane extends LintjeElement {
  static override styles = shadowCss(splitPaneCss)

  static override properties: PropertyDeclarations = {
    value: { type: Number },
    min: { type: Number },
    max: { type: Number },
    storageKey: { type: String, attribute: 'storage-key' },
    startLabel: { type: String, attribute: 'start-label' },
    endLabel: { type: String, attribute: 'end-label' },
    pane: { type: String, reflect: true },
    orientation: { type: String, reflect: true },
    height: { type: Number },
    dragging: { state: true },
  }

  /** The first panel's share, in percent. */
  value: number = SPLIT_RESET
  /** Minimum percentage for the first pane; defaults to `20`. */
  min: number = 20
  /** Maximum percentage for the first pane; defaults to `80`. */
  max: number = 80
  /** Where the split is remembered in `localStorage`. Without it, nothing is stored. */
  declare storageKey?: string
  /** The two panels' names, for the phone's choice. */
  startLabel: string = 'Links'
  /** The end pane's name in the pane chooser on a phone; defaults to `Rechts`. */
  endLabel: string = 'Rechts'
  /** The panel shown below 768 px; a host that keeps it in the URL sets it back. */
  pane: SplitPaneSide = 'start'
  /** `horizontal`: the panels side by side; `vertical`: one above the other. */
  orientation: SplitPaneOrientation = 'horizontal'
  /** `vertical`: the height in px the two panels share. */
  height: number = 480
  protected dragging: boolean = false

  #mobile = new MediaController(this, MOBILE)

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed)
    if (changed.has('storageKey') && this.storageKey) {
      const stored = readStored(this.storageKey)
      if (stored !== null) this.value = stored
    }
    const clamped = clampSplit(this.value, this.min, this.max)
    if (clamped !== this.value) this.value = clamped
  }

  /** The split when the drag began: a release where it began is no change. */
  #dragFrom: number = SPLIT_RESET
  /** Where the press began, along the axis. */
  #press = 0
  /** Lifted by a click: the split follows the pointer until the next click places it. */
  #lifted = false
  /** The click that placed the split, swallowed so it does not also press what it landed on. */
  #placed = false

  private commit(value: number, before: number = this.value): void {
    this.value = clampSplit(value, this.min, this.max)
    if (this.value === before) return
    if (this.storageKey) writeStored(this.storageKey, this.value)
    this.emit('lintje-split-change', { value: this.value })
  }

  private get block(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>('.lintje-split-pane')
  }

  private readonly onPointerDown = (event: PointerEvent): void => {
    // A lifted split is placed by the block's own handler.
    if (event.button !== 0 || this.#lifted) return
    // No text selection while the grip moves.
    event.preventDefault()
    const strip = event.currentTarget as HTMLElement
    strip.setPointerCapture?.(event.pointerId)
    this.renderRoot.querySelector<HTMLElement>('.lintje-split-pane__handle')?.focus()
    this.#dragFrom = this.value
    this.#press = this.along(event)
    this.dragging = true
  }

  private get vertical(): boolean {
    return this.orientation === 'vertical'
  }

  private along(event: PointerEvent): number {
    return this.vertical ? event.clientY : event.clientX
  }

  private splitAt(event: PointerEvent): number | null {
    const rect = this.block?.getBoundingClientRect()
    if (!rect) return null
    return this.vertical
      ? splitFromPointer(event.clientY, rect.top, rect.height, this.min, this.max)
      : splitFromPointer(event.clientX, rect.left, rect.width, this.min, this.max)
  }

  private readonly onPointerMove = (event: PointerEvent): void => {
    if (!this.dragging) return
    const next = this.splitAt(event)
    if (next !== null) this.value = next
  }

  private readonly onPointerUp = (event: PointerEvent): void => {
    if (!this.dragging || this.#lifted) return
    const strip = event.currentTarget as HTMLElement
    if (strip.hasPointerCapture?.(event.pointerId)) strip.releasePointerCapture(event.pointerId)
    if (Math.abs(this.along(event) - this.#press) <= CLICK_SLOP) {
      this.#lifted = true
      document.addEventListener('pointerdown', this.onOutside, true)
      return
    }
    this.dragging = false
    this.commit(this.value, this.#dragFrom)
  }

  /** The press after the lifting click places the split where it is let go, in the block. */
  private readonly onPlace = (event: PointerEvent): void => {
    if (!this.#lifted || event.button !== 0) return
    event.preventDefault()
    document.addEventListener('pointerup', this.onPlacingEnd, true)
    document.addEventListener('pointercancel', this.onPlacingEnd, true)
  }

  /** Cancelled or let go outside the block, the press changes nothing: the split stays lifted. */
  private readonly onPlacingEnd = (event: PointerEvent): void => {
    this.#unplace()
    const block = this.block
    if (event.type !== 'pointerup' || !this.#lifted || !block) return
    if (!event.composedPath().includes(block)) return
    const next = this.splitAt(event)
    this.#drop()
    this.#placed = true
    this.commit(next ?? this.value, this.#dragFrom)
  }

  #unplace(): void {
    this.#placed = false
    document.removeEventListener('pointerup', this.onPlacingEnd, true)
    document.removeEventListener('pointercancel', this.onPlacingEnd, true)
  }

  private readonly onPlacedClick = (event: Event): void => {
    if (!this.#placed) return
    this.#unplace()
    event.preventDefault()
    event.stopPropagation()
  }

  /** A press outside the element puts the split back. */
  private readonly onOutside = (event: PointerEvent): void => {
    if (!event.composedPath().includes(this)) this.cancelLift()
  }

  #drop(): void {
    this.#lifted = false
    this.dragging = false
    document.removeEventListener('pointerdown', this.onOutside, true)
  }

  private cancelLift(): void {
    if (!this.#lifted) return
    this.#drop()
    this.value = this.#dragFrom
  }

  override disconnectedCallback(): void {
    this.#drop()
    this.#unplace()
    super.disconnectedCallback()
  }

  private readonly onKeydown = (event: KeyboardEvent): void => {
    // Stopped: the Escape puts the split back and closes no window around it.
    if (this.#lifted && event.key === 'Escape') {
      if (!isFreshEscape(event)) return
      answerEscape(event)
      event.stopPropagation()
      this.cancelLift()
      return
    }
    // A key ends a lift: the split moves from where it was.
    this.cancelLift()
    const next = splitFromKey(event.key, this.value, this.min, this.max, this.orientation)
    if (next === null) return
    event.preventDefault()
    this.commit(next)
  }

  private onPaneChange(event: CustomEvent<{ value: string }>): void {
    event.stopPropagation()
    const pane: SplitPaneSide = event.detail.value === 'end' ? 'end' : 'start'
    if (pane === this.pane) return
    this.pane = pane
    this.emit('lintje-pane-change', { pane })
  }

  protected override render(): TemplateResult {
    const vertical = this.vertical
    // One above the other fits a phone: only panels side by side give way to the choice.
    const phone = this.#mobile.matches && !vertical
    const value = Math.round(this.value)
    return html`${
      phone
        ? html`<lintje-segmented
            class="lintje-split-pane__choice"
            label="Paneel kiezen"
            hide-label
            value=${this.pane}
            .options=${[
              { value: 'start', label: this.startLabel },
              { value: 'end', label: this.endLabel },
            ]}
            @lintje-change=${this.onPaneChange}
          ></lintje-segmented>`
        : nothing
    }<div
      class=${classMap({
        'lintje-split-pane': true,
        'lintje-split-pane--phone': phone,
        'lintje-split-pane--vertical': vertical,
        'is-dragging': this.dragging,
      })}
      ${styleProps({
        '--lintje-split': String(this.value),
        '--lintje-split-height': vertical ? `${this.height}px` : null,
      })}
      @pointerdown=${this.onPlace}
      @pointermove=${this.onPointerMove}
      @click=${{ handleEvent: this.onPlacedClick, capture: true }}
    >
      <div
        id="start"
        class="lintje-split-pane__pane lintje-split-pane__pane--start"
        ?hidden=${phone && this.pane !== 'start'}
      >
        <slot name="start"></slot>
      </div>
      <div
        class="lintje-split-pane__strip"
        ?hidden=${phone}
        @pointerdown=${this.onPointerDown}
        @pointerup=${this.onPointerUp}
        @pointercancel=${this.onPointerUp}
        @dblclick=${() => {
          this.cancelLift()
          this.commit(SPLIT_RESET)
        }}
      >
        <div
          class="lintje-split-pane__handle"
          role="separator"
          tabindex="0"
          aria-orientation=${
            // The separator's own line: between panels one above the other it lies flat.
            vertical ? 'horizontal' : 'vertical'
          }
          aria-label="Verdeling aanpassen"
          aria-valuenow=${value}
          aria-valuemin=${this.min}
          aria-valuemax=${this.max}
          aria-controls="start"
          @keydown=${this.onKeydown}
        ></div>
      </div>
      <div
        class="lintje-split-pane__pane lintje-split-pane__pane--end"
        ?hidden=${phone && this.pane !== 'end'}
      >
        <slot name="end"></slot>
      </div>
    </div>`
  }
}

define('lintje-split-pane', LintjeSplitPane)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-split-pane': LintjeSplitPane
  }
}
