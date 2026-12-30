/**
 * Keeps the keyboard inside an open dialog and gives the focus back to its opener; when the opener
 * is gone, to the page's content.
 *
 * Focusables are counted at key time, through the composed tree (slots and shadow roots), and
 * skip anything not rendered or `visibility: hidden`. Traps stack: only the topmost acts, so
 * one Escape closes one dialog (`isTopmost()`). A popup that is no dialog asks
 * `ownsEscape(this)` (`core/focus.ts`). An element that stands beside every
 * window (`standBeside()`, a toast) takes the focus too: Tab passes through it after the window.
 */

import { deepActiveElement, focusTarget, standsIn, tabbables } from '../../core/focus'

/** Whether `node` stands inside `container` in the composed tree, slotted content included. */
function composedContains(container: Element, node: Node | null): boolean {
  const slotted = Array.from(container.querySelectorAll('slot'), (slot) =>
    slot.assignedElements({ flatten: true }),
  ).flat()
  while (node) {
    if (node === container || slotted.includes(node as Element)) return true
    node = node.parentNode ?? (node instanceof ShadowRoot ? node.host : null)
  }
  return false
}

/**
 * The stops Tab really makes: a group of radio buttons is one, its checked button or else its
 * first, as the browser steps.
 */
function radioStops(list: HTMLElement[]): HTMLElement[] {
  const isRadio = (element: HTMLElement): element is HTMLInputElement =>
    element instanceof HTMLInputElement && element.type === 'radio' && element.name !== ''
  return list.filter((element) => {
    if (!isRadio(element)) return true
    const group = list
      .filter(isRadio)
      .filter(
        (other) =>
          other.name === element.name &&
          other.form === element.form &&
          other.getRootNode() === element.getRootNode(),
      )
    return (group.find((radio) => radio.checked) ?? group[0]) === element
  })
}

/** A box that scrolls with nothing to focus in it: Chromium and Firefox stop Tab on it too. */
function scrollStop(element: HTMLElement): boolean {
  if (element.hasAttribute('tabindex')) return false
  const tall = element.scrollHeight > element.clientHeight
  const wide = element.scrollWidth > element.clientWidth
  if (!tall && !wide) return false
  const style = getComputedStyle(element)
  const scrolls = (value: string): boolean => value === 'auto' || value === 'scroll'
  if (!(tall && scrolls(style.overflowY)) && !(wide && scrolls(style.overflowX))) return false
  return tabbables(element.shadowRoot ?? element).length === 0
}

/** The stops of the window in Tab's order: its controls, a scroller, a radio group as one. */
const stops = (container: ParentNode): HTMLElement[] => radioStops(tabbables(container, scrollStop))

/** Focuses the first of `list` that takes it: a scroller does not in WebKit. */
function focusOneOf(list: HTMLElement[]): void {
  for (const stop of list) {
    stop.focus()
    if (deepActiveElement() === stop) return
  }
}

/**
 * The page's content, where the focus goes when the opener has left: the shell's `focusContent()`,
 * as its skip link, else the nearest `<main>` from `from` outwards.
 */
function focusContent(from: Node): void {
  const shell = document.querySelector('lintje-shell') as
    | (HTMLElement & { focusContent?: () => void })
    | null
  if (typeof shell?.focusContent === 'function') return shell.focusContent()
  for (let root = from.getRootNode(); ;) {
    const main = (root as ParentNode).querySelector?.<HTMLElement>('main')
    if (main) return main.focus()
    if (!(root instanceof ShadowRoot)) return
    root = root.host.getRootNode()
  }
}

/** The active traps, oldest first. */
const stack: FocusTrap[] = []

/** What stands above every window and stays in reach while one is open, in arrival order. */
const besides = new Set<HTMLElement>()

/** Lets `element` take the focus while a window is open; the returned function ends that. */
export function standBeside(element: HTMLElement): () => void {
  besides.add(element)
  return () => besides.delete(element)
}

const beside = (node: Node | null): boolean =>
  node !== null && Array.from(besides).some((element) => standsIn(node, element))

export class FocusTrap {
  #container: HTMLElement | null = null
  /** Its own opener, then those of the windows it opened over: they may close before it does. */
  #openers: (HTMLElement | null)[] = []
  /** What stood on it when it left the page: moved, it comes back under that. */
  #above: FocusTrap | null = null
  /** A Tab the browser takes, left to it: a step out of the window wraps around instead. */
  #stepping: 'forward' | 'back' | null = null

  isTopmost(): boolean {
    return this.#container !== null && stack[stack.length - 1] === this
  }

  // Only the real first and last stops wrap: from anything else inside, the browser takes the
  // step, as from a radio button or a scroller it made a stop.
  // The window and each element beside it are a group; Tab steps from group to group, around.
  readonly #onKeyDown = (event: KeyboardEvent): void => {
    const container = this.#container
    if (event.key !== 'Tab' || !container?.isConnected || !this.isTopmost()) return
    const list = stops(container)
    // An element beside the window that stands inside it is already among its stops.
    const groups = [
      { root: container as Element, list },
      ...Array.from(besides)
        .filter((root) => !standsIn(root, container))
        .map((root) => ({ root, list: stops(root.shadowRoot ?? root) })),
    ].filter((group) => group.list.length > 0)
    if (groups.length === 0) {
      event.preventDefault()
      container.focus()
      return
    }
    const active = deepActiveElement()
    const at = active ? groups.findIndex((group) => standsIn(active, group.root)) : -1
    const group = groups[Math.max(at, 0)]!
    const next = (by: number): HTMLElement[] =>
      groups[(Math.max(at, 0) + by + groups.length) % groups.length]!.list
    // From outside every group (or the window without stops), Shift+Tab ends on the window's
    // last stop, else the last group's; Tab starts at the first group.
    const last = list.length > 0 ? list : groups.at(-1)!.list
    if (event.shiftKey && (at < 0 || active === group.root || active === group.list[0])) {
      event.preventDefault()
      focusOneOf([...(at < 0 ? last : next(-1))].reverse())
    } else if (!event.shiftKey && (at < 0 || active === group.list.at(-1))) {
      event.preventDefault()
      focusOneOf(at < 0 ? groups[0]!.list : next(1))
    } else {
      this.#stepping = event.shiftKey ? 'back' : 'forward'
      requestAnimationFrame(() => (this.#stepping = null))
    }
  }

  readonly #onFocusIn = (): void => {
    const container = this.#container
    if (!container?.isConnected || !this.isTopmost()) return
    const stepping = this.#stepping
    this.#stepping = null
    const active = deepActiveElement()
    if (composedContains(container, active) || beside(active)) return
    // A stop the trap does not know made the browser step out: around, as from the end.
    if (stepping)
      focusOneOf(stepping === 'back' ? [...stops(container)].reverse() : stops(container))
    else container.focus()
  }

  /**
   * Remembers the focused element and focuses `container`, or `focus` when it is an element;
   * `false` leaves the focus. Activated again while active, it keeps the original opener.
   */
  activate(container: HTMLElement, { focus = true }: { focus?: boolean | HTMLElement } = {}): void {
    const below = stack.at(-1)
    const openers = this.#container
      ? this.#openers
      : [deepActiveElement(), ...(below ? below.#openers : [])]
    if (this.#container) this.deactivate(false)
    this.#openers = openers
    this.#container = container
    const over = this.#above ? stack.indexOf(this.#above) : -1
    this.#above = null
    if (over < 0) stack.push(this)
    else stack.splice(over, 0, this)
    document.addEventListener('keydown', this.#onKeyDown)
    document.addEventListener('focusin', this.#onFocusIn)
    // Back under another window: the focus is that one's.
    if (over >= 0) return
    if (focus instanceof HTMLElement) focusTarget(focus).focus()
    else if (focus) container.focus()
  }

  /**
   * Stops and, unless `restore` is false, refocuses the opener; when that does not take the focus
   * (removed, hidden, disabled), the opener of the window below does, else the page's content.
   * From mid-stack it leaves the focus in the window on top.
   */
  deactivate(restore: boolean = true): void {
    const container = this.#container
    if (!container) return
    document.removeEventListener('keydown', this.#onKeyDown)
    document.removeEventListener('focusin', this.#onFocusIn)
    const at = stack.indexOf(this)
    if (at !== -1) stack.splice(at, 1)
    // A move on the page connects it again in this same task; opened later it is on top.
    this.#above = stack[at] ?? null
    if (this.#above) setTimeout(() => (this.#above = null))
    this.#container = null
    const openers = this.#openers
    this.#openers = []
    if (!restore || at < stack.length) return
    // Over a window that still stands, the focus stays in that window.
    const next = stack.at(-1)
    const under = next ? next.#container : null
    // Opened with nothing focused (`/` on the page), there is nothing to give back.
    if (!under && !openers.some((opener) => opener && opener !== document.body)) return
    for (const opener of openers) {
      if (!opener?.isConnected || opener === document.body) continue
      if (under && !composedContains(under, opener) && !beside(opener)) continue
      // WebKit focuses a button that stood in a window closed just before, though nothing draws it.
      if (opener.checkVisibility?.() === false) continue
      opener.focus()
      if (deepActiveElement() === opener) return
    }
    if (under) under.focus()
    else focusContent(container)
  }
}
