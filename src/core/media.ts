/**
 * A media query as a Lit reactive controller (viewport decisions, rule 9). One `MediaQueryList`
 * per query string is shared by every controller.
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit'
import { deepActiveElement, landFocus, standsIn } from './focus'

/** Below this the views take their phone representation (rule 9); on screen only, so paper keeps the desktop form. */
export const MOBILE = 'screen and (max-width: 767px)'

/** From here the menu can be pinned. The frame's markup changes at both breakpoints. */
export const WIDE = '(min-width: 1440px)'

const lists = new Map<string, MediaQueryList>()

/** The elements that held the focus when a query changed, landed together. */
let landing: { active: HTMLElement; host: HTMLElement }[] = []

/**
 * Lands the focus a frame after a change, when the elements' redraws (microtasks) are done. The
 * innermost element goes first: a shell around a split pane would land it on its skip link.
 */
function landLater(active: HTMLElement, host: HTMLElement): void {
  landing.push({ active, host })
  if (landing.length > 1) return
  requestAnimationFrame(() => {
    const entries = landing
    landing = []
    entries.sort((a, b) => (standsIn(a.host, b.host) ? -1 : standsIn(b.host, a.host) ? 1 : 0))
    entries.some(({ active, host }) => host.isConnected && landFocus(active, host))
  })
}

function listFor(query: string): MediaQueryList | null {
  if (typeof matchMedia === 'undefined') return null
  let list = lists.get(query)
  if (!list) {
    list = matchMedia(query)
    lists.set(query, list)
  }
  return list
}

export class MediaController implements ReactiveController {
  /** Whether the query matches right now. */
  matches: boolean

  readonly #host: ReactiveControllerHost
  readonly #list: MediaQueryList | null
  readonly #onChange = (event: MediaQueryListEvent): void => {
    if (this.matches === event.matches) return
    this.matches = event.matches
    // The other view may take away the control with the focus: it lands in the element, not on
    // `body`. Read now, before any element redraws; landed once every element is drawn.
    const host = this.#host
    const active = deepActiveElement()
    this.#host.requestUpdate()
    if (host instanceof HTMLElement && active && standsIn(active, host)) landLater(active, host)
  }

  constructor(host: ReactiveControllerHost, query: string = MOBILE) {
    this.#host = host
    this.#list = listFor(query)
    this.matches = this.#list?.matches ?? false
    host.addController(this)
  }

  hostConnected(): void {
    // Between disconnect and reconnect the viewport may have changed.
    if (!this.#list) return
    this.matches = this.#list.matches
    this.#list.addEventListener('change', this.#onChange)
  }

  hostDisconnected(): void {
    this.#list?.removeEventListener('change', this.#onChange)
  }
}
