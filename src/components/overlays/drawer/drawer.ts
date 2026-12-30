/**
 * `<lintje-drawer>` — a side panel over the page, for a detail or a short form, from the right
 * or (`side="left"`) the left, with the one corner of the new house style (`--radius-corner`)
 * at its top towards the page.
 *
 * The host holds `open` and puts its buttons in `actions`, a sentence about the result in
 * `footer`. Buttons in `footer` still stand in the button row until 1.0.0 (deprecated, with a
 * warning in development). Escape, the close button and the scrim only ask. While `busy` none of
 * them asks. Focus goes to the slotted element with `autofocus`, else the first field, else the
 * close button. Below 768 px the buttons stack with the last on top, as in `<lintje-dialog>`: put
 * the safe one first.
 *
 * Events: `lintje-close` `{ reason: 'escape' | 'button' | 'scrim' }`.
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
import { shadowCss } from '../../../core/styles'
import { iconStyles, renderIcon } from '../../../icons/render'
import { AttributeHold, PropertyHold, isFree } from '../../shared/controls'
import { DialogHold } from '../../shared/dialog'
import { focusTarget, tabbables } from '../../../core/focus'
import drawerCss from './drawer.css?inline'
import bandResetCss from '../../shared/band-reset.css?inline'
import dialogCloseCss from '../../shared/dialog-close.css?inline'

export type DrawerCloseReason = 'escape' | 'button' | 'scrim'

// A field to type in, as the dialog's: a checkbox or a switch first would turn on a stray Space.
const FIELD =
  'input:not([type="hidden"], [type="checkbox"], [type="radio"]), select, textarea, [contenteditable]'
/** The dialog's name when the host gave no heading. */
const FALLBACK_NAME = 'Zijpaneel'
// The buttons a host put in `footer` before it held a sentence.
const LEGACY_BUTTON = 'lintje-button, lintje-menu-button, lintje-copy-button, button'

/** Whether a slot holds anything but white space and hidden elements. */
function filled(slot: HTMLSlotElement | null): boolean {
  return (slot?.assignedNodes({ flatten: true }) ?? []).some((node) =>
    node.nodeType === Node.TEXT_NODE
      ? (node.textContent ?? '').trim() !== ''
      : !(node instanceof HTMLElement && node.hidden),
  )
}

export class LintjeDrawer extends LintjeElement {
  static override styles = [
    iconStyles,
    shadowCss(dialogCloseCss),
    shadowCss(bandResetCss),
    shadowCss(drawerCss),
  ]

  static override properties: PropertyDeclarations = {
    open: { type: Boolean, reflect: true },
    side: { type: String, reflect: true },
    heading: { type: String },
    subtitle: { type: String },
    busy: { type: Boolean, reflect: true },
    footerSlotted: { state: true },
    actionsSlotted: { state: true },
    noteSlotted: { state: true },
    legacyFooter: { state: true },
  }

  /**
   * The host's: the drawer only asks to be closed. Whether unsaved input needs confirming first
   * is the host's call.
   */
  open: boolean = false
  /** The edge it slides in from; `right` unless the host says `left`. */
  side: 'right' | 'left' = 'right'
  /** The title and the dialog's accessible name; without it the dialog is "Zijpaneel". */
  heading: string = ''
  /** Optional secondary text beneath the drawer's heading. */
  declare subtitle?: string
  /**
   * Saving: nothing asks to close, the last primary or danger button in `actions` (until 1.0.0
   * also in `footer`) turns busy and the others disabled.
   */
  busy: boolean = false
  /** Whether the foot shows at all: a sentence, buttons or both. */
  protected footerSlotted: boolean = false
  protected actionsSlotted: boolean = false
  protected noteSlotted: boolean = false
  /** Only buttons in `footer`: they stand in the button row, as before `actions`. */
  protected legacyFooter: boolean = false
  #warnedFooter = false

  /** Only the dialog on top answers Escape: a confirmation over the drawer goes first. */
  readonly #hold = new DialogHold(() => this.close('escape'))
  readonly #mobile = new MediaController(this, MOBILE)
  readonly #busy = new PropertyHold('busy')
  readonly #disabled = new PropertyHold('disabled')
  readonly #block = new AttributeHold('block')

  private close(reason: DrawerCloseReason): void {
    if (this.busy) return
    this.emit('lintje-close', { reason })
  }

  private get panel(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>('.lintje-drawer')
  }

  private get buttons(): HTMLElement[] {
    return Array.from(
      this.querySelectorAll<HTMLElement>(
        ':scope > lintje-button[slot="actions"], :scope > lintje-button[slot="footer"]',
      ),
    )
  }

  #legacy(nodes: Element[]): boolean {
    return nodes.length > 0 && nodes.every((node) => node.matches(LEGACY_BUTTON))
  }

  private onFooterSlotChange(): void {
    const footer = this.renderRoot.querySelector<HTMLSlotElement>('slot[name="footer"]')
    const actions = this.renderRoot.querySelector<HTMLSlotElement>('slot[name="actions"]')
    this.noteSlotted = filled(footer)
    this.actionsSlotted = filled(actions)
    this.footerSlotted = this.noteSlotted || this.actionsSlotted
    const text = (footer?.assignedNodes({ flatten: true }) ?? []).some(
      (node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? '').trim() !== '',
    )
    this.legacyFooter = !text && this.#legacy(footer?.assignedElements({ flatten: true }) ?? [])
    this.#warnLegacy()
    this.#holdButtons()
  }

  #warnLegacy(): void {
    if (!this.legacyFooter || this.#warnedFooter || !import.meta.env?.DEV) return
    this.#warnedFooter = true
    console.warn(
      '<lintje-drawer>: buttons in slot "footer" are deprecated; put them in "actions". They stay in the button row until 1.0.0.',
    )
  }

  /** Read once on opening, before the slot exists to report; `slotchange` keeps it current. */
  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed)
    if (changed.has('open') && this.open) {
      this.footerSlotted =
        this.querySelector(':scope > [slot="footer"], :scope > [slot="actions"]') !== null
      this.actionsSlotted = this.querySelector(':scope > [slot="actions"]') !== null
      this.noteSlotted = this.querySelector(':scope > [slot="footer"]') !== null
      this.legacyFooter = this.#legacy([...this.querySelectorAll(':scope > [slot="footer"]')])
    }
  }

  override connectedCallback(): void {
    super.connectedCallback()
    // Moved on the page while open: the disconnect let go of the focus, Escape and the scroll.
    if (this.open && this.hasUpdated) this.requestUpdate()
  }

  override disconnectedCallback(): void {
    this.#release()
    super.disconnectedCallback()
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed)
    if (this.open && !this.#hold.held) this.#open()
    else if (!this.open && this.#hold.held) this.#release()
    this.#holdButtons()
  }

  private focusFirst(): void {
    const panel = this.panel
    if (!panel) return
    const chosen = this.querySelector<HTMLElement>('[autofocus]')
    if (chosen) return focusTarget(chosen).focus()
    const body = this.renderRoot.querySelector('.lintje-drawer__body')
    const field = body ? tabbables(body).find((element) => element.matches(FIELD)) : undefined
    const close = this.renderRoot.querySelector<HTMLElement>('.lintje-drawer__close')
    ;(field ?? close ?? panel).focus()
  }

  #open(): void {
    if (import.meta.env?.DEV && !this.heading.trim()) {
      console.warn('<lintje-drawer> has no heading; its dialog is named "Zijpaneel".')
    }
    const panel = this.panel
    // Held first so the trap records the opener; focus moves once slotted fields have drawn.
    const foot = this.renderRoot.querySelector<HTMLElement>('.lintje-drawer__footer')
    if (panel) this.#hold.hold(panel, { foot })
    const drawn = Array.from(this.querySelectorAll('*'), (element) =>
      'updateComplete' in element ? (element.updateComplete as Promise<unknown>) : null,
    ).filter((promise) => promise !== null)
    void Promise.all(drawn).then(() => {
      if (this.open && this.#hold.isTopmost()) this.focusFirst()
    })
  }

  #release(): void {
    this.#hold.release()
    this.#busy.release()
    this.#disabled.release()
    this.#block.release()
  }

  /** The dialog's hold. */
  #holdButtons(): void {
    if (!this.open) return
    const buttons = this.buttons
    if (this.busy) {
      const answers = buttons.filter((button) =>
        ['primary', 'danger'].includes(button.getAttribute('variant') ?? ''),
      )
      const answer = answers.at(-1) ?? buttons.at(-1)
      this.#busy.apply(
        [answer].filter((button) => button !== undefined).filter(isFree('busy')),
        true,
      )
      this.#disabled.apply(
        buttons.filter((button) => button !== answer).filter(isFree('disabled')),
        true,
      )
    } else {
      this.#busy.release()
      this.#disabled.release()
    }
    if (this.#mobile.matches) this.#block.apply(buttons, true)
    else this.#block.release()
  }

  protected override render(): TemplateResult | typeof nothing {
    if (!this.open) return nothing
    const named = this.heading.trim() !== ''
    return html`<div class="lintje-drawer__scrim" @click=${() => this.close('scrim')}></div>
      <div
        class="lintje-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby=${named ? 'lintje-drawer-title' : nothing}
        aria-label=${named ? nothing : FALLBACK_NAME}
        aria-busy=${this.busy ? 'true' : nothing}
        tabindex="-1"
      >
        <header class="lintje-drawer__header">
          <div class="lintje-drawer__heading">
            ${
              named
                ? html`<h2 id="lintje-drawer-title" class="lintje-drawer__title">${this.heading}</h2>`
                : nothing
            }
            ${
              this.subtitle
                ? html`<p class="lintje-drawer__subtitle">${this.subtitle}</p>`
                : nothing
            }
          </div>
          <button
            type="button"
            class="lintje-dialog-close lintje-drawer__close"
            aria-label=${`${named ? this.heading.trim() : FALLBACK_NAME} sluiten`}
            aria-disabled=${this.busy ? 'true' : nothing}
            @click=${() => this.close('button')}
          >
            ${renderIcon('functioneel-kruis', { size: 16 })}
          </button>
        </header>
        <div class="lintje-drawer__body"><slot></slot></div>
        <footer class="lintje-drawer__footer" ?hidden=${!this.footerSlotted}>
          <div
            class=${classMap({
              'lintje-drawer__note': !this.legacyFooter,
              'lintje-drawer__actions': this.legacyFooter,
            })}
            ?hidden=${!this.noteSlotted}
          >
            <slot name="footer" @slotchange=${this.onFooterSlotChange}></slot>
          </div>
          <div class="lintje-drawer__actions" ?hidden=${!this.actionsSlotted}>
            <slot name="actions" @slotchange=${this.onFooterSlotChange}></slot>
          </div>
        </footer>
      </div>`
  }
}

define('lintje-drawer', LintjeDrawer)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-drawer': LintjeDrawer
  }
}
