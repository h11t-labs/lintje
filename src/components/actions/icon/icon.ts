/**
 * `<lintje-icon>` — one icon, named by its file in `dist-icons/` (without `.svg`).
 *
 * For plain HTML pages; inside a component use `renderIcon()`, which this element also draws
 * through. It takes `src`, else the register, else a loaded file. Without any it draws nothing
 * you see: with a `label` that label stays, as hidden text, so a screen reader still hears it.
 *
 * With a `color` the icon stands on a square surface and marks the kind of a thing; the `label`
 * then names that kind.
 *
 * A `-gekleurd` status icon draws its glyph white: set its status colour on it (`color:
 * var(--color-error-line)`), or in dark the shape and glyph are both light.
 */
import { html, nothing, type TemplateResult } from 'lit'
import { LintjeElement, define } from '../../../core/element'
import { shadowCss } from '../../../core/styles'
import { ICONS, type IconGlyph, type IconName } from '../../../icons/register'
import { onIconChange } from '../../../icons/loader'
import { iconStyles, renderIcon } from '../../../icons/render'
import type { IconColor, IconVariant } from '../../../types'
import { observeIcon, unobserveIcon } from '../../../icons/visible'
import iconCss from './icon.css?inline'

export type { IconName, IconGlyph }
export { ICONS }

/** The names the bundle carries; every other name is fetched. */
export const ICON_NAMES: readonly string[] = Object.keys(ICONS)

export class LintjeIcon extends LintjeElement {
  static override styles = [iconStyles, shadowCss(iconCss)]

  static override properties = {
    name: { type: String },
    src: { type: String },
    size: { type: Number },
    label: { type: String },
    color: { type: String },
    variant: { type: String },
    lazy: { type: Boolean },
  }

  /** Icon file name in `dist-icons/` without `.svg`; `src` takes precedence. */
  declare name?: string
  /** An SVG file the host resolved, as a URL or data URI. Wins over `name`. */
  declare src?: string
  /**
   * 14 status, 16 text line and button, 20 menu. On a surface 16, 20, 24 or 32: the surface is
   * 24, 32, 40 or 48.
   */
  size: number = 16
  /**
   * Makes the icon an image with this name; without it the icon is decorative. On a surface it
   * names the kind ("Aanvraag") and is the tooltip too.
   */
  declare label?: string
  /**
   * A data colour (`sky-blue`) or `neutral`: the icon stands on a square surface in that colour,
   * white or near-black on it. The colour is the page's to give, one per kind.
   */
  declare color?: IconColor
  /** `tint`: the surface in the lightest step of its colour, where many stand together. */
  declare variant?: IconVariant
  /** Asks for the file only once the icon is near the viewport. */
  lazy: boolean = false

  #unwatch: (() => void) | null = null
  #near = false

  override connectedCallback(): void {
    super.connectedCallback()
    // A named change redraws only the icon of that name.
    this.#unwatch = onIconChange((changed) => {
      if (changed === undefined || changed === this.name) this.requestUpdate()
    })
    if (this.lazy && !this.#near) {
      observeIcon(this, () => {
        this.#near = true
        this.requestUpdate()
      })
    }
  }

  override disconnectedCallback(): void {
    this.#unwatch?.()
    this.#unwatch = null
    unobserveIcon(this)
    super.disconnectedCallback()
  }

  protected override render(): TemplateResult | typeof nothing {
    const icon = renderIcon(this.name, {
      size: this.size,
      label: this.label,
      color: this.color,
      variant: this.variant,
      src: this.src,
      defer: this.lazy && !this.#near,
    })
    if (icon === nothing && this.label) {
      return html`<span class="visually-hidden">${this.label}</span>`
    }
    return icon
  }
}

define('lintje-icon', LintjeIcon)

declare global {
  interface HTMLElementTagNameMap {
    'lintje-icon': LintjeIcon
  }
}
