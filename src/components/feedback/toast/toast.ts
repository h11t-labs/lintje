/**
 * `<lintje-toast>` — a short message about what just happened; a glyph carries its meaning.
 *
 * The host owns whether it exists. A toast that closes by itself is held while the pointer is on
 * it or the focus in it, and its six seconds start again when both have left. Closing with the
 * focus inside, it gives the focus back first. It stands above what else sticks at the bottom of
 * the page (a form's action bar); one that stays keeps its height free as the scroller's
 * `scroll-padding-bottom` and scrolls a focused element that still ends up under it clear. Toasts
 * that stay stand on each other in the order they came, the first at the bottom; one that closes
 * by itself stands above them. It stands above an open window and stays in its reach: Tab goes
 * from the window into the toast.
 *
 * From four toasts that stay, the newest three stand open and the older ones fold: each lies
 * behind the lowest open one and sticks out under it. The front one sticks out as a row, "Nog n
 * meldingen" with how many of each kind, that opens them all; under the open stack "Inklappen"
 * (or Escape there) folds them again and "Alles sluiten" closes every toast that stays. With
 * three or fewer left both go. An open stack taller than the window scrolls inside it, by wheel,
 * finger or focus.
 * A new toast drops in from above. Closing, it fades and sinks first and tells the host after;
 * the toasts above it then slide down, and the newest folded one comes out of the stack.
 *
 * Events: `lintje-close` `{ reason: 'escape' | 'button' | 'timeout' }` (`timeout`: it closed by
 * itself), `lintje-action` (its action was pressed).
 */
import { html, nothing, type PropertyDeclarations, type TemplateResult } from 'lit'
import { classMap } from 'lit/directives/class-map.js'
import { LintjeElement, define } from '../../../core/element'
import { shadowCss } from '../../../core/styles'
import { deepActiveElement, holdsFocus } from '../../../core/focus'
import { MediaController, MOBILE } from '../../../core/media'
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
import { standBeside } from '../../shared/focus-trap'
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

/** How many toasts that stay stand open; more, and the older ones fold behind the lowest. */
const OPEN = 3

/** How far each folded toast narrows, as a share of its width; past the second none shows. */
const FOLD_NARROW = 0.03
const FOLD_SHOWN = 2

/** What the row says lies folded, per kind: one and more. */
const KIND_NAMES: Record<ToastKind, [string, string]> = {
  error: ['fout', 'fouten'],
  warning: ['waarschuwing', 'waarschuwingen'],
  info: ['mededeling', 'mededelingen'],
  ok: ['bevestiging', 'bevestigingen'],
}
const KIND_ORDER: ToastKind[] = ['error', 'warning', 'info', 'ok']

/** Whether the reader asked to see every toast that stays; folded again once few are left. */
let unfolded = false

/**
 * An open stack taller than the window scrolls inside it: how far it is moved down, how far it
 * can be, and the lift under which a toast is cut off, above the foot.
 */
let scrolled = 0
let maxScroll = 0
let stackFloor = 0
/** After a toast came, the stack holds at its newest until the reader scrolls: the toast still grows. */
let atNewest = false
/** What the toasts last moved by: where it changes under one, the others follow. */
let shownScroll = 0
/** While the reader scrolls the stack, it follows at once instead of sliding. */
let scrolling = false
let scrollEnd = 0
let scrollFrame = 0

/** While the stack opens, the folded toasts leave in steps, the front one first. */
let stepping = false
let stepEnd = 0
const STEPPING_MS = 700
/** A wheel that counts in lines: px a line. */
const WHEEL_LINE = 16

/** The control the focus goes to once the stack has opened or folded. */
let focusNext: 'more' | 'fold' | null = null

/** A length the toast's CSS sets, in px: its offset from the bottom, the gap, the edge, the row. */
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
    heading: { type: String },
    action: { type: String },
    filled: { state: true },
    settled: { state: true },
    entered: { state: true },
    leaving: { state: true },
  }

  /** `ok` and `info` close after six seconds unless they have an action; `error` and `warning` stay. */
  kind: ToastKind = 'ok'
  /**
   * A short heading above the message, e.g. "Uploaden is niet gelukt"; the action then stands under
   * the message, as it always does on a phone.
   */
  declare heading?: string
  /** The label of the one action, e.g. "Ongedaan maken". Without it there is none. */
  declare action?: string

  filled: boolean = false
  /** At its place: from then on it slides when what it stands on changes. */
  settled: boolean = false
  /** Dropped in, or born folded: it never drops in again. */
  entered: boolean = false
  /** `out` while it fades on closing, `gone` after: hidden, and keeping no room. */
  leaving: 'out' | 'gone' | null = null

  readonly #mobile = new MediaController(this, MOBILE)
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
  /** Where it last stood above the bottom, before the scroll. */
  #lift = 0
  /** The room it last claimed. */
  #reach = -1
  #clearFrame = 0
  #unbeside: (() => void) | null = null
  #unwatchFeet: (() => void) | null = null

  /** An Escape elsewhere is not the toast's; its own goes no further, so a window around stays. */
  readonly #onKeyDown = (event: KeyboardEvent): void => {
    if (!isFreshEscape(event)) return
    const target = event.composedPath()[0] as Node
    // The controls stand for the other toasts: an Escape on the row closes none of them, and
    // one on the foot folds the stack again.
    if (this.#more?.contains(target)) return
    answerEscape(event)
    event.stopPropagation()
    if (this.#foot?.contains(target)) this.#setUnfolded(false)
    else this.#close('escape')
  }

  readonly #onFocusIn = (): void => {
    const inside = holdsFocus(this)
    if (!inside) this.#before = deepActiveElement()
    else if (this.#focusInBox) this.#scrollIntoStack()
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
    // A toast that comes while the open stack scrolls shows: the stack moves down to its newest.
    if (unfolded) atNewest = true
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
    this.entered = false
    super.disconnectedCallback()
  }

  protected override willUpdate(): void {
    // Born folded, it lies in the stack at once.
    if (this.filled && !this.entered && this.#depth > 0) this.entered = true
  }

  protected override updated(changed: Map<string, unknown>): void {
    if (changed.has('kind') || changed.has('action')) this.#start()
    // Whether it stays and whether it leaves decide which of the others fold.
    if (changed.has('kind') || changed.has('action') || changed.has('leaving')) {
      LintjeToast.#restack(this)
    }
    this.#place()
    if (focusNext && this.#carriesControls) {
      const to = focusNext === 'more' ? this.#more : this.#fold
      focusNext = null
      to?.focus({ preventScroll: true })
    }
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

  get #more(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>('.lintje-toast__more')
  }

  get #foot(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>('.lintje-toast__foot')
  }

  get #catch(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>('.lintje-toast__catch')
  }

  get #fold(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>('.lintje-toast__fold')
  }

  /** Whether the node is in the row or the foot it carries for the stack, not in its own box. */
  #inControl(node: Node | null): boolean {
    return Boolean(node && (this.#more?.contains(node) || this.#foot?.contains(node)))
  }

  /** The toasts that stay and are not leaving, oldest first. */
  static get #staying(): LintjeToast[] {
    return stack.filter((toast) => toast.#stays && !toast.leaving)
  }

  /** Has every toast but `changed` place itself again, which `changed` does for itself. */
  static #restack(changed: LintjeToast): void {
    if (LintjeToast.#staying.length <= OPEN) unfolded = false
    if (!unfolded) LintjeToast.#scrollHome()
    for (const toast of stack) if (toast !== changed) toast.requestUpdate()
  }

  /** Whether the folded ones lie folded: more than fit open, and not opened by the reader. */
  static get #folding(): boolean {
    return !unfolded && LintjeToast.#staying.length > OPEN
  }

  /** The focus in its box, not on a control it carries for the stack. */
  get #focusInBox(): boolean {
    return holdsFocus(this) && !this.#inControl((this.renderRoot as ShadowRoot).activeElement)
  }

  /**
   * The open toasts that stay, oldest first: the newest three while folding, and one the reader
   * is in, since folding it would drop the focus.
   */
  static get #open(): LintjeToast[] {
    const staying = LintjeToast.#staying
    if (!LintjeToast.#folding) return staying
    return staying.filter((toast, index) => index >= staying.length - OPEN || toast.#focusInBox)
  }

  /** How deep it lies in the fold, the newest folded one first; 0 open. */
  get #depth(): number {
    if (!LintjeToast.#folding || !this.#stays || this.leaving) return 0
    const open = LintjeToast.#open
    if (open.includes(this)) return 0
    const folded = LintjeToast.#staying.filter((toast) => !open.includes(toast))
    return folded.length - folded.indexOf(this)
  }

  /**
   * The oldest toast that stays carries the row and the foot while there are more than fit open:
   * no arrival and no focus moves them to another toast.
   */
  get #carriesControls(): boolean {
    const staying = LintjeToast.#staying
    return staying.length > OPEN && staying[0] === this
  }

  /** The folded toasts, oldest first. */
  static get #folded(): LintjeToast[] {
    const open = LintjeToast.#open
    return LintjeToast.#staying.filter((toast) => !open.includes(toast))
  }

  /** Opens every toast that stays, or folds them again; the focus goes to the control that undoes it. */
  #setUnfolded(open: boolean): void {
    unfolded = open
    LintjeToast.#scrollHome()
    stepping = open
    clearTimeout(stepEnd)
    if (open) {
      stepEnd = window.setTimeout(() => {
        stepping = false
        for (const toast of stack) toast.#place()
      }, STEPPING_MS)
    }
    focusNext = open ? 'fold' : 'more'
    LintjeToast.#restack(this)
    this.requestUpdate()
  }

  /** Closes every toast that stays, the newest first; the focus goes back before the foot goes. */
  readonly #closeAll = (): void => {
    this.#giveFocusBack(true)
    for (const toast of LintjeToast.#staying.reverse()) void toast.#close('button')
  }

  /**
   * The focus back to where it was before the toast, else to the page's `<main>`; `pastToasts`
   * where every toast goes, so a control in another toast is no place to go back to.
   */
  #giveFocusBack(pastToasts = false): void {
    if (!holdsFocus(this)) return
    const before = this.#before
    const gone =
      !before?.isConnected ||
      before === document.body ||
      (pastToasts && (before.getRootNode() as ShadowRoot).host instanceof LintjeToast)
    const back = gone ? mainRegion(this) : before
    back?.focus()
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
    // What else sticks at the bottom; the toasts place themselves from there.
    const page = roomBeside(this, root, 'bottom', (other) => other instanceof LintjeToast)
    const offset = cssPx(box, 'offset')
    const gap = cssPx(box, 'gap')
    const open = LintjeToast.#open
    const many = LintjeToast.#staying.length > OPEN
    const row = cssPx(box, 'more')
    const edge = cssPx(box, 'edge')
    // Folding, the stack stands on the row and the edge behind it; open, on the foot.
    const base = page + (LintjeToast.#folding ? row + edge : many ? row + gap : 0)
    // Open and taller than the window, the stack scrolls between the window's top and the foot.
    const tall = open.reduce((sum, toast) => sum + (toast.#box?.offsetHeight ?? 0) + gap, -gap)
    maxScroll = unfolded && many ? Math.max(0, base + tall + 2 * offset - window.innerHeight) : 0
    scrolled = atNewest ? maxScroll : Math.min(scrolled, maxScroll)
    stackFloor = base - gap / 2
    if (scrolled !== shownScroll) {
      shownScroll = scrolled
      for (const toast of stack) if (toast !== this) toast.#place()
    }
    box.classList.toggle('is-scrolling', scrolling)
    // A leaving toast keeps its place while it fades; the others already close up.
    if (this.leaving) return this.#claim(root, box, offset)
    const depth = this.#depth
    let lift = base
    if (depth > 0) {
      // Behind the lowest open one: the front one sticks out as the row, the next an edge
      // further; only that strip shows.
      const lowest = open.length ? open[0]!.#box : null
      const shown = Math.min(depth, FOLD_SHOWN)
      const out = row + (shown - 1) * edge
      lift = base - out
      const under = (lowest?.offsetHeight ?? 0) + out
      this.#setVar(box, '--lintje-toast-fold-clip', `${Math.max(0, box.offsetHeight - under)}px`)
      this.#setVar(box, '--lintje-toast-fold-scale', `${1 - shown * FOLD_NARROW}`)
      box.style.opacity = depth > FOLD_SHOWN ? '0' : ''
    } else {
      box.style.opacity = ''
      // On the open ones before it; one that closes by itself is in none, so above them all.
      // Open toasts read only open heights: nothing a folded one does moves them.
      for (const toast of open) {
        if (toast === this) break
        lift += (toast.#box?.offsetHeight ?? 0) + gap
      }
    }
    lift = Math.max(lift, this.#overFeet(box, lift))
    // One that closes by itself stays in sight above a scrolling stack.
    if (maxScroll && !this.#stays) {
      lift = Math.min(lift, window.innerHeight - 2 * offset - box.offsetHeight)
    }
    // Opening, the toasts that lay folded leave one step after the other, the front one first.
    const staying = LintjeToast.#staying
    const step = stepping ? staying.length - OPEN - 1 - staying.indexOf(this) : 0
    this.#setVar(box, '--lintje-toast-step', `${this.#stays ? Math.max(0, step) : 0}`)
    this.#setVar(box, '--lintje-toast-lift', `${lift}px`)
    this.#lift = lift
    this.#scrollBox(box, lift, depth)
    this.#placeControls(box, page, edge)
    this.#claim(root, box, offset)
  }

  /** The row lies on the front folded toast, as wide as its strip; the foot under the open stack. */
  #placeControls(box: HTMLElement, page: number, edge: number): void {
    const more = this.#more
    const foot = this.#foot
    if (!more || !foot) return
    this.#setVar(more, '--lintje-toast-lift', `${page + edge}px`)
    this.#setVar(foot, '--lintje-toast-lift', `${page}px`)
    this.#setVar(foot, '--lintje-toast-row-width', `${box.offsetWidth}px`)
    const catcher = this.#catch
    if (catcher) {
      catcher.hidden = !maxScroll
      this.#setVar(catcher, '--lintje-toast-lift', `${page}px`)
      this.#setVar(catcher, '--lintje-toast-row-width', `${box.offsetWidth}px`)
    }
    const frontToast = LintjeToast.#folded.at(-1)
    const front = frontToast ? frontToast.#box : null
    if (!front) return
    this.#setVar(more, '--lintje-toast-row-width', `${front.offsetWidth}px`)
    this.#setVar(more, '--lintje-toast-row-inset', `${(front.offsetWidth * FOLD_NARROW) / 2}px`)
  }

  /**
   * Moves the box with the scrolling stack and cuts it off where it passes under the foot. The
   * lift stays what it is, so the room the toast keeps free does not follow the scroll.
   */
  #scrollBox(box: HTMLElement, lift: number, depth: number): void {
    const moved = maxScroll && this.#stays && depth === 0 ? scrolled : 0
    this.#setVar(box, '--lintje-toast-scroll', `${moved}px`)
    const cut = moved ? Math.max(0, stackFloor - (lift - moved)) : 0
    box.style.clipPath = cut ? `inset(-24px -24px ${cut}px -24px)` : ''
    const height = this.#boxHeight < 0 ? box.offsetHeight : this.#boxHeight
    box.style.visibility = cut >= height ? 'hidden' : ''
  }

  /** Back to the oldest toast on the foot. */
  static #scrollHome(): void {
    scrolled = 0
    atNewest = false
  }

  /**
   * Scrolls the stack by `delta` px down. The toasts follow at once, once a frame, and only move:
   * nothing is measured, so a wheel that sends many small steps stays smooth.
   */
  static #scrollBy(delta: number): void {
    atNewest = false
    const to = Math.min(maxScroll, Math.max(0, scrolled + delta))
    if (to === scrolled) return
    scrolled = to
    shownScroll = to
    scrolling = true
    clearTimeout(scrollEnd)
    scrollEnd = window.setTimeout(() => {
      scrolling = false
      for (const toast of stack) toast.#box?.classList.remove('is-scrolling')
    }, 150)
    scrollFrame ||= requestAnimationFrame(() => {
      scrollFrame = 0
      for (const toast of stack) toast.#follow()
    })
  }

  #follow(): void {
    const box = this.#box
    if (!box || this.leaving) return
    box.classList.add('is-scrolling')
    this.#scrollBox(box, this.#lift, this.#depth)
  }

  /**
   * The wheel over an open stack that scrolls moves the stack, not the page behind it: also at
   * its ends, and between the toasts.
   */
  readonly #onWheel = {
    handleEvent: (event: WheelEvent): void => {
      if (!maxScroll) return
      event.preventDefault()
      const lines = event.deltaMode === WheelEvent.DOM_DELTA_LINE
      LintjeToast.#scrollBy(-event.deltaY * (lines ? WHEEL_LINE : 1))
    },
    passive: false,
  }

  #touchY = 0
  readonly #onTouchStart = (event: TouchEvent): void => {
    this.#touchY = event.touches[0]?.clientY ?? 0
  }
  /** A finger on the stack drags it along. */
  readonly #onTouchMove = {
    handleEvent: (event: TouchEvent): void => {
      const y = event.touches[0]?.clientY
      if (!maxScroll || y === undefined) return
      event.preventDefault()
      LintjeToast.#scrollBy(y - this.#touchY)
      this.#touchY = y
    },
    passive: false,
  }

  /** With the focus in it, the toast comes into the part of the stack that shows. */
  #scrollIntoStack(): void {
    const box = this.#box
    if (!maxScroll || !box || !this.#stays) return
    const lift = parseFloat(box.style.getPropertyValue('--lintje-toast-lift')) || 0
    const offset = cssPx(box, 'offset')
    const lowest = lift + box.offsetHeight + 2 * offset - window.innerHeight
    const to = Math.min(lift - stackFloor, Math.max(lowest, scrolled))
    if (to !== scrolled) LintjeToast.#scrollBy(to - scrolled)
  }

  #setVar(element: HTMLElement, name: string, value: string): void {
    if (element.style.getPropertyValue(name) !== value) element.style.setProperty(name, value)
  }

  /**
   * Keeps its reach free as the scroller's padding, and tells the others when it changes. From the
   * offset and the lift, not the computed `bottom`, which is halfway while it slides.
   */
  #claim(root: HTMLElement, box: HTMLElement, offset: number): void {
    const lift = parseFloat(box.style.getPropertyValue('--lintje-toast-lift')) || 0
    // Opened by the reader, the stack keeps no more than half the window free: it may fill it.
    const most = unfolded ? window.innerHeight / 2 : Infinity
    const reach =
      this.#stays && this.leaving !== 'gone' && this.#depth === 0
        ? Math.min(offset + lift + box.offsetHeight, most)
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
    // The focus in a toast or on a control of the stack is not the page's to scroll clear.
    const active = deepActiveElement()
    if (active && (active.getRootNode() as ShadowRoot).host instanceof LintjeToast) return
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
    this.#giveFocusBack()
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
    const depth = this.#depth
    return html`<div
        class=${classMap({
          'lintje-toast': true,
          [`lintje-toast--${this.kind}`]: true,
          'is-empty': !this.filled,
          'is-entered': this.entered,
          'is-settled': this.settled,
          'is-leaving': this.leaving === 'out',
          'is-gone': this.leaving === 'gone',
          'is-folded': depth > 0,
        })}
        role="status"
        aria-live="polite"
        ?inert=${depth > 0}
        @mouseenter=${() => this.#hold('pointer', true)}
        @mouseleave=${() => this.#hold('pointer', false)}
        @animationend=${this.#onEntered}
        @wheel=${this.#onWheel}
        @touchstart=${this.#onTouchStart}
        @touchmove=${this.#onTouchMove}
      >
        ${this.filled ? this.content() : nothing}
      </div>
      ${this.#carriesControls ? this.controls() : nothing}`
  }

  /** The row on the folded toasts and the foot under the open stack: one shows, the other waits. */
  private controls(): TemplateResult {
    const folding = LintjeToast.#folding
    // Open, the row still says what lay folded while it goes.
    const staying = LintjeToast.#staying
    const folded = folding ? LintjeToast.#folded : staying.slice(0, staying.length - OPEN)
    const counts = KIND_ORDER.map((kind) => ({
      kind,
      count: folded.filter((toast) => toast.kind === kind).length,
    })).filter(({ count }) => count > 0)
    const said = counts
      .map(({ kind, count }) => `${count} ${KIND_NAMES[kind][count === 1 ? 0 : 1]}`)
      .join(', ')
    return html`<button
        type="button"
        class=${classMap({ 'lintje-toast__more': true, 'focus-inset': true, 'is-off': !folding })}
        aria-expanded="false"
        ?inert=${!folding}
        @click=${() => this.#setUnfolded(true)}
      >
        <span class="lintje-toast__label"
          >Nog ${folded.length} ${folded.length === 1 ? 'melding' : 'meldingen'}</span
        >
        ${renderIcon('functioneel-delta-omlaag', { size: 16 })}
        <span class="lintje-toast__kinds" aria-hidden="true"
          >${counts.map(
            ({ kind, count }) =>
              html`<span class="lintje-toast__kind"
                ><span class="lintje-toast__icon lintje-toast__icon--${kind}"
                  >${renderIcon(statusIcon(KIND_TONE[kind], this.isNewStyle), { size: 16 })}</span
                >${count}</span
              >`,
          )}</span
        >
        ${said ? html`<span class="visually-hidden">: ${said}</span>` : nothing}
      </button>
      <div
        class=${classMap({ 'lintje-toast__foot': true, 'is-off': folding })}
        ?inert=${folding}
        @wheel=${this.#onWheel}
        @touchstart=${this.#onTouchStart}
        @touchmove=${this.#onTouchMove}
      >
        <button
          type="button"
          class="lintje-toast__fold"
          aria-expanded="true"
          @click=${() => this.#setUnfolded(false)}
        >
          <span class="lintje-toast__label">Inklappen</span>
          ${renderIcon('functioneel-delta-omlaag', { size: 16, rotate: 180 })}
        </button>
        <button type="button" class="lintje-toast__all" @click=${this.#closeAll}>
          Alles sluiten
        </button>
      </div>
      <div
        class="lintje-toast__catch"
        hidden
        @wheel=${this.#onWheel}
        @touchstart=${this.#onTouchStart}
        @touchmove=${this.#onTouchMove}
      ></div>`
  }

  readonly #onEntered = (event: AnimationEvent): void => {
    if (event.target === this.#box && event.animationName === 'lintje-toast-drop')
      this.entered = true
  }

  /** The mark, the heading, the message, the action and the close: what goes into the region. */
  private content(): TemplateResult {
    const prefix = html`<span class="visually-hidden">${TOAST_PREFIX[this.kind]}: </span>`
    // On a phone the action stands under the message too, so the text keeps the whole width.
    const under = Boolean(this.heading) || this.#mobile.matches
    const action = this.action
      ? html`<button
          type="button"
          class="lintje-toast__action"
          @click=${() => this.emit('lintje-action')}
        >
          ${this.action}
        </button>`
      : nothing
    return html`<span class="lintje-toast__icon" aria-hidden="true"
        >${renderIcon(statusIcon(KIND_TONE[this.kind], this.isNewStyle), {
          size: 16,
        })}</span
      >
      <span class="lintje-toast__body">
        ${this.heading ? html`<span class="lintje-toast__heading">${prefix}${this.heading}</span>` : nothing}
        <span class="lintje-toast__text">${this.heading ? nothing : prefix}<slot></slot></span>
        ${under ? action : nothing}
      </span>
      ${under ? nothing : action}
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
