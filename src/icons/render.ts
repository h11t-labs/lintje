/**
 * `renderIcon()` — one icon as a template in the calling component's own root, so a glyph costs
 * no nested shadow root. `<lintje-icon>` draws through it too.
 *
 * Sources in order: `src` (a mask in the text colour); the register; the loader (names from
 * data); `nothing`. A name without a file draws nothing: compare the result with `nothing` and
 * show the Dutch label instead. While the file loads, the empty box carries the `label`.
 *
 * With a `color` the icon stands on a surface and marks the kind of a thing; the `label` names
 * that kind, to a screen reader and as the tooltip.
 */
import { html, nothing, type CSSResult, type TemplateResult } from 'lit'
import { classMap } from 'lit/directives/class-map.js'
import { unsafeSVG } from 'lit/directives/unsafe-svg.js'
import { styleProps } from '../core/style-props'
import { redrawAllElements } from '../core/element'
import { shadowCss } from '../core/styles'
import { LIGHT_DATA_COLORS, chartToken, isDataColor, type DataColor } from '../tokens/colors'
import { ICONS, type IconGlyph } from './register'
import { iconIsMissing, loadedIcon, loadedIconNames, onIconChange, requestIcon } from './loader'
import glyphCss from './glyph.css?inline'

export const iconStyles: CSSResult = shadowCss(glyphCss)

/** The surface under an icon: the data colour of its kind, or the neutral one. */
export type IconColor = DataColor | 'neutral'
/** `fill` is the colour itself with white or near-black on it; `tint` its lightest step. */
export type IconVariant = 'fill' | 'tint'

/**
 * The icon of a kind, as an element takes it from its data: with `iconColor` it stands on a
 * surface, and `iconLabel` names the kind.
 */
export interface KindIcon {
  /** An icon file name: the kind of thing this is. */
  icon?: string
  /** A data colour (`sky-blue`) or `neutral`: the icon stands on a surface in that colour. */
  iconColor?: IconColor
  /** `tint`: the quiet surface, for a dense list. */
  iconVariant?: IconVariant
  /** The name of the kind ("Aanvraag"): what a screen reader hears and the tooltip shows. */
  iconLabel?: string
}

export interface IconOptions {
  /** The glyph. On a surface: 16, 20, 24 or 32, in a surface of 24, 32, 40 or 48. */
  size?: number
  label?: string
  /** Draws the icon on a surface in this colour; it then needs a `label`. */
  color?: IconColor
  variant?: IconVariant
  /** An SVG file the host resolved, as a URL or data URI. Wins over the name. */
  src?: string
  className?: string
  /** A quarter turn of the drawing, as a CSS transform. */
  rotate?: 90 | 180 | 270
  flip?: 'horizontal' | 'vertical'
  /** Draws the box but does not ask for the file yet (`<lintje-icon lazy>`). */
  defer?: boolean
}

const noted = new Set<string>()
const missed = new Set<string>()
let watchingStore = false

/** Says once, in dev, which name found no file: `info`, since a missing chrome icon is expected. */
function noteOnce(name: string | undefined): void {
  if (!name || !import.meta.env?.DEV || noted.has(name)) return
  noted.add(name)
  const hint = loadedIconNames().length ? '' : ' Is setIconSource() pointing at the icon route?'
  console.info(`lintje-icon: no icon named "${name}"; the label shows as text.${hint}`)
}

/** Arms the redraw on the first miss, once per frame: an icon is a template with no subscription. */
function rememberMiss(name: string | undefined): void {
  if (!name) return
  missed.add(name)
  if (watchingStore) return
  watchingStore = true
  let scheduled = false
  onIconChange(() => {
    if (!missed.size || scheduled) return
    scheduled = true
    nextFrame(() => {
      scheduled = false
      if (!missed.size) return
      missed.clear()
      redrawAllElements()
    })
  })
}

function nextFrame(run: () => void): void {
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(run)
  else void Promise.resolve().then(run)
}

export function iconGlyph(name: string | undefined): IconGlyph | undefined {
  return (name ? ICONS[name] : undefined) ?? loadedIcon(name)
}

/** An icon before a line of text: one wrapper for tile title, KPI label and disclosure (rule 2). */
export function renderLeadingIcon(
  name: string | undefined,
  className: string,
): TemplateResult | typeof nothing {
  if (!name) return nothing
  return html`<span class="lintje-leading-icon ${className}"
    >${renderIcon(name, { size: 20 })}</span
  >`
}

/** The glyph and its surface, both on the 4 px scale; a size between two steps takes the next. */
const SURFACES: readonly (readonly [glyph: number, surface: number])[] = [
  [16, 24],
  [20, 32],
  [24, 40],
  [32, 48],
]

const LIGHT = new Set<string>(LIGHT_DATA_COLORS)
const unnamed = new Set<string>()

/** The colours of one surface, as the properties `glyph.css` reads; `neutral` sets none. */
function surfaceColours(color: IconColor): Record<string, string | null> {
  if (!isDataColor(color)) return {}
  const light = LIGHT.has(color)
  return {
    '--lintje-icon-fill': chartToken(color),
    '--lintje-icon-ink': `var(--color-text-on-${light ? 'light-fill' : 'fill'})`,
    // A light colour reaches 3:1 on its own tint only in its edge.
    '--lintje-icon-tint-ink': light ? `var(--color-chart-${color}-edge)` : chartToken(color),
  }
}

function renderSurface(
  name: string | undefined,
  options: IconOptions,
): TemplateResult | typeof nothing {
  const { size = 16, label, color = 'neutral', variant, className, ...glyph } = options
  const [glyphSize, surface] = SURFACES.find(([step]) => size <= step) ?? SURFACES.at(-1)!
  const icon = renderIcon(name, { ...glyph, size: glyphSize })
  if (icon === nothing) return nothing
  if (!label && name && import.meta.env?.DEV && !unnamed.has(name)) {
    unnamed.add(name)
    console.warn(`lintje-icon: "${name}" stands on a colour without a label that names its kind.`)
  }
  const box = `${surface}px`
  return html`<span
    class=${classMap({
      'lintje-icon-surface': true,
      'lintje-icon-surface--tint': variant === 'tint',
      'lintje-icon-surface--neutral': !isDataColor(color),
      ...Object.fromEntries(
        (className ?? '')
          .split(/\s+/)
          .filter(Boolean)
          .map((part) => [part, true]),
      ),
    })}
    ${styleProps({ width: box, height: box, ...surfaceColours(color) })}
    role=${label ? 'img' : nothing}
    aria-label=${label ?? nothing}
    aria-hidden=${label ? nothing : 'true'}
    title=${label ?? nothing}
    >${icon}</span
  >`
}

/** Whether `renderIcon(name)` draws a box: a glyph, or a file still on its way. */
export function iconDraws(name: string | undefined): boolean {
  return Boolean(name && (iconGlyph(name) || !iconIsMissing(name)))
}

/** The icon of a kind: on its surface with `iconColor`, else the plain glyph, decorative. */
export function renderKindIcon(
  kind: KindIcon,
  plain: { size: number; className: string },
  surface: { size: number; className: string },
): TemplateResult | typeof nothing {
  if (!kind.icon) return nothing
  if (!kind.iconColor) return renderIcon(kind.icon, plain)
  const icon = renderIcon(kind.icon, {
    ...surface,
    color: kind.iconColor,
    variant: kind.iconVariant,
    label: kind.iconLabel,
  })
  // Without a file the kind keeps its name, as `<lintje-icon>` does.
  if (icon !== nothing || !kind.iconLabel) return icon
  return html`<span class="visually-hidden">${kind.iconLabel}</span>`
}

export function renderIcon(
  name: string | undefined,
  options: IconOptions = {},
): TemplateResult | typeof nothing {
  if (options.color) return renderSurface(name, options)
  const { size = 16, label, src, className, rotate, flip, defer } = options
  const role = label ? 'img' : nothing
  const ariaLabel = label ?? nothing
  const ariaHidden = label ? nothing : 'true'
  const classes = [
    'lintje-icon',
    rotate ? `lintje-icon--rotate-${rotate}` : '',
    flip ? `lintje-icon--flip-${flip === 'horizontal' ? 'x' : 'y'}` : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ')

  if (src) {
    const box = `${size}px`
    const mask = `url("${src}") center / contain no-repeat`
    return html`<span
      class="${classes} lintje-icon--file"
      ${styleProps({ width: box, height: box, mask, webkitMask: mask })}
      role=${role}
      aria-label=${ariaLabel}
      aria-hidden=${ariaHidden}
    ></span>`
  }

  const glyph = iconGlyph(name)
  if (!glyph) {
    // An empty box of the right size, so nothing shifts when the file lands.
    const box = html`<svg
      class="${classes} lintje-icon--pending"
      xmlns="http://www.w3.org/2000/svg"
      width=${size}
      height=${size}
      viewBox="0 0 24 24"
      role=${role}
      aria-label=${ariaLabel}
      aria-hidden=${ariaHidden}
    ></svg>`
    // Deferred: not near the screen yet, so not a miss and no redraw.
    if (defer && name) return box
    rememberMiss(name)
    if (name && !iconIsMissing(name)) {
      requestIcon(name)
      return box
    }
    noteOnce(name)
    return nothing
  }

  return html`<svg
    class=${classes}
    xmlns="http://www.w3.org/2000/svg"
    width=${size}
    height=${size}
    viewBox=${glyph.viewBox}
    fill=${glyph.attributes.fill ?? 'currentColor'}
    stroke=${glyph.attributes.stroke ?? nothing}
    stroke-width=${glyph.attributes['stroke-width'] ?? nothing}
    stroke-linecap=${glyph.attributes['stroke-linecap'] ?? nothing}
    stroke-linejoin=${glyph.attributes['stroke-linejoin'] ?? nothing}
    role=${role}
    aria-label=${ariaLabel}
    aria-hidden=${ariaHidden}
  >${unsafeSVG(glyph.body)}</svg>`
}
