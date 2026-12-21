/**
 * `<lintje-hero>` — the opening band of a start page: a large title, a line of introduction and
 * one way onward, on the theme's wash.
 *
 * It runs from edge to edge, its text in the content column; in `lintje-shell` it goes in the
 * `full` slot. The title is an h2: the page's h1 is the shell's `name`. The default slot takes a
 * search field or a short form, `aside` one picture beside the text (gone below 1024 px), `panel`
 * content beside the text, `overlap` what stands over the band's lower edge, and `backdrop` one
 * `<img>` with alt text that fills the band behind a block holding the text; it wins over `aside`
 * and `panel`. `tone="primary"` makes it the page's head, with the trail in `breadcrumbs`; under a
 * light menu it is primary unless `tone="wash"`. `narrow` sets it inside the page's margins.
 *
 * Events: `lintje-navigate` `{ href }` (the action).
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
import { shadowCss } from '../../../core/styles'
import { isPlainClick } from '../../../core/links'
import { iconStyles, renderIcon } from '../../../icons/render'
import { watchBand } from '../shared/band'
import bandInkCss from '../shared/band-ink.css?inline'
import heroCss from './hero.css?inline'

export class LintjeHero extends LintjeElement {
  static override styles = [iconStyles, shadowCss(bandInkCss), shadowCss(heroCss)]

  static override properties: PropertyDeclarations = {
    heading: { type: String },
    tone: { type: String, reflect: true },
    narrow: { type: Boolean, reflect: true },
    band: { state: true },
    intro: { type: String },
    description: { type: String },
    action: { type: String },
    href: { type: String },
    hasOverlap: { state: true },
    hasAside: { state: true },
    hasPanel: { state: true },
    hasBackdrop: { state: true },
  }

  /** Heading of the hero. Without one a `backdrop` carries a narrow block, for a `lintje-link-list`
   * with a heading of its own. */
  heading: string = ''
  /**
   * `wash`: the start page's band in the primary's wash. `primary`: the page's head in the
   * primary colour itself, with white text. With a `backdrop` the tone is the text's block's:
   * `primary` in the primary colour with the one corner top right, otherwise a plain surface.
   */
  /** Unset, the hero is on the wash, or primary under a light menu: only a chosen tone reflects. */
  declare tone?: 'wash' | 'primary'
  /** The band inside the page's margins, in the content column, with the one corner top right;
   * without it the band runs edge to edge and is square. With a `backdrop` the photo carries
   * that corner and the text's block is square. */
  narrow: boolean = false
  /** In a shell with a light menu and no name bar, in any of its slots: primary unless the host chose a tone. */
  band: boolean = false
  #shell: MutationObserver | null = null

  override connectedCallback(): void {
    super.connectedCallback()
    // Only a direct child: a hero deeper in the content, such as a specimen, keeps its own tone.
    const shell = this.parentElement?.localName === 'lintje-shell' ? this.parentElement : null
    if (!shell) return
    this.#shell = watchBand(shell, (band) => (this.band = band))
  }

  override disconnectedCallback(): void {
    this.#shell?.disconnect()
    this.#shell = null
    super.disconnectedCallback()
  }
  /** The introduction below the heading, a few sentences, drawn. */
  declare intro?: string
  /** @deprecated The old name of `intro`; it sets that until 1.0.0. */
  declare description?: string
  /** The one link onward under the introduction; drawn only with `href`. */
  declare action?: string
  /** Destination for the hero action; the link appears when `action` is also set. */
  declare href?: string
  protected hasOverlap: boolean = false
  protected hasAside: boolean = false
  protected hasPanel: boolean = false
  protected hasBackdrop: boolean = false

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed)
    if (changed.has('description') && this.description != null) this.intro = this.description
  }

  private onOverlapChange(event: Event): void {
    this.hasOverlap = (event.target as HTMLSlotElement).assignedElements().length > 0
  }

  private onAsideChange(event: Event): void {
    this.hasAside = (event.target as HTMLSlotElement).assignedElements().length > 0
  }

  private onPanelChange(event: Event): void {
    this.hasPanel = (event.target as HTMLSlotElement).assignedElements().length > 0
  }

  private onBackdropChange(event: Event): void {
    this.hasBackdrop = (event.target as HTMLSlotElement).assignedElements().length > 0
  }

  private onAction(event: MouseEvent): void {
    if (this.href && isPlainClick(event)) this.followLink(this.href, event)
  }

  protected override render(): TemplateResult {
    return html`<div
      class=${classMap({
        'lintje-hero': true,
        'lintje-hero--primary': this.tone === 'primary' || (this.band && !this.tone),
        'has-title': Boolean(this.heading),
        'has-overlap': this.hasOverlap,
        'has-aside': this.hasAside,
        'has-panel': this.hasPanel,
        'has-backdrop': this.hasBackdrop,
      })}
    >
      <div class="lintje-hero__band">
        <div class="lintje-hero__backdrop">
          <slot name="backdrop" @slotchange=${this.onBackdropChange}></slot>
        </div>
        <div class="lintje-hero__body">
          <slot name="breadcrumbs"></slot>
          <slot name="status"></slot>
          ${
            this.heading || this.intro
              ? html`<div class="lintje-hero__heading">
                  ${this.heading ? html`<h2 class="lintje-hero__title">${this.heading}</h2>` : nothing}
                  ${this.intro ? html`<p class="lintje-hero__description">${this.intro}</p>` : nothing}
                </div>`
              : nothing
          }
          <slot></slot>
          ${
            this.action && this.href
              ? html`<a class="lintje-hero__action" href=${this.href} @click=${this.onAction}
                >${this.action}${renderIcon('functioneel-delta-rechts', { size: 16 })}</a
              >`
              : nothing
          }
        </div>
        <div class="lintje-hero__aside">
          <slot name="aside" @slotchange=${this.onAsideChange}></slot>
        </div>
        <div class="lintje-hero__panel">
          <slot name="panel" @slotchange=${this.onPanelChange}></slot>
        </div>
      </div>
      <div class="lintje-hero__overlap">
        <slot name="overlap" @slotchange=${this.onOverlapChange}></slot>
      </div>
    </div>`
  }
}

define('lintje-hero', LintjeHero)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-hero': LintjeHero
  }
}
