/** The scale of a single KPI figure: a half circle around the value, or a bar under it. */
import { html, nothing, svg, type TemplateResult } from 'lit'
import { classMap } from 'lit/directives/class-map.js'
import { styleProps } from '../../../core/style-props'
import { formatNumber } from '../../../core/format'
import { figureDecimals } from '../../shared/charts/shared/scale'
import type { KpiGauge } from '../../../types'

/** The arc's geometry in viewBox units, which are px at its full width. */
const RADIUS = 64
const BAND = 24
const TICK_INNER = RADIUS - BAND / 2 - 6
const TICK_OUTER = RADIUS + BAND / 2 + 6
const LABEL = TICK_OUTER + 4
const HALF = TICK_OUTER + 2

export interface GaugeView {
  gauge: KpiGauge
  /** The figure on the scale; `null` draws the track alone. */
  value: number | null
  /** Draws the fill; empty and error keep the scale and the target without it. */
  ready: boolean
  /** Draws the track alone. */
  loading: boolean
  /** Starts the fill's sweep. */
  drawn: boolean
  /** The accent of the variable. */
  color: string
  /** The figure stands above the arc, for it does not fit in the mouth. */
  figureAbove?: boolean
}

/** A number of the scale, with its own decimals. */
const written = (n: number): string => formatNumber(n, figureDecimals([n]))

interface Scale {
  min: number
  max: number
  share: (n: number) => number
}

function scaleOf(gauge: KpiGauge): Scale {
  const min = gauge.min ?? 0
  const max = gauge.max > min ? gauge.max : min + 1
  return { min, max, share: (n) => Math.max(0, Math.min(1, (n - min) / (max - min))) }
}

/** A point at `share` of the half circle, from the left end over the top. */
function point(radius: number, share: number): [number, number] {
  const angle = Math.PI * (1 - share)
  return [radius * Math.cos(angle), -radius * Math.sin(angle)]
}

function description(view: GaugeView, scale: Scale): string {
  const { gauge, value } = view
  const target =
    gauge.target == null ? '' : `, ${gauge.targetLabel ?? 'doel'} ${written(gauge.target)}`
  const figure = value == null || !view.ready ? '' : `${written(value)} `
  return `${figure}op een schaal van ${written(scale.min)} tot ${written(scale.max)}${target}`
}

function targetText(gauge: KpiGauge): string {
  return `${gauge.targetLabel ?? 'doel'} ${written(gauge.target!)}`
}

/**
 * Whether a figure of `width` × `height` px fits in the mouth of an arc `arcWidth` px wide, on the
 * arc's base line and inside the band, to `slack` px for the rounding engines differ in.
 */
export function fitsArc(arcWidth: number, width: number, height: number, slack = 2): boolean {
  const mouth = ((RADIUS - BAND / 2) / (2 * HALF)) * arcWidth + slack
  return height <= mouth && (width / 2) ** 2 + height ** 2 <= mouth ** 2
}

/** The number figure goes in as `figure`: in the arc's mouth, or above the arc or the bar. */
export function renderGauge(view: GaugeView, figure: TemplateResult): TemplateResult {
  return view.gauge.shape === 'linear' ? linear(view, figure) : arc(view, figure)
}

function arc(view: GaugeView, figure: TemplateResult): TemplateResult {
  const { gauge, value, ready } = view
  const scale = scaleOf(gauge)
  const fill = ready && value != null && scale.share(value) > 0 ? scale.share(value) : null
  const end = fill == null ? null : point(RADIUS, fill)
  const hasTarget = !view.loading && gauge.target != null
  const at = hasTarget ? scale.share(gauge.target!) : 0
  // A target on an end names that end already; its limit would lie under the tick.
  const onStart = hasTarget && at <= 0
  const onEnd = hasTarget && at >= 1
  const [x1, y1] = point(TICK_INNER, at)
  const [x2, y2] = point(TICK_OUTER, at)
  const [lx, ly] = point(LABEL, at)
  const side = Math.cos(Math.PI * (1 - at))
  const anchor = side > 0.3 ? 'start' : side < -0.3 ? 'end' : 'middle'
  // Label positions as shares of the drawing's box, so they keep their size as it narrows.
  const left = (x: number) => `${((x + HALF) / (2 * HALF)) * 100}%`
  const top = (y: number) => `${((y + HALF) / HALF) * 100}%`
  // The figure is the frame's own child, so it can stand in the mouth or above the arc.
  return html`<div class=${classMap({ 'lintje-gauge__frame': true, 'is-figure-above': !!view.figureAbove })}>
    ${figure}<div
    class=${classMap({ 'lintje-gauge': true, 'lintje-gauge--arc': true, 'is-drawn': view.drawn })}>
    <svg class="lintje-gauge__svg" viewBox="${-HALF} ${-HALF} ${2 * HALF} ${HALF}" role="img"
         aria-label=${description(view, scale)}>
      <desc>${description(view, scale)}</desc>
      <path class="lintje-gauge__track" d="M ${-RADIUS} 0 A ${RADIUS} ${RADIUS} 0 0 1 ${RADIUS} 0"
            stroke-width=${BAND} />
      ${
        end
          ? svg`<path class="lintje-gauge__arc-fill" pathLength="1"
                d="M ${-RADIUS} 0 A ${RADIUS} ${RADIUS} 0 0 1 ${end[0].toFixed(2)} ${end[1].toFixed(2)}"
                stroke-width=${BAND} ${styleProps({ stroke: view.color })} />`
          : nothing
      }
      ${
        hasTarget
          ? svg`<line class="lintje-gauge__tick" x1=${x1.toFixed(2)} y1=${y1.toFixed(2)}
                x2=${x2.toFixed(2)} y2=${y2.toFixed(2)} />`
          : nothing
      }
    </svg>
    ${
      onStart
        ? nothing
        : html`<span class="lintje-gauge__label lintje-gauge__label--limit" aria-hidden="true"
          ${styleProps({ left: left(-RADIUS), top: '100%' })}>${written(scale.min)}</span>`
    }
    ${
      onEnd
        ? nothing
        : html`<span class="lintje-gauge__label lintje-gauge__label--limit" aria-hidden="true"
          ${styleProps({ left: left(RADIUS), top: '100%' })}>${written(scale.max)}</span>`
    }
    ${
      hasTarget
        ? html`<span class="lintje-gauge__label lintje-gauge__label--target lintje-gauge__label--${anchor}"
              aria-hidden="true" ${styleProps({ left: left(lx), top: top(ly) })}>${targetText(gauge)}</span>`
        : nothing
    }
  </div></div>`
}

function linear(view: GaugeView, figure: TemplateResult): TemplateResult {
  const { gauge, value, ready } = view
  const scale = scaleOf(gauge)
  const fill = ready && value != null ? scale.share(value) : null
  const hasTarget = !view.loading && gauge.target != null
  const at = hasTarget ? scale.share(gauge.target!) : 0
  // The label stands above the bar beside its mark, on the side with more room, so it never meets
  // the ends' numbers or leaves the bar's span.
  const side = at < 0.5 ? 'start' : 'end'
  return html`${figure}
    <div class=${classMap({ 'lintje-gauge': true, 'lintje-gauge--linear': true, 'is-drawn': view.drawn })}
         role="img" aria-label=${description(view, scale)}>
      <div class="lintje-gauge__plot">
        ${
          // The row stays while loading, so the bar does not move when the target arrives.
          gauge.target == null
            ? nothing
            : html`<div class="lintje-gauge__target">${
                hasTarget
                  ? html`<span class="lintje-gauge__target-label lintje-gauge__target-label--${side}"
                      ${styleProps({ marginLeft: `${at * 100}%` })}>${targetText(gauge)}</span>`
                  : html`&nbsp;`
              }</div>`
        }
        <div class="lintje-gauge__bar">
          ${
            fill == null
              ? nothing
              : html`<div class="lintje-gauge__bar-fill"
                  ${styleProps({ width: `${fill * 100}%`, background: view.color })}></div>`
          }
        </div>
        ${
          hasTarget
            ? html`<span class="lintje-gauge__mark" ${styleProps({ left: `${at * 100}%` })}></span>`
            : nothing
        }
      </div>
      <div class="lintje-gauge__scale">
        <span>${written(scale.min)}</span>
        <span>${written(scale.max)}</span>
      </div>
    </div>`
}
