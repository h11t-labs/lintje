import type { ReactiveControllerHost } from 'lit'

/** A nested scroller can move the anchor without resizing it. Measure at most once per frame. */
export class OverlayPosition {
  #frame = 0

  constructor(
    private readonly host: ReactiveControllerHost & HTMLElement & { open: boolean },
    private readonly measure: () => void,
  ) {
    host.addController(this)
  }

  readonly schedule = (): void => {
    if (!this.host.isConnected || !this.host.open || this.#frame) return
    this.#frame = requestAnimationFrame(() => {
      this.#frame = 0
      if (this.host.open) this.measure()
    })
  }

  hostConnected(): void {
    window.addEventListener('scroll', this.schedule, { capture: true, passive: true })
    window.addEventListener('resize', this.schedule)
    // Moved on the page while open: the anchor stands elsewhere.
    this.schedule()
  }

  hostDisconnected(): void {
    window.removeEventListener('scroll', this.schedule, { capture: true })
    window.removeEventListener('resize', this.schedule)
    if (this.#frame) cancelAnimationFrame(this.#frame)
    this.#frame = 0
  }
}
