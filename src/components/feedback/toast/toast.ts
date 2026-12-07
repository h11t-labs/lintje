/**
 * `<lintje-toast>` — a short message about what just happened; a glyph carries its meaning.
 *
 * The host owns whether it exists. A toast that closes by itself is held while the pointer is on
 * it or the focus in it, and its six seconds start again when both have left. Closing with the
 * focus inside, it gives the focus back first. It stands above what else sticks at the bottom of
 * the page (a form's action bar); one that stays keeps its height free as the scroller's
 * `scroll-padding-bottom` and scrolls a focused element that still ends up under it clear. Toasts
 * that stay stand on each other in the order they came, the first at the bottom. It
 * stands above an open window and stays in its reach: Tab goes from the window into the toast.
 *
 * From five toasts that stay, the newest three stand open and the older ones fold under them: two
 * edges and "+n meldingen", which opens every one until four or fewer are left.
 * Closing, it fades and sinks first and tells the host after; the toasts above it then slide down.
 *
 * Events: `lintje-close` `{ reason: 'escape' | 'button' | 'timeout' }` (`timeout`: it closed by
 * itself), `lintje-action` (its action was pressed).
 */
import { html, nothing, type PropertyDeclarations, type TemplateResult } from 'lit'
import { classMap } from 'lit/directives/class-map.js'
import { LintjeElement, define } from '../../../core/element'
import { shadowCss } from '../../../core/styles'
import { holdsFocus } from '../../../core/focus'
import { scrollRoot } from '../../../core/host-config'
import {
  keepRoom,
  releaseRoom,
  roomBeside,
  scrollFocusClear,
  tellRoom,
  watchRoom,
} from '../../../core/scroll-room'
import { iconStyles, renderIcon } from '../../../icons/render'
import { deepActiveElement, standBeside } from '../../shared/focus-trap'
import { openFeet, watchFeet } from '../../shared/dialog'
import { statusIcon, type Tone } from '../../shared/tone'
import { fadeMs } from '../../shared/transition'
import toastCss from './toast.css?inline'
import dialogCloseCss from '../../shared/dialog-close.css?inline'
import screenOnlyCss from '../../shared/screen-only.css?inline'
import { answerEscape, isFreshEscape } from '../../../core/escape'

const LIFETIME = 6000

export type ToastKind = 'ok' | 'error' | 'info' | 'warning'

export type ToastCloseReason = 'escape' | 'button' | 'timeout'

const KIND_TONE: Record<ToastKind, Tone> = {
  ok: 'success',
  error: 'error',
  info: 'info',
  warning: 'attention',
}

/** The word a screen reader hears before the text: the glyph and the tint say nothing to it. */
export const TOAST_PREFIX: Record<ToastKind, string> = {
  ok: 'Gelukt',
  error: 'Fout',
  info: 'Informatie',
  warning: 'Waarschuwing',
}

/** The connected toasts, in the order they came: each one that stays stands on those before it. */
const stack: LintjeToast[] = []

/**
 * How many toasts that stay stand open once they fold; one more fits open, since a line that
 * stands for a single toast saves nothing.
 */
const OPEN = 3

/** Whether the reader asked to see every toast that stays; folded again once few are left. */
let unfolded = false

/** Open, the line that stands for the folded ones, or folded: hidden, and keeping no room. */
type Fold = 'open' | 'line' | 'folded'

/** A length the toast's CSS sets, in px: its offset from the bottom, the gap, the edge. */
const cssPx = (box: HTMLElement, name: string): number =>
  parseFloat(getComputedStyle(box).getPropertyValue(`--lintje-toast-${name}`)) || 0

/** The nearest `<main>` from the toast outwards, through the shadow roots around it. */
function mainRegion(from: Node): HTMLElement | null {
  for (let root = from.getRootNode(); ;) {
    const main = (root as ParentNode).querySelector?.<HTMLElement>('main')
    if (main) return main
    if (!(root instanceof ShadowRoot)) return null
    root = root.host.getRootNode()
  }
}

export class LintjeToast extends LintjeElement {
  static override styles = [
    iconStyles,
    shadowCss(dialogCloseCss),
    shadowCss(toastCss),
    shadowCss(screenOnlyCss),
  ]

  static override properties: PropertyDeclarations = {
    kind: { type: String, reflect: true },
    action: { type: String },
    filled: { state: true },
    settled: { state: true },
    leaving: { state: true },
  }

  /** `ok` and `info` close after six seconds unless they have an action; `error` and `warning` stay. */
  kind: ToastKind = 'ok'
  /** The label of the one action, e.g. "Ongedaan maken". Without it there is none. */
  declare action?: string

  filled: boolean = false
  /** At its place: from then on it slides when what it stands on changes. */
  settled: boolean = false
  /** `out` while it fades on closing, `gone` after: hidden, and keeping no room. */
  leaving: 'out' | 'gone' | null = null

  #hovered = false
  #focused = false
  #timer = 0
  #leaveTimer = 0
  /** Ends a fade under way, where the toast leaves the page before it is done. */
  #endLeave: (() => void) | null = null
  #fillFrame = 0
  /** The last element outside the toast that had the focus: where it goes back to. */
  #before: HTMLElement | null = null
  #unwatchRoom: (() => void) | null = null
  #boxSize: ResizeObserver | null = null
  #boxHeight = -1
  /** The room it last claimed. */
  #reach = -1
  #clearFrame = 0
  #unbeside: (() => void) | null = null
  #unwatchFeet: (() => void) | null = null

  /** An Escape elsewhere is not the toast's; its own goes no further, so a window around stays. */
  readonly #onKeyDown = (event: KeyboardEvent): void => {
    // The line stands for other toasts: an Escape on it closes none of them.
    if (!isFreshEscape(event) || this.#fold === 'line') return
    answerEscape(event)
    event.stopPropagation()
    this.#close('escape')
  }

  readonly #onFocusIn = (): void => {
    const inside = holdsFocus(this)
    if (!inside) this.#before = deepActiveElement()
    this.#hold('focus', inside)
    this.#clearOfFocus()
  }

  readonly #onFocusOut = (event: FocusEvent): void => {
    const next = event.relatedTarget as Node | null
    if (next && (next === this || this.contains(next))) return
    this.#hold('focus', false)
  }

  constructor() {
    super()
    this.addEventListener('focusout', this.#onFocusOut)
    this.addEventListener('keydown', this.#onKeyDown)
  }

  override connectedCallback(): void {
    super.connectedCallback()
    stack.push(this)
    this.leaving = null
    LintjeToast.#restack(this)
    document.addEventListener('focusin', this.#onFocusIn)
    this.#unbeside = standBeside(this)
    this.#unwatchFeet = watchFeet(() => this.#place())
    const root = scrollRoot()
    if (root) this.#unwatchRoom = watchRoom(root, () => this.#place())
    if (this.hasUpdated) this.#place()
    this.#before = deepActiveElement()
    this.#start()
    if (!this.filled && !this.#fillFrame) {
      this.#fillFrame = requestAnimationFrame(() => {
        this.#fillFrame = 0
        this.filled = true
      })
    }
  }

  override disconnectedCallback(): void {
    document.removeEventListener('focusin', this.#onFocusIn)
    this.#unbeside?.()
    this.#unbeside = null
    this.#unwatchFeet?.()
    this.#unwatchFeet = null
    this.#unwatchRoom?.()
    this.#unwatchRoom = null
    this.#boxSize?.disconnect()
    this.#boxSize = null
    this.#boxHeight = -1
    this.#reach = -1
    stack.splice(stack.indexOf(this), 1)
    LintjeToast.#restack(this)
    if (this.#clearFrame) cancelAnimationFrame(this.#clearFrame)
    this.#clearFrame = 0
    releaseRoom(this)
    // The toasts above come down, also where the largest room stays the same.
    const root = scrollRoot()
    if (root) tellRoom(root)
    clearTimeout(this.#timer)
    this.#endLeave?.()
    if (this.#fillFrame) cancelAnimationFrame(this.#fillFrame)
    this.#fillFrame = 0
    this.settled = false
    super.disconnectedCallback()
  }

  protected override updated(changed: Map<string, unknown>): void {
    if (changed.has('kind') || changed.has('action')) this.#start()
    // Whether it stays and whether it leaves decide which of the others fold.
    if (changed.has('kind') || changed.has('action') || changed.has('leaving')) {
      LintjeToast.#restack(this)
    }
    this.#place()
    // Filled, it may have come over the control that has the focus.
    if (changed.has('filled') && this.filled) {
      this.#clearOfFocus()
      // Two frames: the toasts it stands on tell their room in the first.
      requestAnimationFrame(() => requestAnimationFrame(() => (this.settled = this.isConnected)))
    }
  }

  get #box(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>('.lintje-toast')
  }

  /** The toasts that stay and are not leaving, oldest first. */
  static get #staying(): LintjeToast[] {
    return stack.filter((toast) => toast.#stays && !toast.leaving)
  }

  /** Has every toast but `changed` draw its fold again, which `changed` decides for itself. */
  static #restack(changed: LintjeToast): void {
    if (LintjeToast.#staying.length <= OPEN + 1) unfolded = false
    for (const toast of stack) if (toast !== changed) toast.requestUpdate()
  }

  get #fold(): Fold {
    const staying = LintjeToast.#staying
    const index = staying.indexOf(this)
    if (unfolded || staying.length <= OPEN + 1 || index < 0 || index >= staying.length - OPEN) {
      return 'open'
    }
    if (index === staying.length - OPEN - 1) return 'line'
    // One the reader is in stays open: folding it would drop the focus.
    return holdsFocus(this) ? 'open' : 'folded'
  }

  /** The lowest open toast while others fold: their edges hang under it. */
  get #onFolded(): boolean {
    const staying = LintjeToast.#staying
    return !unfolded && staying.length > OPEN + 1 && staying.indexOf(this) === staying.length - OPEN
  }

  /** Opens every toast that stays, and puts the focus on this one's close, where the line was. */
  readonly #unfold = async (): Promise<void> => {
    unfolded = true
    LintjeToast.#restack(this)
    this.requestUpdate()
    await this.updateComplete
    this.renderRoot.querySelector<HTMLElement>('.lintje-toast__close')?.focus()
  }

  /** An error, a warning or an action stays until the reader closes it. */
  get #stays(): boolean {
    return this.kind === 'error' || this.kind === 'warning' || Boolean(this.action)
  }

  /**
   * Above what the others keep free at the bottom, and above the footer of an open window where
   * that footer reaches into its place; a toast that stays keeps its own reach.
   */
  #place(): void {
    const box = this.#box
    const root = scrollRoot()
    if (!box || !root || !this.isConnected) return
    if (!this.#boxSize && typeof ResizeObserver !== 'undefined') {
      // Only its height: the lift it writes moves the box but never resizes it.
      this.#boxSize = new ResizeObserver(() => {
        if (box.offsetHeight === this.#boxHeight) return
        this.#boxHeight = box.offsetHeight
        this.#place()
      })
      this.#boxSize.observe(box)
    }
    // Above what else sticks at its offset, above another toast at the gap. A toast that stays
    // stands on the toasts before it, never on one after it: two that each stood on the other
    // would climb without end.
    const offset = cssPx(box, 'offset')
    const index = stack.indexOf(this)
    let page = roomBeside(this, root, 'bottom', (other) => other instanceof LintjeToast)
    for (const [at, toast] of stack.entries()) {
      if (toast === this || toast.#reach <= 0 || (this.#stays && at > index)) continue
      const edges = toast.#fold === 'line' ? 2 * cssPx(box, 'edge') : 0
      page = Math.max(page, toast.#reach - offset + cssPx(box, 'gap') + edges)
    }
    const lift = Math.max(page, this.#overFeet(box, page))
    if (box.style.getPropertyValue('--lintje-toast-lift') !== `${lift}px`) {
      box.style.setProperty('--lintje-toast-lift', `${lift}px`)
    }
    // From the offset and the lift, not the computed `bottom`, which is halfway while it slides.
    const reach =
      this.#stays && this.leaving !== 'gone' && this.#fold !== 'folded'
        ? cssPx(box, 'offset') + lift + box.offsetHeight
        : 0
    keepRoom(this, root, 'bottom', reach)
    // The toasts above stand on this one, also where the largest room stays the same.
    if (reach !== this.#reach) tellRoom(root)
    this.#reach = reach
  }

  /** The lift that sets the toast above every window footer it would otherwise cover. */
  #overFeet(box: HTMLElement, page: number): number {
    const feet = openFeet()
    if (!feet.length) return 0
    const toast = box.getBoundingClientRect()
    const top = window.innerHeight - cssPx(box, 'offset') - page - box.offsetHeight
    let lift = 0
    for (const foot of feet) {
      const room = foot.getBoundingClientRect()
      if (room.right <= toast.left || room.left >= toast.right || room.bottom <= top) continue
      lift = Math.max(lift, Math.ceil(window.innerHeight - room.top))
    }
    return lift
  }

  #clearOfFocus(): void {
    if (!this.#stays || typeof requestAnimationFrame === 'undefined') return
    cancelAnimationFrame(this.#clearFrame)
    this.#clearFrame = requestAnimationFrame(() => {
      this.#clearFrame = 0
      const box = this.#box
      if (box && this.isConnected) scrollFocusClear(this, box, 'bottom')
    })
  }

  /** The six seconds, from the start; never for an error, a warning, an action or a held toast. */
  #start(): void {
    clearTimeout(this.#timer)
    if (this.#stays || this.#hovered || this.#focused || this.leaving) return
    this.#timer = window.setTimeout(() => this.#close('timeout'), LIFETIME)
  }

  #hold(by: 'pointer' | 'focus', held: boolean): void {
    const was = this.#hovered || this.#focused
    if (by === 'pointer') this.#hovered = held
    else this.#focused = held
    const now = this.#hovered || this.#focused
    if (now) clearTimeout(this.#timer)
    else if (was) this.#start()
  }

  /**
   * Gives the focus back, else to the page's `<main>`, fades out and only then tells the host,
   * which removes the toast.
   */
  async #close(reason: ToastCloseReason): Promise<void> {
    if (this.leaving) return
    clearTimeout(this.#timer)
    if (holdsFocus(this)) {
      const before = this.#before
      const back = before?.isConnected && before !== document.body ? before : mainRegion(this)
      back?.focus()
    }
    this.leaving = 'out'
    // The class now, not at the next render: the fade it starts is what it waits for.
    const box = this.#box
    // A rise still under way would hold the fade off until it ends.
    for (const animation of box?.getAnimations() ?? []) {
      if (typeof CSSAnimation !== 'undefined' && animation instanceof CSSAnimation)
        animation.finish()
    }
    box?.classList.add('is-leaving')
    const wait = fadeMs(box)
    if (wait > 0 && box) {
      await new Promise<void>((resolve) => {
        const done = (): void => {
          box.removeEventListener('transitionend', onEnd)
          clearTimeout(this.#leaveTimer)
          this.#endLeave = null
          resolve()
        }
        this.#endLeave = done
        const onEnd = (event: TransitionEvent): void => {
          if (event.target === box && event.propertyName === 'opacity') done()
        }
        box.addEventListener('transitionend', onEnd)
        // A transition that never ends (a hidden tab, a box taken away) still lets it go.
        this.#leaveTimer = window.setTimeout(done, wait + 100)
      })
    }
    if (!this.isConnected || this.leaving !== 'out') return
    this.leaving = 'gone'
    this.emit('lintje-close', { reason })
  }

  protected override render(): TemplateResult {
    const fold = this.#fold
    return html`<div
      class=${classMap({
        'lintje-toast': true,
        [`lintje-toast--${this.kind}`]: true,
        'is-empty': !this.filled,
        'is-settled': this.settled,
        'is-leaving': this.leaving === 'out',
        'is-gone': this.leaving === 'gone',
        'lintje-toast--line': fold === 'line',
        'is-folded': fold === 'folded',
        'has-folded': this.#onFolded,
      })}
      role="status"
      aria-live="polite"
      @mouseenter=${() => this.#hold('pointer', true)}
      @mouseleave=${() => this.#hold('pointer', false)}
    >
      ${fold === 'line' ? this.line() : this.filled ? this.content() : nothing}
    </div>`
  }

  /** What stands for the folded toasts: how many there are, as the way to open them. */
  private line(): TemplateResult {
    const count = LintjeToast.#staying.length - OPEN
    return html`<button
      type="button"
      class="lintje-toast__action"
      aria-label="Toon nog ${count} meldingen"
      @click=${this.#unfold}
    >
      +${count} meldingen
    </button>`
  }

  /** The mark, the message, the action and the close: what goes into the region. */
  private content(): TemplateResult {
    return html`<span class="lintje-toast__icon" aria-hidden="true"
        >${renderIcon(statusIcon(KIND_TONE[this.kind], this.isNewStyle), {
          size: 16,
        })}</span
      >
      <span class="lintje-toast__text"
        ><span class="visually-hidden">${TOAST_PREFIX[this.kind]}: </span><slot></slot
      ></span>
      ${
        this.action
          ? html`<button
            type="button"
            class="lintje-toast__action"
            @click=${() => this.emit('lintje-action')}
          >
            ${this.action}
          </button>`
          : nothing
      }
      <button
        type="button"
        class="lintje-dialog-close lintje-dialog-close--small lintje-toast__close"
        aria-label="Melding sluiten"
        @click=${() => this.#close('button')}
      >
        ${renderIcon('functioneel-kruis', { size: 16 })}
      </button>`
  }
}

define('lintje-toast', LintjeToast)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-toast': LintjeToast
  }
}
