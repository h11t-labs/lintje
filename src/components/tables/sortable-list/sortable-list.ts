/**
 * `<lintje-sortable-list>` — rows reordered by dragging a grip or with the keyboard.
 *
 * Only the grip starts a drag, so on a phone the list still scrolls under a finger. It reorders
 * its own copy of `items` until the host sends new ones, and tells an order once, when a row is
 * put down at a new place.
 *
 * Events: `lintje-change` `{ value: string[] }` (the ids in order), `lintje-values-change`
 * `{ [name]: value }` (with a `name`), `lintje-checked-change` `{ ids }` (with `checkable`).
 */
import {
  html,
  nothing,
  type PropertyDeclarations,
  type PropertyValues,
  type TemplateResult,
} from 'lit'
import { classMap } from 'lit/directives/class-map.js'
import { repeat } from 'lit/directives/repeat.js'
import { LintjeElement, define } from '../../../core/element'
import { durationMs } from '../../../core/motion'
import { styleProps } from '../../../core/style-props'
import { shadowCss } from '../../../core/styles'
import { iconStyles, renderIcon } from '../../../icons/render'
import '../../feedback/empty-state/empty-state'
import '../../inputs/checkbox/checkbox'
import { LiveMessage } from '../../shared/live-message'
import sortableListCss from './sortable-list.css?inline'
import { answerEscape, isFreshEscape } from '../../../core/escape'

export interface SortableItem {
  id: string
  label: string
  /** With `checkable`: whether the box is ticked. */
  checked?: boolean
  /** With `checkable`: a muted line under the name, as a checkbox's hint, and its description. */
  hint?: string
  /**
   * The name of a slot that takes the label's place: the host's own content (a picture). The
   * label still names the grip. With `checkable` the box keeps its label and the slot follows it.
   */
  slot?: string
}

export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  const target = Math.max(0, Math.min(list.length - 1, to))
  if (from === target || from < 0 || from >= list.length) return [...list]
  const next = [...list]
  const [entry] = next.splice(from, 1)
  next.splice(target, 0, entry as T)
  return next
}

/**
 * Where a dragged row lands: how many of the other rows (`middles`, top to bottom) are above it.
 * A row gives way once the dragged row covers half of it, the same going up as going down: the
 * rows above are passed by its `top` edge, the rows below by its `bottom`.
 */
export function dropIndex(
  middles: readonly number[],
  from: number,
  top: number,
  bottom: number,
): number {
  let index = 0
  while (index < middles.length && middles[index]! < (index < from ? top : bottom)) index++
  return index
}

/** How far a pointer may wander, in px, and still count as a tap rather than a drag. */
const TAP_SLOP = 4

interface Drag {
  id: string
  from: number
  to: number
  startY: number
  dy: number
  /** The dragged row's edges where it was picked up. */
  top: number
  bottom: number
  middles: number[]
  /** How far a row moves to make room: its height and the gap. */
  step: number
  /** Whether the grip had the focus before the press, which cancels the browser's own focus. */
  focused: boolean
  pointerId: number
}

export class LintjeSortableList extends LintjeElement {
  static override styles = [iconStyles, shadowCss(sortableListCss)]

  static override properties: PropertyDeclarations = {
    items: { attribute: false },
    name: { type: String },
    label: { type: String },
    checkable: { type: Boolean, reflect: true },
    emptyText: { type: String, attribute: 'empty-text' },
    order: { state: true },
    grabbed: { state: true },
    drag: { state: true },
    landing: { state: true },
  }

  items: SortableItem[] = []
  /** The filter key. Without it an order is only told to the component that drew the list. */
  name: string = ''
  declare label?: string
  /** The line that stands without items. */
  emptyText: string = 'Er is nog niets om te ordenen.'
  /** A checkbox in every row, labelled with the row's name. */
  checkable: boolean = false
  protected order: SortableItem[] = []
  protected grabbed: { id: string; from: number } | null = null
  protected drag: Drag | null = null
  readonly #message = new LiveMessage(this)
  /** The grip pressed while a row is in the hand, until its click. */
  #pressed: string | null = null
  /** The row that was put down, lifted until it has slid into its place. */
  protected landing: string | null = null
  #landed?: ReturnType<typeof setTimeout>

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed)
    if (changed.has('items')) this.order = this.items.map((item) => ({ ...item }))
  }

  override disconnectedCallback(): void {
    clearTimeout(this.#landed)
    document.removeEventListener('keydown', this.onDragKey, true)
    super.disconnectedCallback()
  }

  private indexOf(id: string): number {
    return this.order.findIndex((item) => item.id === id)
  }

  private place(index: number): string {
    return `Plaats ${index + 1} van ${this.order.length}.`
  }

  private commit(moved: boolean): void {
    if (!moved) return
    const ids = this.order.map((item) => item.id)
    this.emitLocal('lintje-change', { value: ids })
    if (this.name) this.emit('lintje-values-change', { [this.name]: ids })
  }

  private async focusGrip(id: string): Promise<void> {
    await this.updateComplete
    const grip = [
      ...this.renderRoot.querySelectorAll<HTMLElement>('.lintje-sortable-list__grip'),
    ].find((element) => element.dataset.id === id)
    grip?.focus()
  }

  /* --- Keyboard ------------------------------------------------------------ */

  private pickUp(item: SortableItem): void {
    const from = this.indexOf(item.id)
    this.grabbed = { id: item.id, from }
    this.#message.say(`${item.label} opgepakt. ${this.place(from)}`)
  }

  private putDown(item: SortableItem): void {
    if (!this.grabbed) return
    const at = this.indexOf(item.id)
    this.#message.say(`${item.label} neergelegd op plaats ${at + 1}.`)
    const moved = at !== this.grabbed.from
    this.grabbed = null
    this.commit(moved)
  }

  private putBack(item: SortableItem): void {
    if (!this.grabbed) return
    const { from } = this.grabbed
    this.land(item.id, () => {
      this.order = moveItem(this.order, this.indexOf(item.id), from)
      this.#message.say(`${item.label} teruggezet op plaats ${from + 1}.`)
      this.grabbed = null
    })
    void this.focusGrip(item.id)
  }

  /** Puts the row in the hand down at the place of `target`'s row. */
  private dropAt(target: SortableItem): void {
    const grabbed = this.grabbed
    if (!grabbed) return
    const held = this.order[this.indexOf(grabbed.id)]
    if (!held) return
    this.land(held.id, () => {
      this.order = moveItem(this.order, this.indexOf(held.id), this.indexOf(target.id))
      this.putDown(held)
    })
    void this.focusGrip(held.id)
  }

  private onGripKeydown(event: KeyboardEvent, item: SortableItem): void {
    const holding = this.grabbed?.id === item.id
    switch (event.key) {
      case ' ':
      case 'Enter':
        if (holding) this.putDown(item)
        else this.pickUp(item)
        break
      case 'ArrowUp':
      case 'ArrowDown': {
        if (!holding) return
        const at = this.indexOf(item.id)
        const to = Math.max(
          0,
          Math.min(this.order.length - 1, at + (event.key === 'ArrowUp' ? -1 : 1)),
        )
        if (to !== at) {
          void this.slide(() => {
            this.order = moveItem(this.order, at, to)
          })
          void this.focusGrip(item.id)
        }
        this.#message.say(this.place(to))
        break
      }
      case 'Escape':
        if (!holding || !isFreshEscape(event)) return
        this.putBack(item)
        break
      default:
        return
    }
    event.preventDefault()
    event.stopPropagation()
  }

  private onGripBlur(item: SortableItem): void {
    if (this.grabbed?.id !== item.id) return
    // A move re-renders the grip; it is focused again at once, so only a real leave counts.
    requestAnimationFrame(() => {
      const active = this.renderRoot instanceof ShadowRoot ? this.renderRoot.activeElement : null
      if (this.grabbed?.id === item.id && (active as HTMLElement | null)?.dataset.id !== item.id) {
        this.putDown(item)
      }
    })
  }

  /* --- Pointer ------------------------------------------------------------- */

  private onPointerDown(event: PointerEvent, item: SortableItem): void {
    this.#pressed = null
    if (event.button !== 0) return
    if (this.grabbed) {
      // The grip in the hand keeps the focus, so its blur does not put the row down; the click
      // on this grip does, and a release beside it changes nothing.
      event.preventDefault()
      this.#pressed = item.id
      return
    }
    const rows = [...this.renderRoot.querySelectorAll<HTMLElement>('.lintje-sortable-list__row')]
    const from = this.indexOf(item.id)
    const boxes = rows.map((row) => row.getBoundingClientRect())
    const middles = boxes
      .filter((_, index) => index !== from)
      .map((box) => box.top + box.height / 2)
    const step = boxes.length > 1 ? boxes[1]!.top - boxes[0]!.top : 0
    const target = event.currentTarget as HTMLElement
    const focused = target.matches(':focus')
    target.setPointerCapture?.(event.pointerId)
    event.preventDefault()
    this.drag = {
      id: item.id,
      from,
      to: from,
      startY: event.clientY,
      dy: 0,
      top: boxes[from]!.top,
      bottom: boxes[from]!.bottom,
      middles,
      step,
      focused,
      pointerId: event.pointerId,
    }
    // Escape puts the rows back during the drag, wherever the focus is.
    document.addEventListener('keydown', this.onDragKey, true)
    this.#message.say(`${item.label} opgepakt. ${this.place(from)}`)
  }

  private onPointerMove(event: PointerEvent): void {
    const drag = this.drag
    if (!drag || event.pointerId !== drag.pointerId) return
    const dy = event.clientY - drag.startY
    const to = dropIndex(drag.middles, drag.from, drag.top + dy, drag.bottom + dy)
    if (to !== drag.to) this.#message.say(this.place(to))
    this.drag = { ...drag, dy, to }
  }

  private onPointerUp(event: PointerEvent, item: SortableItem): void {
    const drag = this.drag
    if (!drag || event.pointerId !== drag.pointerId) return
    document.removeEventListener('keydown', this.onDragKey, true)
    if (drag.to === drag.from && Math.abs(drag.dy) < TAP_SLOP) {
      this.drag = null
      this.pickUp(item)
      void this.focusGrip(item.id)
      return
    }
    this.order = moveItem(this.order, drag.from, drag.to)
    this.#message.say(`${item.label} neergelegd op plaats ${drag.to + 1}.`)
    this.drag = null
    this.commit(drag.to !== drag.from)
    // A grip that had the focus keeps it through the move; one that had none gets none.
    if (drag.focused) void this.focusGrip(item.id)
  }

  private onGripClick(item: SortableItem): void {
    const pressed = this.#pressed
    this.#pressed = null
    if (pressed === item.id) this.dropAt(item)
  }

  /** A drag that is cancelled puts every row back and tells nothing. */
  private cancelDrag(): void {
    document.removeEventListener('keydown', this.onDragKey, true)
    if (!this.drag) return
    this.drag = null
    this.#message.clear()
  }

  private readonly onDragKey = (event: KeyboardEvent): void => {
    if (!isFreshEscape(event) || !this.drag) return
    // Stopped: the Escape ends the drag and closes no window around it.
    answerEscape(event)
    event.stopPropagation()
    this.cancelDrag()
  }

  private onPointerCancel(): void {
    this.#pressed = null
    this.cancelDrag()
  }

  /* --- Boxes --------------------------------------------------------------- */

  private onCheck(event: CustomEvent<{ value: boolean }>, item: SortableItem): void {
    // The box has no name: its lintje-change is for this list alone.
    event.stopPropagation()
    this.order = this.order.map((entry) =>
      entry.id === item.id ? { ...entry, checked: event.detail.value } : entry,
    )
    this.emit('lintje-checked-change', {
      ids: this.order.filter((entry) => entry.checked).map((entry) => entry.id),
    })
  }

  /* --- Motion -------------------------------------------------------------- */

  private rows(): HTMLElement[] {
    return [...this.renderRoot.querySelectorAll<HTMLElement>('.lintje-sortable-list__row')]
  }

  /**
   * Changes the order, and the rows slide from where they stood to their new place: inverted on
   * `translate`, which the drag's `transform` leaves alone, and let go on the row's transition.
   */
  private async slide(change: () => void): Promise<void> {
    const before = new Map(
      this.rows().map((row) => [row.dataset.id, row.getBoundingClientRect().top]),
    )
    change()
    await this.updateComplete
    const rows = this.rows()
    for (const row of rows) {
      row.style.setProperty('transition', 'none')
      row.style.removeProperty('translate')
    }
    const shifts = rows.map((row) => {
      const top = before.get(row.dataset.id)
      return top === undefined ? 0 : top - row.getBoundingClientRect().top
    })
    rows.forEach((row, index) => {
      if (shifts[index]) row.style.setProperty('translate', `0 ${shifts[index]}px`)
    })
    // The shifted place is styled before the transition comes back, so it runs from there.
    void rows[0]?.offsetHeight
    for (const row of rows) {
      row.style.removeProperty('transition')
      row.style.removeProperty('translate')
    }
  }

  /** A slide after which the row `id` keeps its lifted look until it has landed. */
  private land(id: string, change: () => void): void {
    this.landing = id
    clearTimeout(this.#landed)
    void this.slide(change).then(() => {
      this.#landed = setTimeout(() => (this.landing = null), durationMs(this, '--dur-base'))
    })
  }

  /* --- Drawing ------------------------------------------------------------- */

  /** How far a row stands from its place while another is dragged: it makes room for the drop. */
  private offset(index: number): number | null {
    const drag = this.drag
    if (!drag) return null
    if (index === drag.from) return drag.dy
    if (drag.from < index && index <= drag.to) return -drag.step
    if (drag.to <= index && index < drag.from) return drag.step
    return 0
  }

  private row(item: SortableItem, index: number): TemplateResult {
    const dragging = this.drag?.id === item.id
    const lifted = dragging || this.grabbed?.id === item.id
    const offset = this.offset(index)
    return html`<li
      data-id=${item.id}
      class=${classMap({
        'lintje-sortable-list__row': true,
        'is-lifted': lifted || this.landing === item.id,
        'is-dragging': dragging,
      })}
      ${styleProps({ transform: offset ? `translateY(${offset}px)` : null })}
    >
      <button
        type="button"
        class="lintje-sortable-list__grip"
        data-id=${item.id}
        aria-label=${`${item.label} verplaatsen`}
        aria-pressed=${lifted ? 'true' : 'false'}
        aria-describedby="lintje-sortable-list-help"
        @keydown=${(event: KeyboardEvent) => this.onGripKeydown(event, item)}
        @blur=${() => this.onGripBlur(item)}
        @pointerdown=${(event: PointerEvent) => this.onPointerDown(event, item)}
        @mousedown=${(event: MouseEvent) => {
          // Where a browser still sends it, the grip in the hand keeps the focus here too.
          if (this.grabbed) event.preventDefault()
        }}
        @pointermove=${(event: PointerEvent) => this.onPointerMove(event)}
        @pointerup=${(event: PointerEvent) => this.onPointerUp(event, item)}
        @pointercancel=${() => this.onPointerCancel()}
        @click=${() => this.onGripClick(item)}
      >
        ${renderIcon('functioneel-sleep', { size: 16 })}
      </button>
      ${
        this.checkable
          ? html`<lintje-checkbox
              class="lintje-sortable-list__check"
              label=${item.label}
              hint=${item.hint ?? nothing}
              ?checked=${Boolean(item.checked)}
              @lintje-change=${(event: CustomEvent<{ value: boolean }>) => this.onCheck(event, item)}
            ></lintje-checkbox>`
          : item.slot
            ? nothing
            : html`<span class="lintje-sortable-list__label">${item.label}</span>`
      }
      ${
        item.slot
          ? html`<span class="lintje-sortable-list__slot"><slot name=${item.slot}></slot></span>`
          : nothing
      }
    </li>`
  }

  protected override render(): TemplateResult {
    // Without items a line, not an empty list.
    if (!this.order.length)
      return html`<lintje-empty-state compact text=${this.emptyText}></lintje-empty-state>`
    return html`<div
      class=${classMap({ 'lintje-sortable-list': true, 'is-sorting': this.drag !== null })}
    >
      <ul class="lintje-sortable-list__rows" role="list" aria-label=${this.label ?? nothing}>
        ${repeat(
          this.order,
          (item) => item.id,
          (item, index) => this.row(item, index),
        )}
      </ul>
      <p id="lintje-sortable-list-help" class="visually-hidden">
        Spatie of Enter pakt op, pijl omhoog en omlaag verplaatsen, spatie of Enter legt neer,
        Escape zet terug. Of tik op de greep en daarna op de greep van de plaats waar de rij
        heen moet.
      </p>
      <p class="visually-hidden" role="status">${this.#message.text}</p>
    </div>`
  }
}

define('lintje-sortable-list', LintjeSortableList)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-sortable-list': LintjeSortableList
  }
}
