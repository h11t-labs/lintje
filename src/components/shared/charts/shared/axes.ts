/** The chart frame: axes, grid, zero line, hatching, as-of line, description and legend. */
import { html, svg, nothing, type SVGTemplateResult, type TemplateResult } from 'lit'
import { styleProps } from '../../../../core/style-props'
import { AXIS_GAP, DEFAULT_PLOT_AREA, plotWidth, yPosition, type PlotArea } from './scale'
import { formatNumber, textWidth, type TextFont } from '../../../../core/format'
import type { ChartController } from './controller'
import type { PlotKeys } from './plot-keys'
import { markPath, type SeriesKey, seriesShapePath, type SeriesShape } from './series-shapes'
import { DEFAULT_SERIES_COLOR, lineCasing } from './colors'
import { BOUNDARY_GAP, FORECAST_ROOM, forecastWordFits } from './forecast'
import { renderIcon } from '../../../../icons/render'

/** Anything that may go inside the `<svg>`; built with lit's `svg`, since `html` draws nothing. */
export type SvgSlot =
  | SVGTemplateResult
  | typeof nothing
  | false
  | null
  | undefined
  | readonly SvgSlot[]

/** The legend keys of a chart's references, apart from any series a host calls "Norm". */
export const THRESHOLD_KEY = 'reference:threshold'
export const MEDIAN_KEY = 'reference:median'

export interface LegendItem {
  label: string
  color?: string
  /**
   * `point`: the series' symbol alone, as a scatter plot or a map draws it; `hatch` is "no data".
   * A forecast's keys: `dotted` its line, `open` its bar, `band` and `interval` its margin. `flow`
   * is a sankey's flow, in its colour at the band's tint. A dumbbell's keys are its `KeyMark`s.
   * `translucent` is a histogram's translucent set, at the opacity of its fill.
   */
  shape?:
    | 'square'
    | 'line'
    | 'dashed'
    | 'point'
    | 'hatch'
    | 'dotted'
    | 'open'
    | 'translucent'
    | 'band'
    | 'interval'
    | 'flow'
    | KeyMark
  /** The shape the line carries at its end, drawn on its line marker (rule 13). */
  symbol?: SeriesKey
  /** A `point` marker's shape when it is not the shape of a colour's name (a map's styled series). */
  symbolShape?: SeriesShape
  hidden?: boolean
  /**
   * Never a switch: a key such as "geen gegevens", or a lone series with nothing beside it, which
   * switched off would leave an empty frame. A reference such as a norm is a switch.
   */
  fixed?: boolean
  /** What `onToggle` receives; without it the label. */
  key?: string
  /** An icon file name, drawn in the item's colour instead of a marker: a kind of node. */
  icon?: string
  /** How many of it there are, after the label. */
  count?: number
}

/** The key of every hatched place, last in the legend: the same words in each kind and the map. */
export const NO_DATA_KEY: LegendItem = { label: 'Geen gegevens', shape: 'hatch', fixed: true }

/**
 * A series' symbol as a scatter plot draws it, for a marker: its shape in `currentColor`, and a
 * light one with its dark edge (`lineCasing`).
 */
export function renderSymbol(
  symbol: SeriesKey | undefined,
  color: string | undefined,
  centre: number,
  shape?: SeriesShape,
): SVGTemplateResult {
  const casing = lineCasing(color)
  const d = shape
    ? seriesShapePath(shape, 4.5, centre, centre)
    : markPath(symbol, 4.5, centre, centre)
  return svg`<path d=${d} fill="currentColor"
                   stroke=${casing ?? nothing} stroke-width=${casing ? 1 : nothing} />`
}

/** A dumbbell's marks as a key: the earlier moment's ring, the later one's dot, off the axis. */
export type KeyMark = 'ring' | 'dot' | 'off-axis'

/** A key mark in `currentColor` in a 14 px box; a dark-yellow dot keeps its edge (`lineCasing`). */
export function renderKeyMark(
  mark: KeyMark,
  color: string | undefined,
  centre: number,
): SVGTemplateResult {
  if (mark === 'ring') {
    return svg`<circle cx=${centre} cy=${centre} r="6" fill="var(--color-bg-surface)"
                       stroke="currentColor" stroke-width="2" />`
  }
  if (mark === 'off-axis') {
    return svg`<path d=${`M${centre - 2.5} ${centre - 3}L${centre + 2.5} ${centre}L${centre - 2.5} ${centre + 3}Z`}
                     fill="currentColor" />`
  }
  const casing = lineCasing(color)
  return svg`<circle cx=${centre} cy=${centre} r="4" fill="currentColor"
                     stroke=${casing ?? nothing} stroke-width=${casing ? 1 : nothing} />`
}

const KEY_MARKS = new Set<string>(['ring', 'dot', 'off-axis'])

export function isKeyMark(shape: string | undefined): shape is KeyMark {
  return shape != null && KEY_MARKS.has(shape)
}

export function renderLegend({
  items,
  onToggle,
  onEmphasis,
  position = 'top',
}: {
  items: LegendItem[]
  onToggle?: (label: string) => void
  /** A series pointed at or focused, and `null` once it is left; without `onToggle`, pointed at. */
  onEmphasis?: (label: string | null) => void
  position?: 'top' | 'bottom' | 'right'
}): TemplateResult {
  const enter = (item: LegendItem) => () => onEmphasis?.(item.key ?? item.label)
  const leave = () => onEmphasis?.(null)
  // A legend without switches is no button, yet its items still point at their mark.
  const pointable = Boolean(onEmphasis) && !onToggle
  const content = (item: LegendItem) => html`
    ${
      item.icon
        ? html`<span class="lintje-legend__marker lintje-legend__marker--icon"
                     ${styleProps({ color: item.color })}>${renderIcon(item.icon, { size: 16 })}</span>`
        : isKeyMark(item.shape)
          ? html`<svg class="lintje-legend__marker lintje-legend__marker--symbol" viewBox="0 0 14 14"
                    ${styleProps({ color: item.color ?? DEFAULT_SERIES_COLOR })}
                    aria-hidden="true" focusable="false">
            ${renderKeyMark(item.shape, item.color, 7)}
          </svg>`
          : (item.symbol || item.symbolShape) && item.shape === 'point'
            ? html`<svg class="lintje-legend__marker lintje-legend__marker--symbol" viewBox="0 0 14 14"
                    ${styleProps({ color: item.color ?? DEFAULT_SERIES_COLOR })}
                    aria-hidden="true" focusable="false">
            ${renderSymbol(item.symbol, item.color, 7, item.symbolShape)}
          </svg>`
            : item.symbol
              ? html`<svg class="lintje-legend__marker lintje-legend__marker--symbol" viewBox="0 0 14 14"
                    ${styleProps({ color: item.color ?? DEFAULT_SERIES_COLOR })}
                    aria-hidden="true" focusable="false">
            <line x1="0" x2="14" y1="7" y2="7" stroke="currentColor" stroke-width="3" />
            <path d=${markPath(item.symbol, 4, 7, 7)} fill="currentColor" />
          </svg>`
              : html`<span class="lintje-legend__marker lintje-legend__marker--${item.shape ?? 'square'}"
                     ${styleProps({ color: item.color ?? DEFAULT_SERIES_COLOR })}
                     aria-hidden="true"></span>`
    }
    <span class="lintje-legend__label">${item.label}</span>
    ${item.count === undefined ? nothing : html`<span class="lintje-legend__count">${item.count}</span>`}
  `
  return html`
    <ul class="lintje-legend lintje-legend--${position}" role="list">
      ${items.map(
        (item) => html`
        <li class="lintje-legend__item ${item.hidden ? 'is-hidden' : ''}"
            @mouseenter=${pointable ? enter(item) : nothing}
            @mouseleave=${pointable ? leave : nothing}>
          ${
            onToggle && !item.fixed
              ? html`<button type="button" class="lintje-legend__button"
                           @click=${() => onToggle(item.key ?? item.label)}
                           @mouseenter=${onEmphasis ? enter(item) : nothing}
                           @mouseleave=${onEmphasis ? leave : nothing}
                           @focus=${onEmphasis ? enter(item) : nothing}
                           @blur=${onEmphasis ? leave : nothing}
                           aria-pressed=${!item.hidden}>${content(item)}</button>`
              : content(item)
          }
        </li>
      `,
      )}
    </ul>
  `
}

type XAnchor = 'start' | 'middle' | 'end'

export interface ChartFrameOptions {
  area?: PlotArea
  ticks: number[]
  max: number
  /** Where the axis starts: 0, or below it with negative values. */
  min?: number
  /** Extra room between the plot and the x labels, part of `area.bottom`. */
  labelRoom?: number
  /** Unit above the axis, e.g. "Afgehandelde aanvragen". */
  axisTitle?: string
  /** `anchor` defaults to the middle; the last label of a value axis ends at the plot's edge. */
  xLabels?: { label: string; x: number; anchor?: XAnchor }[]
  /** The title of a value axis along the bottom, under its labels at the right. */
  xTitle?: string
  /** Description for screen readers; replaces the chart in the accessibility tree. */
  description: string
  height?: number
  /** Extra definitions (hatch patterns etc.). */
  defs?: SvgSlot
  /** Drawn under the grid, such as the ground of a forecast. */
  underlay?: SvgSlot
  zeroLine?: boolean
  /** How a tick is written; `axisColumn` decides between full and compact. Default full. */
  formatTick?: (tick: number) => string
  /** The axis labels' type (`controller.font`), for measuring the x labels. */
  font?: TextFont
  id: string
  /** Some mark is a button: the drawing is a group named by its description, not an image. */
  interactive?: boolean
  /** The arrow keys over the categories; the drawing then takes the focus. */
  keys?: PlotKeys
}

/** `role` and the focus of a chart's `<svg>`: an image, unless it holds buttons (WCAG 4.1.2). */
export function drawingRole(interactive: boolean | undefined): 'group' | 'img' {
  return interactive ? 'group' : 'img'
}

/**
 * The hatch of what is missing (rule 15), the one pattern every chart and the map fill with. The
 * map names it by a class, and turns and scales it back with its zoom.
 */
export function renderHatch(patternId: string, className?: string): SVGTemplateResult {
  return svg`
    <pattern id=${patternId} class=${className ?? nothing} width="6" height="6"
             patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <line x1="0" y1="0" x2="0" y2="6" stroke="var(--color-chart-hatch)" stroke-width="2" />
    </pattern>
  `
}

/**
 * The focus ring of a mark: `--focus-width` of `--color-focus` outside a 1 px gap in the
 * surface, so it stands apart from an orange mark too. A filter, as an outline does not follow a
 * slice; the drawing hands its id to the CSS as `--lintje-focus-ring` (`focusRingStyle`). Any
 * alpha counts as the shape, so a muted mark's ring is as strong as any other. A dilation radius
 * cannot read a token, so the classic third pixel is a band of its own that the new style hides.
 */
export function renderFocusRing(id: string): SVGTemplateResult {
  return svg`
    <filter id="focus-${id}" filterUnits="userSpaceOnUse" x="-10%" y="-10%" width="120%" height="120%"
            color-interpolation-filters="sRGB">
      <feComponentTransfer in="SourceAlpha" result="shape"><feFuncA type="linear" slope="100" /></feComponentTransfer>
      <feMorphology in="shape" operator="dilate" radius="4" result="outer-wide" />
      <feFlood class="lintje-chart__focus-ring lintje-chart__focus-ring--wide" />
      <feComposite in2="outer-wide" operator="in" result="ring-wide" />
      <feMorphology in="shape" operator="dilate" radius="3" result="outer" />
      <feFlood class="lintje-chart__focus-ring" />
      <feComposite in2="outer" operator="in" result="ring" />
      <feMorphology in="shape" operator="dilate" radius="1" result="inner" />
      <feFlood class="lintje-chart__focus-gap" />
      <feComposite in2="inner" operator="in" result="gap" />
      <feMerge><feMergeNode in="ring-wide" /><feMergeNode in="ring" /><feMergeNode in="gap" /><feMergeNode in="SourceGraphic" /></feMerge>
    </filter>
  `
}

/** The custom property that points a drawing's marks at its focus ring. */
export function focusRingStyle(id: string): Record<string, string> {
  return { '--lintje-focus-ring': `url(#focus-${id})` }
}

const X_LABEL_GAP = 8
/** From the plot to the baseline of the x labels, and again to that of the x title. */
const X_LABEL_DROP = 20

/**
 * The x labels that fit: every one while no two neighbours touch, otherwise every second,
 * third, … from the first on. Neighbours are measured pair by pair, each where its anchor puts
 * it, so one long name beside a short one can fit where equal day labels do not.
 */
export function thinLabels<T extends { label: string; x: number; anchor?: XAnchor }>(
  labels: T[],
  font: TextFont | string = '',
): T[] {
  if (labels.length < 2) return labels
  const spans = labels.map((label) => {
    const width = textWidth(label.label, font)
    const left =
      label.anchor === 'end'
        ? label.x - width
        : label.anchor === 'start'
          ? label.x
          : label.x - width / 2
    return { left, right: left + width }
  })
  const fits = (stride: number): boolean => {
    for (let i = 0; i + stride < labels.length; i += stride) {
      const a = spans[i]
      const b = spans[i + stride]
      if (Math.max(b.left - a.right, a.left - b.right) < X_LABEL_GAP) return false
    }
    return true
  }
  let stride = 1
  while (stride < labels.length && !fits(stride)) stride += 1
  return stride === 1 ? labels : labels.filter((_, index) => index % stride === 0)
}

/** The labels with their text inside a drawing `width` wide: a long last one moves in. */
export function keepInside<T extends { label: string; x: number; anchor?: XAnchor }>(
  labels: T[],
  width: number,
  font: TextFont | string = '',
): T[] {
  return labels.map((label) => {
    if ((label.anchor ?? 'middle') !== 'middle') return label
    const half = textWidth(label.label, font) / 2
    const x = Math.max(half, Math.min(width - half, label.x))
    return x === label.x ? label : { ...label, x }
  })
}

/**
 * `thinLabels` for the names of bars: what it leaves out is kept on the controller, since a bar
 * without its name can only be told by its tooltip. A line's or a value axis' label is no name.
 */
export function thinNames<T extends { label: string; x: number; anchor?: XAnchor }>(
  names: T[],
  controller: ChartController,
): T[] {
  const shown = thinLabels(names, controller.font)
  controller.thinnedLabels = names.filter((name) => !shown.includes(name)).map((name) => name.label)
  return shown
}

export function renderChartFrame(
  {
    area = DEFAULT_PLOT_AREA,
    ticks,
    max,
    min = 0,
    labelRoom = 0,
    axisTitle,
    xLabels,
    xTitle,
    description,
    defs,
    underlay,
    zeroLine = true,
    formatTick = formatNumber,
    id,
    height,
    font,
    interactive,
    keys,
  }: ChartFrameOptions,
  children: SvgSlot,
): TemplateResult {
  return html`
    <figure class="lintje-chart">
      ${axisTitle ? html`<figcaption class="lintje-chart__axis-title">${axisTitle}</figcaption>` : nothing}
      <!-- The viewBox is set 1:1 to the measured pixels, so 12 px axis text really is
           12 px — however narrow the tile is. -->
      <svg
        viewBox="0 0 ${area.width} ${area.height}"
        class="lintje-chart__svg"
        width=${area.width}
        height=${area.height}
        ${styleProps({ height: `${height ?? area.height}px`, ...focusRingStyle(id) })}
        role=${drawingRole(interactive)}
        aria-labelledby="${id}-desc"
        tabindex=${keys ? 0 : nothing}
        @keydown=${keys?.keydown}
        @focus=${keys?.focus}
        @blur=${keys?.blur}
      >
        <desc id="${id}-desc">${description}</desc>
        <defs>
          ${renderHatch(`hatch-${id}`)}
          ${renderFocusRing(id)}
          ${defs}
        </defs>
        ${underlay}

        <!-- Grid + axis labels -->
        ${ticks.map((tick) => {
          const y = yPosition(tick, max, area, min)
          const isZero = tick === 0
          return svg`
            <g>
              <line
                x1=${area.left} x2=${area.width - area.right} y1=${y} y2=${y}
                stroke=${isZero && zeroLine ? 'var(--color-chart-zero)' : 'var(--color-chart-grid)'}
                stroke-width=${isZero && zeroLine ? 1.5 : 1} />
              <text x=${area.left - AXIS_GAP} y=${y + 4} text-anchor="end" class="lintje-chart__axis-label">
                ${formatTick(tick)}
              </text>
            </g>
          `
        })}

        ${children}

        <!-- x-axis labels -->
        ${thinLabels(keepInside(xLabels ?? [], area.width, font), font).map(
          (label) => svg`
          <text x=${label.x} y=${area.height - area.bottom + labelRoom + X_LABEL_DROP} text-anchor=${label.anchor ?? 'middle'} class="lintje-chart__axis-label">
            ${label.label}
          </text>
        `,
        )}
        ${
          xTitle
            ? svg`<text x=${area.width - area.right} y=${area.height - area.bottom + 2 * X_LABEL_DROP} text-anchor="end"
                      class="lintje-chart__x-title">${xTitle}</text>`
            : nothing
        }
      </svg>
    </figure>
  `
}

/**
 * The boundary of a forecast: one line at `x`, "Gemeten" left of it and the forecast's word right,
 * or on a row of its own above when it does not fit there (`forecastWordFits`).
 */
export interface ForecastBoundary {
  mode: 'forecast'
  area?: PlotArea
  x: number
  /** The forecast's word, `forecastLabel`. */
  label: string
  /** The axis labels' type (`controller.font`), for measuring whether the word fits. */
  font?: TextFont
}

/**
 * The as-of marker. Up to 6 pending hours (tail) it draws nothing and the missing hours are
 * hatched; beyond that (early) the series is cut off, with a line, a label and a note. A
 * forecast's boundary (`mode: 'forecast'`) always draws, with its two words above the plot.
 */
export function renderAsOfMarker(
  options:
    | ForecastBoundary
    | {
        mode?: 'as-of'
        area?: PlotArea
        index: number
        count: number
        label: string
        lastValue?: string
        pendingHours: number
      },
): SvgSlot {
  if (options.mode === 'forecast') return renderForecastBoundary(options)
  const { area = DEFAULT_PLOT_AREA, index, count, label, lastValue, pendingHours } = options
  const x = area.left + (plotWidth(area) * index) / (count - 1)
  const isEarly = pendingHours > 6
  const remainingWidth = area.width - area.right - x
  // A label that would fall outside the tile goes left of the line.
  const right = remainingWidth > 140

  if (!isEarly) return nothing

  return svg`
    <g>
      <line x1=${x} x2=${x} y1=${area.top} y2=${area.height - area.bottom}
            stroke="var(--color-text-primary)" stroke-width="1.5" stroke-dasharray="4 3" />
      <text x=${right ? x + 6 : x - 6} y=${area.top + 12}
            text-anchor=${right ? 'start' : 'end'} class="lintje-chart__as-of-label">
        ${label}
      </text>
      ${
        lastValue
          ? svg`<text x=${right ? x + 6 : x - 6} y=${area.top + 26}
                    text-anchor=${right ? 'start' : 'end'} class="lintje-chart__axis-label">${lastValue}</text>`
          : nothing
      }
      <text x=${x + remainingWidth / 2} y=${area.top + (area.height - area.top - area.bottom) / 2}
            text-anchor="middle" class="lintje-chart__as-of-note">
        nog geen gegevens · ${pendingHours} ${pendingHours === 1 ? 'uur' : 'uren'} volgen
      </text>
    </g>
  `
}

function renderForecastBoundary({
  area = DEFAULT_PLOT_AREA,
  x,
  label,
  font,
}: ForecastBoundary): SVGTemplateResult {
  const y = area.top - 8
  // A word that does not fit right of the line ends at the plot's edge, a row higher: above the
  // line's end and clear of "Gemeten", which the chart's room above the plot leaves it.
  const right = area.width - area.right
  const fits = forecastWordFits(x, area, label, font)
  return svg`
    <g class="lintje-chart__boundary">
      <line x1=${x} x2=${x} y1=${area.top - FORECAST_ROOM} y2=${area.height - area.bottom}
            stroke="var(--color-text-primary)" stroke-width="1.5" stroke-dasharray="4 3" />
      <text x=${x - BOUNDARY_GAP} y=${y} text-anchor="end" class="lintje-chart__axis-label">Gemeten</text>
      <text x=${fits ? x + BOUNDARY_GAP : right} y=${fits ? y : y - FORECAST_ROOM}
            text-anchor=${fits ? 'start' : 'end'} class="lintje-chart__as-of-label">${label}</text>
    </g>
  `
}
