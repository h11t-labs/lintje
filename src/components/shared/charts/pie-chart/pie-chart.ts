/**
 * Pie and donut: at most five parts, largest first and darkest first, whatever order the host
 * sends. The parts take the tints of one variable (the spec's `color`, or the default) spread
 * over the ladder with their number. "Overig" and a `remainder` segment (the open part of an
 * occupancy donut) are not parts: they draw last. "Overig" is the last, lightest member of the
 * set, the remainder light gray; a segment's own `color` wins, except `other`, which says "this
 * is Overig". More than five parts fold into four and one "Overig" that is not clickable: a
 * merged slice has no single place to drill into. The legend
 * is a table, in the drawn order; without it the shared legend stands above the pie, one item per
 * slice and none a switch. The drawing takes the focus and the arrow keys walk its slices. A
 * missing value (null) is no slice and is listed as "geen gegevens" (rule 15); a negative one is
 * no part of a whole and is left out. With a total of 0 there are no slices and no shares.
 */
import { html, svg, nothing, type TemplateResult } from 'lit'
import { ref } from 'lit/directives/ref.js'
import { styleProps } from '../../../../core/style-props'
import { formatNumber, formatPercent } from '../../../../core/format'
import { chartColor } from '../shared/colors'
import { renderTooltip } from '../shared/tooltip'
import { figureDecimals } from '../shared/scale'
import type { ChartOptions, TooltipContent } from '../shared/controller'
import { markSelection, type MarkAttributes } from '../shared/mark-select'
import { drawingRole, focusRingStyle, renderFocusRing, renderLegend } from '../shared/axes'
import { plotKeys, renderPlotStatus } from '../shared/plot-keys'
import { tintsFor } from '../shared/tints'
import type { ChartSpec } from '../shared/types'

/** More parts than this fold into "Overig"; the ladder holds five. */
const MAX_PARTS = 5

const SIZE = 200
const SMALL_SIZE = 180 // as --chart-h-small

type PieSpec = Extract<ChartSpec, { kind: 'pie' }>

/** The pie's size in the tile: the spec's own, or the default for its form. */
export function pieSize(spec: PieSpec): number {
  return spec.size ?? (spec.small ? SMALL_SIZE : SIZE)
}

type PieSegment = PieSpec['segments'][number] & { value: number }

const NO_DATA = 'geen gegevens'
const NO_SHARE = '—'

// Each spec's warning once, as the sankey warns.
const warned = new WeakSet<PieSpec>()

const isOther = (segment: PieSegment): boolean => {
  const label = segment.label.toLowerCase()
  return segment.color === 'other' || label.startsWith('overig') || label === 'rest'
}

/** A segment that takes a tint: neither "Overig" nor a remainder. */
const isPart = (segment: PieSegment): boolean => !segment.remainder && !isOther(segment)

/** The segments in drawn order: the parts by size, then "Overig", then the remainders. */
function prepare(segments: PieSegment[]): PieSegment[] {
  const parts = segments.filter(isPart).sort((a, b) => b.value - a.value)
  const other = segments.filter((segment) => !segment.remainder && isOther(segment))
  const remainders = segments.filter((segment) => segment.remainder)
  // "Overig" takes a rung of the ladder too, so with one of the host's there is room for four.
  if (parts.length > (other.length > 0 ? MAX_PARTS - 1 : MAX_PARTS)) {
    const sum = parts.splice(MAX_PARTS - 1).reduce((total, segment) => total + segment.value, 0)
    // Into the host's own "Overig" if it sent one, so "Overig" is drawn once; the merged slice
    // keeps no link.
    if (other.length > 0) {
      const [first] = other
      other[0] = { label: first.label, value: first.value + sum, color: first.color }
    } else {
      other.push({ label: 'Overig', value: sum })
    }
  }
  return [...parts, ...other, ...remainders]
}

export function renderPieChart(spec: PieSpec, options: ChartOptions): TemplateResult {
  const { controller, description } = options
  const {
    donut = false,
    centerValue,
    centerLabel,
    legendTable = true,
    labelHeader = 'Categorie',
  } = spec
  const id = controller.id
  const known = spec.segments.filter((segment): segment is PieSegment => segment.value != null)
  const negative = known.filter((segment) => segment.value < 0)
  if (import.meta.env?.DEV && negative.length && !warned.has(spec)) {
    warned.add(spec)
    console.warn(
      `lintje-chart (pie): een deel van een geheel is nooit negatief; weggelaten: ${negative.map((segment) => `"${segment.label}"`).join(', ')}`,
    )
  }
  const missing = spec.segments.filter((segment) => segment.value == null)
  const prepared = prepare(known.filter((segment) => segment.value >= 0))
  const segments = prepared.map((segment) => ({
    ...segment,
    color: chartColor(segment.color),
  }))
  // Without an id of its own the label is the slice's identity.
  const links = segments.map((segment) =>
    segment.href ? { id: segment.id ?? segment.label, href: segment.href } : null,
  )
  const selection = markSelection(options, links)
  // A legend row follows its slice, so swatch and slice dim together.
  const rowState = (i: number): string => {
    const state = selection.of(links[i], segments[i].label, segments[i].label).state
    return state.includes('is-selected')
      ? 'is-selected'
      : state.includes('is-muted')
        ? 'is-muted'
        : ''
  }

  // In the tile the pie has its own size (pieSize). In the modal it grows with
  // the body (the modal's height token, within 240–560); width is watched so the token is
  // read again once the modal has laid out; a legend above comes off that height.
  const expanded = Boolean(options.expanded)
  controller.measure(expanded ? { width: true, height: '--chart-h-main', fit: !legendTable } : {})
  const size = expanded ? Math.max(240, Math.min(560, controller.height - 24)) : pieSize(spec)

  const total = segments.reduce((sum, segment) => sum + segment.value, 0)
  const decimals = figureDecimals(known.map((segment) => segment.value))
  const percent = (value: number) => (total > 0 ? formatPercent((value / total) * 100) : NO_SHARE)
  const radius = size / 2
  const innerRadius = donut ? radius * 0.62 : 0
  // A part takes the tint of its rank; a colour of its own replaces that tint and does not
  // hand it on. "Overig" spreads over the ladder with the parts and takes its last step, unless
  // every part has a colour of its own: then there is no ladder, and it is gray. Slice and
  // legend row read the same array.
  const parts = prepared.filter(isPart)
  const ladder = parts.some((segment) => segment.color == null)
  const others = prepared.some((segment) => !segment.remainder && isOther(segment))
  const tints = tintsFor(parts.length + (ladder && others ? 1 : 0), spec.color)
  let rank = -1
  const colors = prepared.map((segment, i) => {
    if (isPart(segment)) rank += 1
    const own = segment.color === 'other' ? undefined : segments[i].color
    return (
      own ??
      (segment.remainder
        ? 'var(--color-chart-remainder)'
        : isOther(segment)
          ? ladder
            ? tints[tints.length - 1]
            : 'var(--color-chart-other)'
          : tints[Math.min(rank, tints.length - 1)])
    )
  })

  const point = (degrees: number, r: number) => [
    radius + r * Math.cos((degrees * Math.PI) / 180),
    radius + r * Math.sin((degrees * Math.PI) / 180),
  ]
  let angle = -90
  // Without a total there is nothing to divide: no slices.
  const arcs = (total > 0 ? segments : []).map((segment, i) => {
    const part = segment.value / total
    const start = angle
    const end = angle + part * 360
    angle = end
    // Nothing to draw, not even the edge that keeps two parts apart.
    if (part === 0) return { segment, i, d: '', color: colors[i], middle: start }
    if (part === 1) {
      // An arc that ends where it starts draws nothing: the whole is two halves, a ring's hole
      // the other way round.
      const circle = (r: number, sweep: 0 | 1) =>
        `M ${radius} ${radius - r} A ${r} ${r} 0 1 ${sweep} ${radius} ${radius + r} A ${r} ${r} 0 1 ${sweep} ${radius} ${radius - r} Z`
      const d = donut ? `${circle(radius, 1)} ${circle(innerRadius, 0)}` : circle(radius, 1)
      return { segment, i, d, color: colors[i], middle: (start + end) / 2 }
    }
    const largeArc = part > 0.5 ? 1 : 0
    const [x1, y1] = point(start, radius)
    const [x2, y2] = point(end, radius)
    const d = donut
      ? (() => {
          const [ix1, iy1] = point(end, innerRadius)
          const [ix2, iy2] = point(start, innerRadius)
          return `M ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} L ${ix1} ${iy1} A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${ix2} ${iy2} Z`
        })()
      : `M ${radius} ${radius} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} Z`
    return { segment, i, d, color: colors[i], middle: (start + end) / 2 }
  })
  const hover = controller.hoverIndex
  const lifted = hover != null ? arcs[hover] : undefined

  // A slice that drills is a small target; its legend row does the same, the name its link or
  // button (WCAG 2.5.8).
  const rowLabel = (segment: PieSegment, i: number) => {
    const name = html`<span class="lintje-pie-chart__label-inner">
      <span class="lintje-pie-chart__marker" ${styleProps({ background: colors[i] })}></span>${segment.label}
    </span>`
    const mark: MarkAttributes = selection.of(links[i], segment.label, segment.label)
    const click = mark.click
    if (!mark.clickable || click === nothing) return name
    if (mark.role === 'link')
      return html`<a class="lintje-pie-chart__action" href=${links[i]!.href!}
          @click=${(event: MouseEvent) => {
            event.preventDefault()
            click(event)
          }}
          @auxclick=${(event: MouseEvent) => {
            event.preventDefault()
            click(event)
          }}>${name}</a>`
    return html`<button type="button" class="lintje-pie-chart__action" aria-pressed=${mark.pressed}
        @click=${click}>${name}</button>`
  }

  const setHover = (index: number | null) => {
    controller.hoverIndex = index
    controller.requestUpdate()
  }
  const share = (segment: PieSegment) =>
    `${formatNumber(segment.value, decimals)} · ${percent(segment.value)}`
  const contentAt = (i: number): TooltipContent => ({
    title: segments[i].label,
    rows: [{ label: 'Aantal', value: share(segments[i]), color: colors[i] }],
  })
  // The keyboard's tooltip stands in the middle of the slice, halfway across the ring.
  const keys = plotKeys(controller, arcs.length, (i) => {
    const [x, y] = point(arcs[i].middle, (radius + innerRadius) / 2)
    return { x, y, content: contentAt(i) }
  })

  return html`
    <div class="lintje-pie-chart ${expanded ? 'lintje-pie-chart--expanded' : ''} ${legendTable ? '' : 'lintje-pie-chart--legend'}"
         ${ref(controller.attach)} ?data-in-view=${controller.inView} data-tooltip-anchor
         @keydown=${(event: KeyboardEvent) => controller.dismiss(event) || selection.escape(event)}>
      ${
        legendTable
          ? nothing
          : renderLegend({
              // Not a switch: a hidden slice would change the share of every other one.
              items: [
                ...segments.map((segment, i) => ({
                  label: segment.label,
                  color: colors[i],
                  key: String(i),
                })),
                ...(missing.length
                  ? [
                      {
                        label: `Geen gegevens: ${missing.map((segment) => segment.label).join(', ')}`,
                        shape: 'hatch' as const,
                        fixed: true,
                        key: '',
                      },
                    ]
                  : []),
              ],
              onEmphasis: (key) => setHover(key ? Number(key) : null),
            })
      }
      <svg viewBox="0 0 ${size} ${size}" width=${size} height=${size} role=${drawingRole(selection.interactive)}
           class="lintje-pie-chart__svg" aria-labelledby="${id}-desc" ${styleProps(focusRingStyle(id))}
           tabindex="0" @keydown=${keys.keydown} @focus=${keys.focus} @blur=${keys.blur}>
        <desc id="${id}-desc">${description}</desc>
        <defs>
          ${renderFocusRing(id)}
          <!-- The draw-in: a ring as wide as the pie, its dash swept from twelve o'clock clockwise,
               as the slices run. Past the edge, so a lifted slice is never cut off. -->
          <mask id="${id}-sweep" maskUnits="userSpaceOnUse" x=${-radius} y=${-radius} width=${size * 2} height=${size * 2}>
            <circle class="lintje-pie-chart__sweep" cx=${radius} cy=${radius} r=${radius * 0.55}
                    fill="none" stroke="white" stroke-width=${radius * 1.1} pathLength="1"
                    transform="rotate(-90 ${radius} ${radius})" />
          </mask>
        </defs>
        <g mask="url(#${id}-sweep)">
        ${arcs.map(({ segment, i, d, color }) => {
          // Nothing to see or press; its legend row keeps the link.
          if (!d) return nothing
          const mark = selection.of(links[i], segment.label, `${segment.label}: ${share(segment)}`)
          return svg`
          <path d=${d} fill=${color}
                class="lintje-pie-chart__segment lintje-chart__mark lintje-chart__segment ${hover === i ? 'is-hovered' : ''} ${mark.state}"
                ${styleProps({ 'transform-origin': `${radius}px ${radius}px` })}
                data-mark-id=${mark.markId} role=${mark.role} tabindex=${mark.tabIndex}
                aria-pressed=${mark.pressed} aria-label=${mark.label}
                @click=${mark.click} @auxclick=${mark.click} @keydown=${mark.keydown}
                @mousemove=${(event: MouseEvent) => keys.point(event, i)}
                @mouseleave=${keys.leave} />
        `
        })}
        </g>
        <!-- The hovered segment once more on top, lifted with a light shadow: in place, the
             next segment would cover that shadow on one side (user test 13 Sep). -->
        ${
          lifted
            ? svg`<path d=${lifted.d} fill=${lifted.color} class="lintje-pie-chart__lift lintje-chart__segment"
                      ${styleProps({ 'transform-origin': `${radius}px ${radius}px` })} aria-hidden="true" />`
            : nothing
        }
        ${
          donut && centerValue
            ? svg`
          <text x=${radius} y=${radius + 2} text-anchor="middle" class="lintje-pie-chart__center">${centerValue}</text>
          ${
            centerLabel
              ? svg`<text x=${radius} y=${radius + 20} text-anchor="middle" class="lintje-chart__axis-label">${centerLabel}</text>`
              : nothing
          }
        `
            : nothing
        }
      </svg>

      ${
        legendTable
          ? html`
        <table class="lintje-pie-chart__table">
          <caption class="visually-hidden">Legenda: ${description}</caption>
          <thead>
            <tr>
              <th scope="col" class="lintje-pie-chart__column-label">${labelHeader}</th>
              <th scope="col" class="lintje-pie-chart__column-label lintje-pie-chart__column-label--numeric">aantal</th>
              <th scope="col" class="lintje-pie-chart__column-label lintje-pie-chart__column-label--numeric">%</th>
            </tr>
          </thead>
          <tbody>
            ${segments.map(
              (segment, i) => html`
              <tr class="lintje-pie-chart__row ${hover === i ? 'is-hovered' : ''} ${rowState(i)}"
                  @mouseenter=${() => setHover(i)} @mouseleave=${() => setHover(null)}>
                <th scope="row" class="lintje-pie-chart__label">${rowLabel(segment, i)}</th>
                <td class="lintje-pie-chart__value">${formatNumber(segment.value, decimals)}</td>
                <td class="lintje-pie-chart__value">${percent(segment.value)}</td>
              </tr>
            `,
            )}
            ${missing.map(
              (segment) => html`
              <tr class="lintje-pie-chart__row lintje-pie-chart__row--missing">
                <th scope="row" class="lintje-pie-chart__label">
                  <span class="lintje-pie-chart__label-inner">
                    <span class="lintje-pie-chart__marker lintje-pie-chart__marker--hatch"></span>${segment.label}
                  </span>
                </th>
                <td class="lintje-pie-chart__value lintje-pie-chart__value--none">${NO_DATA}</td>
                <td class="lintje-pie-chart__value"></td>
              </tr>
            `,
            )}
          </tbody>
          <tfoot>
            <tr>
              <!-- A total over a missing part names what it lacks, as the treemap's does. -->
              <th scope="row" class="lintje-pie-chart__total-label">Totaal${
                missing.length
                  ? `, zonder ${missing.map((segment) => segment.label).join(', ')}`
                  : ''
              }</th>
              <td class="lintje-pie-chart__total">${formatNumber(total, decimals)}</td>
              <td class="lintje-pie-chart__total"></td>
            </tr>
          </tfoot>
        </table>
      `
          : nothing
      }
      ${renderTooltip(controller)}
      ${renderPlotStatus(controller)}
    </div>
  `
}
