/**
 * `<lintje-modal>` — the large window for content: a title, the content and a footer. A question
 * or a short form goes in the small `<lintje-dialog>`.
 *
 * The host holds `open`: Escape, the close button and the scrim only ask. Focus goes to the
 * slotted element with `autofocus`, else the window itself. It is `position: fixed` above the app
 * frame, so no ancestor may carry a `transform`, `filter` or `contain`.
 *
 * Events: `lintje-close` `{ reason: 'escape' | 'scrim' | 'button' }`, `lintje-download-csv`,
 * `lintje-download-png`.
 */
import { html, nothing, type PropertyDeclarations, type TemplateResult } from 'lit'
import { LintjeElement, define } from '../../../core/element'
import { shadowCss } from '../../../core/styles'
import { iconStyles, renderIcon } from '../../../icons/render'
import '../../actions/button/button'
import '../../actions/icon-button/icon-button'
import { focusTarget } from '../../../core/focus'
import { MediaController, MOBILE } from '../../../core/media'
import { AttributeHold } from '../../shared/controls'
import { DialogHold, ScrimClick } from '../../shared/dialog'
import modalCss from './modal.css?inline'
import bandResetCss from '../../shared/band-reset.css?inline'
import dialogCloseCss from '../../shared/dialog-close.css?inline'

export type ModalCloseReason = 'escape' | 'scrim' | 'button'

/** The dialog's name when the host gave no heading. */
const FALLBACK_NAME = 'Venster'

export class LintjeModal extends LintjeElement {
  static override styles = [
    iconStyles,
    shadowCss(dialogCloseCss),
    shadowCss(bandResetCss),
    shadowCss(modalCss),
  ]

  static override properties: PropertyDeclarations = {
    open: { type: Boolean, reflect: true },
    heading: { type: String },
    subtitle: { type: String },
    csv: { type: Boolean },
    png: { type: Boolean },
    footerSlotted: { state: true },
    actionsSlotted: { state: true },
  }

  /** The host owns it; `lintje-close` asks for `false`. */
  open: boolean = false
  /** The dialog's accessible name and its title line; without it the dialog is "Venster". */
  heading: string = ''
  /** Optional secondary text beneath the modal's heading. */
  declare subtitle?: string
  /** The footer's CSV and PNG buttons, for content that can be downloaded. */
  csv: boolean = false
  /** Shows the PNG action, which sends `lintje-download-png` for the host to handle. */
  png: boolean = false

  // The footer is hidden, not unrendered, when empty: an unrendered slot never reports again.
  footerSlotted: boolean = false
  actionsSlotted: boolean = false

  private onActionsSlotChange(event: Event): void {
    this.actionsSlotted =
      (event.target as HTMLSlotElement).assignedElements({ flatten: true }).length > 0
    this.#holdButtons()
  }

  private onFooterSlotChange(event: Event): void {
    const nodes = (event.target as HTMLSlotElement).assignedNodes({ flatten: true })
    this.footerSlotted = nodes.some(
      (node) => node.nodeType !== Node.TEXT_NODE || (node.textContent ?? '').trim() !== '',
    )
  }

  readonly #mobile = new MediaController(this, MOBILE)
  readonly #block = new AttributeHold('block')
  readonly #hold = new DialogHold(() => this.close('escape'))
  readonly #scrim = new ScrimClick()
  #bodySize: ResizeObserver | null = null

  override disconnectedCallback(): void {
    this.#release()
    super.disconnectedCallback()
  }

  protected override updated(): void {
    if (this.open && !this.#hold.held) this.#open()
    else if (!this.open && this.#hold.held) this.#release()
    if (!this.open) return
    this.#holdButtons()
    this.#fit()
  }

  /** On a phone the host's actions stand full width, as the small dialog's. */
  #holdButtons(): void {
    if (!this.open) return
    const buttons = this.querySelectorAll<HTMLElement>(':scope > [slot="actions"]')
    if (this.#mobile.matches) this.#block.apply(buttons, true)
    else this.#block.release()
  }

  /**
   * Writes the room the body may take to `--chart-h-expanded`, before the chart first measures:
   * the scrim's height less its padding, the dialog's edge, header and footer and the body's
   * padding. The dialog is as high as its content, so the room never comes from the body itself:
   * a chart that fills it makes the dialog full height, one with a height of its own a lower one.
   */
  #fit(): void {
    const scrim = this.renderRoot.querySelector<HTMLElement>('.lintje-modal__scrim')
    const dialog = this.renderRoot.querySelector<HTMLElement>('.lintje-modal')
    const body = this.renderRoot.querySelector<HTMLElement>('.lintje-modal__body')
    if (!scrim || !dialog || !body) return
    const px = (element: Element, property: string): number =>
      parseFloat(getComputedStyle(element).getPropertyValue(property)) || 0
    const height = (selector: string): number =>
      dialog.querySelector<HTMLElement>(selector)?.offsetHeight ?? 0
    const room =
      scrim.clientHeight -
      px(scrim, 'padding-top') -
      px(scrim, 'padding-bottom') -
      px(dialog, 'border-top-width') -
      px(dialog, 'border-bottom-width') -
      height('.lintje-modal__header') -
      height('.lintje-modal__footer') -
      px(body, 'padding-top') -
      px(body, 'padding-bottom')
    if (room > 0) body.style.setProperty('--chart-h-expanded', `${Math.floor(room)}px`)
    if (!this.#bodySize && typeof ResizeObserver !== 'undefined') {
      this.#bodySize = new ResizeObserver(() => this.#fit())
      this.#bodySize.observe(scrim)
    }
  }

  private close(reason: ModalCloseReason): void {
    this.emit('lintje-close', { reason })
  }

  #open(): void {
    if (import.meta.env?.DEV && !this.heading.trim()) {
      console.warn(`<lintje-modal> has no heading; its dialog is named "${FALLBACK_NAME}".`)
    }
    const dialog = this.renderRoot.querySelector<HTMLElement>('.lintje-modal')
    if (!dialog) return
    this.#hold.hold(dialog, {
      foot: this.renderRoot.querySelector<HTMLElement>('.lintje-modal__footer'),
    })
    dialog.focus()
    const chosen = this.querySelector<HTMLElement>('[autofocus]')
    if (!chosen) return
    // The chosen element takes the focus once the slotted elements have drawn their own roots.
    const drawn = Array.from(this.querySelectorAll('*'), (element) =>
      'updateComplete' in element ? (element.updateComplete as Promise<unknown>) : null,
    ).filter((promise) => promise !== null)
    void Promise.all(drawn).then(() => {
      if (this.open && this.#hold.isTopmost()) focusTarget(chosen).focus()
    })
  }

  #release(): void {
    if (!this.#hold.held) return
    this.#bodySize?.disconnect()
    this.#bodySize = null
    this.#block.release()
    this.#hold.release()
  }

  protected override render(): TemplateResult | typeof nothing {
    if (!this.open) return nothing
    const named = this.heading.trim() !== ''
    return html`<div
      class="lintje-modal__scrim"
      @pointerdown=${this.#scrim.onPointerDown}
      @pointerup=${this.#scrim.onPointerUp}
      @click=${(event: Event) => {
        if (this.#scrim.hits(event)) this.close('scrim')
      }}
    >
      <div
        class="lintje-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby=${named ? 'lintje-modal-title' : nothing}
        aria-label=${named ? nothing : FALLBACK_NAME}
        tabindex="-1"
      >
        <header class="lintje-modal__header">
          <div class="lintje-modal__heading">
            ${
              named
                ? html`<h2 id="lintje-modal-title" class="lintje-modal__title">${this.heading}</h2>`
                : nothing
            }
            ${
              this.subtitle ? html`<p class="lintje-modal__subtitle">${this.subtitle}</p>` : nothing
            }
          </div>
          <button
            type="button"
            class="lintje-dialog-close lintje-modal__close"
            aria-label=${`${this.heading.trim() || FALLBACK_NAME} sluiten`}
            @click=${() => this.close('button')}
          >
            ${renderIcon('functioneel-kruis', { size: 16 })}
          </button>
        </header>

        <div class="lintje-modal__body"><slot></slot></div>

        <footer
          class="lintje-modal__footer"
          ?hidden=${!this.csv && !this.png && !this.footerSlotted && !this.actionsSlotted}
        >
          <span><slot name="footer" @slotchange=${this.onFooterSlotChange}></slot></span>
          <div class="lintje-modal__actions" ?hidden=${!this.csv && !this.png && !this.actionsSlotted}>
            <slot name="actions" @slotchange=${this.onActionsSlotChange}></slot>
          ${
            this.csv || this.png
              ? html`
                ${
                  this.csv
                    ? html`<lintje-button
                      class="lintje-modal__download"
                      ?block=${this.#mobile.matches}
                      variant="tertiary"
                      size="compact"
                      icon="functioneel-downloaden"
                      accessible-name="CSV downloaden"
                      @click=${() => this.emit('lintje-download-csv')}
                      >CSV</lintje-button
                    >`
                    : nothing
                }
                ${
                  this.png
                    ? html`<lintje-button
                      class="lintje-modal__download"
                      ?block=${this.#mobile.matches}
                      variant="tertiary"
                      size="compact"
                      icon="functioneel-downloaden"
                      accessible-name="PNG downloaden"
                      @click=${() => this.emit('lintje-download-png')}
                      >PNG</lintje-button
                    >`
                    : nothing
                }`
              : nothing
          }
          </div>
        </footer>
      </div>
    </div>`
  }
}

define('lintje-modal', LintjeModal)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-modal': LintjeModal
  }
}
